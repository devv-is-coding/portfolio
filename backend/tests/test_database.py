"""The driver options every new database connection gets (`connect_args`) and the
slow-query log (`log_slow_queries`)."""

import ssl
from collections.abc import Callable, Iterator

import pytest
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import OperationalError

from app.core.database import connect_args, log_slow_queries
from tests.fakes import IsolatedSettings

SLOW_LOGGER = "app.core.database"


def clock(*readings: float) -> Callable[[], float]:
    """A clock that returns the given readings (seconds), one per call."""
    values: Iterator[float] = iter(readings)
    return lambda: next(values)


type EngineFactory = Callable[..., Engine]


@pytest.fixture
def sqlite_engine() -> Iterator[EngineFactory]:
    """In-memory SQLite engines with the slow-query log and a fake clock, disposed after
    the test (an undisposed one leaves its connection for the garbage collector)."""
    engines: list[Engine] = []

    def make(threshold_ms: int, *readings: float) -> Engine:
        engine = create_engine("sqlite://")
        log_slow_queries(engine, threshold_ms, clock(*readings))
        engines.append(engine)
        return engine

    yield make
    for engine in engines:
        engine.dispose()


def test_a_slow_query_is_logged_without_its_values(
    caplog: pytest.LogCaptureFixture, sqlite_engine: EngineFactory
) -> None:
    engine = sqlite_engine(200, 0.0, 0.25)

    with caplog.at_level("WARNING", logger=SLOW_LOGGER), engine.connect() as conn:
        conn.execute(text("SELECT :email"), {"email": "visitor@example.com"})

    [record] = [r for r in caplog.records if r.name == SLOW_LOGGER]
    assert record.levelname == "WARNING"
    assert record.getMessage() == "Slow query (250 ms): SELECT ?"
    assert "visitor@example.com" not in caplog.text


def test_a_fast_query_is_not_logged(
    caplog: pytest.LogCaptureFixture, sqlite_engine: EngineFactory
) -> None:
    engine = sqlite_engine(200, 0.0, 0.199)

    with caplog.at_level("WARNING", logger=SLOW_LOGGER), engine.connect() as conn:
        conn.execute(text("SELECT 1"))

    assert not [r for r in caplog.records if r.name == SLOW_LOGGER]


def test_zero_turns_the_slow_query_log_off(
    caplog: pytest.LogCaptureFixture, sqlite_engine: EngineFactory
) -> None:
    engine = sqlite_engine(0)  # a clock read would raise StopIteration

    with caplog.at_level("WARNING", logger=SLOW_LOGGER), engine.connect() as conn:
        conn.execute(text("SELECT 1"))

    assert not [r for r in caplog.records if r.name == SLOW_LOGGER]


def test_a_failed_query_doesnt_skew_the_next_timing(
    caplog: pytest.LogCaptureFixture, sqlite_engine: EngineFactory
) -> None:
    # The failed statement reads the clock once (start only); the next one 10 -> 10.3.
    engine = sqlite_engine(200, 0.0, 10.0, 10.3)

    with caplog.at_level("WARNING", logger=SLOW_LOGGER), engine.connect() as conn:
        with pytest.raises(OperationalError):
            conn.execute(text("SELECT * FROM missing_table"))
        conn.execute(text("SELECT 1"))

    messages = [r.getMessage() for r in caplog.records if r.name == SLOW_LOGGER]
    assert messages == ["Slow query (300 ms): SELECT 1"]


def test_long_sql_is_cut_and_kept_on_one_line(
    caplog: pytest.LogCaptureFixture, sqlite_engine: EngineFactory
) -> None:
    engine = sqlite_engine(200, 0.0, 1.0)
    columns = ",\n    ".join(f"{n} AS c{n}" for n in range(200))

    with caplog.at_level("WARNING", logger=SLOW_LOGGER), engine.connect() as conn:
        conn.execute(text(f"SELECT\n    {columns}"))

    [record] = [r for r in caplog.records if r.name == SLOW_LOGGER]
    sql = record.getMessage().removeprefix("Slow query (1000 ms): ")
    assert len(sql) == 500
    assert "\n" not in sql


def test_connections_are_unencrypted_without_db_ssl() -> None:
    args = connect_args(IsolatedSettings())

    assert "ssl" not in args
    assert args["connect_timeout"] == 10


def test_db_ssl_requires_a_trusted_certificate_for_the_host() -> None:
    context = connect_args(IsolatedSettings(db_ssl=True))["ssl"]

    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname is True


def test_connect_timeout_comes_from_the_settings() -> None:
    assert connect_args(IsolatedSettings(db_connect_timeout=30))["connect_timeout"] == 30
