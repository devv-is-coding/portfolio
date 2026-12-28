from sqlalchemy import select

from app.models import User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    model = User

    async def get_by_email(self, email: str) -> User | None:
        """Case-insensitive: the column's collation makes `A@x.com` match `a@x.com`."""
        return await self.session.scalar(select(User).where(User.email == email))

    async def get_by_email_for_update(self, email: str) -> User | None:
        """Lock the row (SELECT ... FOR UPDATE), so parallel requests for one account run one
        after the other. Must be the request's first query: MariaDB's snapshot is taken by the
        first plain read, and a later one wouldn't see what the request before it wrote."""
        return await self.session.scalar(select(User).where(User.email == email).with_for_update())

    async def get_for_update(self, user_id: int) -> User | None:
        """The same by id."""
        return await self.session.get(User, user_id, with_for_update=True)
