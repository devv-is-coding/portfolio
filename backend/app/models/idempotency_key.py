from sqlalchemy import Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import TABLE_OPTIONS, Base, IdMixin, TimestampMixin, UnsignedBigInt


class IdempotencyKey(IdMixin, TimestampMixin, Base):
    """A client's `Idempotency-Key` for a create, kept for a day (see services/idempotency).

    A repeat of the same request (a double submit, a retry after a lost answer) gets the
    row this key created instead of a second copy. `entity_id` is empty when the request
    stored nothing (a contact message caught by the spam trap).
    """

    __tablename__ = "idempotency_keys"
    __table_args__ = (
        # Expired keys are deleted by age.
        Index(None, "created_at"),
        TABLE_OPTIONS,
    )

    # Case-sensitive: the table's default collation would treat "aB" and "Ab" as one key.
    idempotency_key: Mapped[str] = mapped_column(String(64, collation="utf8mb4_bin"), unique=True)
    entity_type: Mapped[str] = mapped_column(String(50))
    entity_id: Mapped[int | None] = mapped_column(UnsignedBigInt)
