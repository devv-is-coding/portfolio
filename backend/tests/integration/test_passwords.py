"""Changing the password while signed in, and the emailed link for a forgotten one."""

from collections.abc import Iterator
from datetime import timedelta
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import create_password_reset_token, utc_now
from app.main import app
from app.models import AuditLog, RefreshToken, User
from app.routers.auth import get_reset_link_sender
from app.services.auth import RESET_EMAIL_INTERVAL
from tests.integration.factories import ADMIN_EMAIL, ADMIN_PASSWORD, audit_entries

pytestmark = pytest.mark.anyio

NEW_PASSWORD = "an entirely new password"


async def _login(api: AsyncClient, password: str = ADMIN_PASSWORD) -> dict[str, Any]:
    response = await api.post("/auth/login", json={"email": ADMIN_EMAIL, "password": password})
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


async def _login_status(api: AsyncClient, password: str) -> int:
    response = await api.post("/auth/login", json={"email": ADMIN_EMAIL, "password": password})
    return response.status_code


async def _refresh_status(api: AsyncClient, tokens: dict[str, Any]) -> int:
    response = await api.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    return response.status_code


# --- Change password ---


async def test_changing_the_password_ends_every_other_session(
    api: AsyncClient, admin: User, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    other_device = await _login(api)

    response = await api.post(
        "/auth/change-password",
        json={"current_password": ADMIN_PASSWORD, "new_password": NEW_PASSWORD},
        headers=admin_headers,
    )

    assert response.status_code == 200, response.text
    this_browser = response.json()
    # The other device comes back with its old token: refused, and no false theft alarm
    # that would log this browser out too.
    assert await _refresh_status(api, other_device) == 401
    assert await audit_entries(db_session, "auth.refresh_reuse_detected") == []
    assert await _refresh_status(api, this_browser) == 200
    assert await _login_status(api, ADMIN_PASSWORD) == 401
    assert await _login_status(api, NEW_PASSWORD) == 200
    [entry] = await audit_entries(db_session, "auth.password_changed")
    assert (entry.user_id, entry.details) == (admin.id, None)


async def test_a_wrong_current_password_changes_nothing(
    api: AsyncClient, admin: User, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    session = await _login(api)

    response = await api.post(
        "/auth/change-password",
        json={"current_password": "not my password", "new_password": NEW_PASSWORD},
        headers=admin_headers,
    )

    # 422 on the field, not 401: the session itself is fine.
    assert response.status_code == 422
    [detail] = response.json()["error"]["details"]
    assert detail["field"] == "body.current_password"
    assert await _refresh_status(api, session) == 200
    assert await _login_status(api, ADMIN_PASSWORD) == 200
    assert len(await audit_entries(db_session, "auth.password_change_failed")) == 1


async def test_the_new_password_must_be_another_one(
    api: AsyncClient, admin_headers: dict[str, str]
) -> None:
    response = await api.post(
        "/auth/change-password",
        json={"current_password": ADMIN_PASSWORD, "new_password": ADMIN_PASSWORD},
        headers=admin_headers,
    )

    assert response.status_code == 422
    [detail] = response.json()["error"]["details"]
    assert detail["field"] == "body.new_password"


async def test_wrong_current_passwords_count_as_failed_logins(
    api: AsyncClient, admin_headers: dict[str, str]
) -> None:
    wrong = {"current_password": "not my password", "new_password": NEW_PASSWORD}
    for _ in range(get_settings().login_max_attempts):
        response = await api.post("/auth/change-password", json=wrong, headers=admin_headers)
        assert response.status_code == 422

    right = {"current_password": ADMIN_PASSWORD, "new_password": NEW_PASSWORD}
    blocked = await api.post("/auth/change-password", json=right, headers=admin_headers)

    assert blocked.status_code == 429
    assert int(blocked.headers["retry-after"]) > 0


# --- Forgotten password ---


@pytest.fixture
def sent(api: AsyncClient) -> Iterator[list[tuple[str, str]]]:
    """The (recipient, token) of every reset email the API would have sent."""
    emails: list[tuple[str, str]] = []
    app.dependency_overrides[get_reset_link_sender] = lambda: (
        lambda recipient, token: emails.append((recipient, token))
    )
    yield emails


async def _forgot(api: AsyncClient, email: str = ADMIN_EMAIL) -> int:
    response = await api.post("/auth/forgot-password", json={"email": email})
    assert response.content == b"" or response.status_code >= 400
    return response.status_code


async def test_the_emailed_link_sets_a_new_password_once(
    api: AsyncClient, admin: User, sent: list[tuple[str, str]], db_session: AsyncSession
) -> None:
    session = await _login(api)

    assert await _forgot(api, "ADMIN@example.com") == 202
    [(recipient, token)] = sent
    assert recipient == ADMIN_EMAIL
    body = {"token": token, "new_password": NEW_PASSWORD}
    response = await api.post("/auth/reset-password", json=body)

    assert response.status_code == 204, response.text
    assert await _refresh_status(api, session) == 401
    assert await _login_status(api, ADMIN_PASSWORD) == 401
    assert await _login_status(api, NEW_PASSWORD) == 200
    again = await api.post(
        "/auth/reset-password", json={"token": token, "new_password": "yet another password"}
    )
    assert again.status_code == 400
    assert again.json()["error"]["code"] == "reset_link_invalid"
    assert await _login_status(api, NEW_PASSWORD) == 200
    [asked] = await audit_entries(db_session, "auth.password_reset_requested")
    [done] = await audit_entries(db_session, "auth.password_reset")
    assert (asked.user_id, done.user_id) == (admin.id, admin.id)
    assert token not in f"{asked.details}{done.details}"


async def test_unknown_and_inactive_accounts_get_the_same_answer_and_no_email(
    api: AsyncClient, admin: User, sent: list[tuple[str, str]], db_session: AsyncSession
) -> None:
    assert await _forgot(api, "nobody@example.com") == 202
    admin.is_active = False
    await db_session.commit()
    assert await _forgot(api) == 202

    assert sent == []


async def test_a_second_email_waits_a_few_minutes(
    api: AsyncClient, admin: User, sent: list[tuple[str, str]], db_session: AsyncSession
) -> None:
    assert await _forgot(api) == 202
    assert await _forgot(api) == 202
    assert len(sent) == 1

    await db_session.execute(
        update(AuditLog)
        .where(AuditLog.action == "auth.password_reset_requested")
        .values(created_at=utc_now() - RESET_EMAIL_INTERVAL - timedelta(seconds=1))
    )
    await db_session.commit()
    assert await _forgot(api) == 202

    assert len(sent) == 2


async def test_asking_for_links_is_limited_per_ip(
    api: AsyncClient, sent: list[tuple[str, str]]
) -> None:
    for _ in range(get_settings().login_max_attempts):
        assert await _forgot(api, "nobody@example.com") == 202

    assert await _forgot(api, "nobody@example.com") == 429


async def test_a_reset_lifts_the_login_limit(
    api: AsyncClient, admin: User, sent: list[tuple[str, str]]
) -> None:
    for _ in range(get_settings().login_max_attempts):
        assert await _login_status(api, "wrong password") == 401
    assert await _login_status(api, ADMIN_PASSWORD) == 429

    await _forgot(api)
    [(_, token)] = sent
    body = {"token": token, "new_password": NEW_PASSWORD}
    assert (await api.post("/auth/reset-password", json=body)).status_code == 204

    assert await _login_status(api, NEW_PASSWORD) == 200


async def test_without_email_set_up_the_answer_says_so(api: AsyncClient, admin: User) -> None:
    app.dependency_overrides[get_reset_link_sender] = lambda: None

    for email in (ADMIN_EMAIL, "nobody@example.com"):
        response = await api.post("/auth/forgot-password", json={"email": email})
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "service_unavailable"


async def test_other_tokens_and_inactive_accounts_cannot_reset(
    api: AsyncClient, admin: User, db_session: AsyncSession
) -> None:
    access_token = (await _login(api))["access_token"]
    reset_token = create_password_reset_token(admin.id, admin.password_hash, get_settings())
    admin.is_active = False
    await db_session.commit()

    for token in ("made-up", access_token, reset_token):
        response = await api.post(
            "/auth/reset-password", json={"token": token, "new_password": NEW_PASSWORD}
        )
        assert response.status_code == 400

    live = await db_session.scalar(
        select(func.count()).select_from(RefreshToken).where(RefreshToken.user_id == admin.id)
    )
    assert live == 1
