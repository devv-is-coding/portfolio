"""`Idempotency-Key` for creates: a repeated request gets what the first one created.

The client (the Next.js server) sends one random key per form submit. A repeat of that
request, such as a double submit or a retry after the answer was lost, then creates nothing
new. The key is stored in the same transaction as the row it created, so both exist or
neither does, and the unique index settles two copies of a request racing each other. Keys
are kept for a day and deleted as new ones arrive, so no scheduled job is needed (FastAPI
Cloud runs none).
"""

import logging
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy.exc import DBAPIError, IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ValidationFailedError
from app.core.security import utc_now
from app.models import IdempotencyKey
from app.repositories.idempotency_keys import IdempotencyKeyRepository
from app.schemas.errors import ErrorDetail

logger = logging.getLogger(__name__)

# How long a key is remembered: far longer than any retry, short enough to stay small.
IDEMPOTENCY_WINDOW = timedelta(hours=24)
# MariaDB error "Record has changed since last read" (innodb_snapshot_isolation, on by default).
SNAPSHOT_CONFLICT = 1020


class IdempotencyKeyReusedError(ValidationFailedError):
    """The key belongs to another kind of request: a client bug, never a retry."""

    def __init__(self) -> None:
        super().__init__(
            "This Idempotency-Key was already used for a different request",
            details=[
                ErrorDetail(
                    field="header.Idempotency-Key",
                    message="Send a new key for each new request",
                    type="idempotency_key_reused",
                )
            ],
        )


@dataclass(frozen=True)
class Earlier:
    """What an earlier request with the same key created (nothing for a dropped message)."""

    entity_id: int | None


async def earlier(session: AsyncSession, key: str | None, entity_type: str) -> Earlier | None:
    """The earlier request with this key, or None when the key is new, expired or absent."""
    if key is None:
        return None
    row = await IdempotencyKeyRepository(session).get_by_key(key)
    if row is None or row.created_at < utc_now() - IDEMPOTENCY_WINDOW:
        return None
    if row.entity_type != entity_type:
        raise IdempotencyKeyReusedError
    return Earlier(row.entity_id)


async def commit_once(
    session: AsyncSession, key: str | None, entity_type: str, entity_id: int | None
) -> bool:
    """Remember the key (with what it created) and commit, then drop expired keys.

    Returns False when a concurrent request with the same key committed first: this
    transaction is rolled back, and the caller answers with the earlier result. Other
    unique conflicts (a duplicate slug) still raise.
    """
    try:
        if key is not None:
            repository = IdempotencyKeyRepository(session)
            # An expired row with this very key would block the new one (unique index).
            await repository.delete_created_before(utc_now() - IDEMPOTENCY_WINDOW, key)
            repository.add(
                IdempotencyKey(idempotency_key=key, entity_type=entity_type, entity_id=entity_id)
            )
            await repository.flush()
        await session.commit()
    except DBAPIError as exc:
        if not _written_concurrently(exc):
            raise
        await session.rollback()
        if await earlier(session, key, entity_type) is not None:
            return False
        raise
    if key is not None:
        await _delete_expired(session)
    return True


def _written_concurrently(exc: DBAPIError) -> bool:
    """A duplicate key, or MariaDB's snapshot isolation refusing to touch a row another
    transaction committed since this one first read it: how a racing copy shows up."""
    return isinstance(exc, IntegrityError) or (
        isinstance(exc.orig, Exception) and exc.orig.args[:1] == (SNAPSHOT_CONFLICT,)
    )


async def _delete_expired(session: AsyncSession) -> None:
    """Drop keys older than the window, in a transaction of its own.

    Not inside the request's transaction: MariaDB's snapshot isolation refuses a delete
    there once another request has committed a key since this one first read the table
    (error 1020), which would fail a create that already succeeded. Best effort: a
    failure is logged, and the next create tries again.
    """
    try:
        await IdempotencyKeyRepository(session).delete_created_before(
            utc_now() - IDEMPOTENCY_WINDOW
        )
        await session.commit()
    except SQLAlchemyError:
        await session.rollback()
        logger.warning("Expired idempotency keys not deleted; the next create retries")
