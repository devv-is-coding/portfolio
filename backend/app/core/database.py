import logging
import ssl
import time
from collections.abc import AsyncIterator, Callable
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection, Engine, event, text
from sqlalchemy.engine.interfaces import DBAPICursor, ExceptionContext, ExecutionContext
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

# MariaDB closes a connection that has been unused this long. The pool would otherwise
# keep its connections open forever, and a free serverless database (Layerbase) only
# sleeps once no connection is open: kept awake around the clock, it gets paused.
IDLE_CONNECTION_TIMEOUT_SECONDS = 300
# Reopen a pooled connection before MariaDB can have closed it, so no request ever
# gets a dead one.
POOL_RECYCLE_SECONDS = IDLE_CONNECTION_TIMEOUT_SECONDS - 60
# A slow query's SQL is cut to this many characters in the log.
SLOW_QUERY_TEXT_LIMIT = 500
# Where a connection keeps its running statements' start times (connection.info).
_STARTED_KEY = "slow_query_started"


def connect_args(settings: Settings) -> dict[str, object]:
    """Driver options for every new connection: the app's, the migrations' and the tests'.

    Every session runs in UTC, so CURRENT_TIMESTAMP defaults and NOW() are UTC whatever
    the server's time zone is (Python code compares with naive UTC). With `DB_SSL` the
    connection is encrypted, and the default context refuses a certificate that isn't
    signed by a trusted authority or doesn't name the host.
    """
    args: dict[str, object] = {
        "init_command": (
            f"SET time_zone = '+00:00', wait_timeout = {IDLE_CONNECTION_TIMEOUT_SECONDS}"
        ),
        "connect_timeout": settings.db_connect_timeout,
    }
    if settings.db_ssl:
        args["ssl"] = ssl.create_default_context()
    return args


def log_slow_queries(
    engine: Engine, threshold_ms: int, clock: Callable[[], float] = time.perf_counter
) -> None:
    """Log every statement that runs `threshold_ms` or longer; 0 turns it off.

    The log line (a warning, with the request id) holds the SQL text with its
    placeholders, never the parameter values, so no personal data or secrets reach it.
    """
    if threshold_ms <= 0:
        return

    @event.listens_for(engine, "before_cursor_execute")
    def _start(
        conn: Connection,
        _cursor: DBAPICursor,
        _statement: str,
        _parameters: object,
        _context: ExecutionContext | None,
        _executemany: bool,
    ) -> None:
        conn.info.setdefault(_STARTED_KEY, []).append(clock())

    @event.listens_for(engine, "after_cursor_execute")
    def _finish(
        conn: Connection,
        _cursor: DBAPICursor,
        statement: str,
        _parameters: object,
        _context: ExecutionContext | None,
        _executemany: bool,
    ) -> None:
        elapsed_ms = (clock() - conn.info[_STARTED_KEY].pop()) * 1000
        if elapsed_ms >= threshold_ms:
            sql = " ".join(statement.split())[:SLOW_QUERY_TEXT_LIMIT]
            logger.warning("Slow query (%.0f ms): %s", elapsed_ms, sql)

    @event.listens_for(engine, "handle_error")
    def _forget(context: ExceptionContext) -> None:
        # A failed statement never reaches after_cursor_execute: drop its start time,
        # or the next statement would be timed from it.
        started = context.connection.info.get(_STARTED_KEY) if context.connection else None
        if started:
            started.pop()


# Creating the engine doesn't connect; the first query does.
_settings = get_settings()
engine = create_async_engine(
    _settings.database_url,
    pool_size=_settings.db_pool_size,
    max_overflow=_settings.db_max_overflow,
    pool_pre_ping=True,  # drop dead connections (e.g. after MariaDB restarts)
    pool_recycle=POOL_RECYCLE_SECONDS,
    connect_args=connect_args(_settings),
)
log_slow_queries(engine.sync_engine, _settings.db_slow_query_ms)

SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    """One session per request; closed automatically afterwards."""
    async with SessionLocal() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]


async def ping(session: AsyncSession) -> None:
    """Run `SELECT 1`. Raises SQLAlchemyError when MariaDB can't be reached."""
    await session.execute(text("SELECT 1"))


async def database_size_bytes(session: AsyncSession) -> int:
    """Data and indexes of the current database, as MariaDB counts them (allocated pages,
    so a little above the rows' own size)."""
    size = await session.scalar(
        text(
            "SELECT COALESCE(SUM(data_length + index_length), 0)"
            " FROM information_schema.tables WHERE table_schema = DATABASE()"
        )
    )
    return int(size or 0)
