from datetime import timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import utc_now
from app.models import AuditLog, ContactMessage, RefreshToken, User
from app.services.retention import (
    AUDIT_LOG_RETENTION,
    CONTACT_IP_RETENTION,
    CONTACT_MESSAGE_RETENTION,
    PurgeResult,
    purge_expired,
)
from tests.integration.factories import audit_entries

pytestmark = pytest.mark.anyio

DAY = timedelta(days=1)


def message(age: timedelta, ip_address: str | None = "203.0.113.7") -> ContactMessage:
    return ContactMessage(
        name="Ana",
        email="ana@example.com",
        message="Hello",
        ip_address=ip_address,
        created_at=utc_now() - age,
    )


async def test_purge_removes_what_is_past_its_retention(
    db_session: AsyncSession, admin: User
) -> None:
    messages = {
        "past retention": message(CONTACT_MESSAGE_RETENTION + DAY),
        "ip past retention": message(CONTACT_IP_RETENTION + DAY),
        "recent": message(CONTACT_IP_RETENTION - DAY),
    }
    entries = {
        "past retention": AuditLog(
            action="skill.create", created_at=utc_now() - AUDIT_LOG_RETENTION - DAY
        ),
        "recent": AuditLog(action="skill.create", created_at=utc_now() - AUDIT_LOG_RETENTION + DAY),
    }
    token = RefreshToken(
        user_id=admin.id, token_hash="1" * 64, expires_at=utc_now() - timedelta(days=8)
    )
    db_session.add_all([*messages.values(), *entries.values(), token])
    await db_session.flush()

    result = await purge_expired(db_session)

    assert result == PurgeResult(
        contact_messages=1, contact_ip_addresses=1, audit_logs=1, refresh_tokens=1
    )
    kept = {row.id: row.ip_address for row in await db_session.scalars(select(ContactMessage))}
    assert kept == {messages["ip past retention"].id: None, messages["recent"].id: "203.0.113.7"}
    remaining_entries = set(await db_session.scalars(select(AuditLog.id)))
    assert entries["past retention"].id not in remaining_entries
    assert entries["recent"].id in remaining_entries
    assert await db_session.get(RefreshToken, token.id) is None
    [purge] = await audit_entries(db_session, "privacy.purge")
    assert purge.user_id is None
    assert purge.details == {
        "contact_messages": 1,
        "contact_ip_addresses": 1,
        "audit_logs": 1,
        "refresh_tokens": 1,
    }


async def test_a_purge_with_nothing_to_remove_leaves_no_trace(db_session: AsyncSession) -> None:
    db_session.add(message(DAY))
    await db_session.flush()

    result = await purge_expired(db_session)

    assert result.total == 0
    assert await audit_entries(db_session, "privacy.purge") == []


async def test_an_erased_ip_is_not_counted_again(db_session: AsyncSession) -> None:
    db_session.add(message(CONTACT_IP_RETENTION + DAY, ip_address=None))
    await db_session.flush()

    assert (await purge_expired(db_session)).contact_ip_addresses == 0
