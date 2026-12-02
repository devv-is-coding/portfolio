from datetime import datetime

from sqlalchemy import delete, select

from app.models import IdempotencyKey
from app.repositories.base import BaseRepository


class IdempotencyKeyRepository(BaseRepository[IdempotencyKey]):
    model = IdempotencyKey

    async def get_by_key(self, key: str) -> IdempotencyKey | None:
        return await self.session.scalar(
            select(IdempotencyKey).where(IdempotencyKey.idempotency_key == key)
        )

    async def delete_created_before(self, cutoff: datetime, key: str | None = None) -> None:
        """Delete keys created before `cutoff`: all of them, or only `key`."""
        statement = delete(IdempotencyKey).where(IdempotencyKey.created_at < cutoff)
        if key is not None:
            statement = statement.where(IdempotencyKey.idempotency_key == key)
        await self.session.execute(statement)
