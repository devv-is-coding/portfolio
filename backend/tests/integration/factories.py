"""Test data builders for integration tests. Plain functions, no factory library.

Add a builder here when a second test needs the same kind of row.
"""

from datetime import timedelta
from typing import Any

from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import create_access_token, utc_now
from app.models import AuditLog, Media, RefreshToken, User
from app.services.auth import REFRESH_REUSE_GRACE, create_admin

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "correct horse battery staple"


async def create_admin_user(session: AsyncSession) -> User:
    """The admin through the real service (argon2 hash, audit entry)."""
    return await create_admin(session, ADMIN_EMAIL, ADMIN_PASSWORD)


async def end_refresh_grace(session: AsyncSession, user: User) -> None:
    """Move the user's token rotations past `REFRESH_REUSE_GRACE`, so reusing a rotated
    token counts as theft instead of a parallel request."""
    await session.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_not(None))
        .values(revoked_at=utc_now() - REFRESH_REUSE_GRACE - timedelta(seconds=1))
    )
    await session.commit()


def bearer_headers(user: User) -> dict[str, str]:
    """`Authorization` header with a valid access token, without a login round trip."""
    return {"Authorization": f"Bearer {create_access_token(user.id, get_settings())}"}


async def create_media(
    session: AsyncSession, file_id: str, mime_type: str = "image/webp", file_path: str = ""
) -> Media:
    """A registered media file (no ImageKit call: the row as `POST /admin/media` stores it)."""
    is_image = mime_type.startswith("image/")
    media = Media(
        file_id=file_id,
        file_path=file_path or f"/test/{file_id}",
        mime_type=mime_type,
        size_bytes=1024,
        width=800 if is_image else None,
        height=600 if is_image else None,
    )
    session.add(media)
    await session.flush()
    return media


async def audit_entries(session: AsyncSession, action: str) -> list[AuditLog]:
    """The audit rows with this action, e.g. `skill.create`, oldest first."""
    statement = select(AuditLog).where(AuditLog.action == action).order_by(AuditLog.id)
    return list((await session.scalars(statement)).all())


async def create_via_api(
    client: AsyncClient, path: str, headers: dict[str, str], **fields: object
) -> dict[str, Any]:
    """POST `fields` to an admin create endpoint and return the created JSON (asserts 201)."""
    response = await client.post(path, json=fields, headers=headers)
    assert response.status_code == 201, response.text
    body: dict[str, Any] = response.json()
    return body
