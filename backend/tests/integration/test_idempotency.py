"""`Idempotency-Key`: a repeated create gets the first result instead of a second copy."""

from collections.abc import AsyncIterator
from datetime import timedelta
from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, func, pool, select, update
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.config import get_settings
from app.core.database import connect_args
from app.core.email import ContactNotification
from app.core.security import utc_now
from app.main import app
from app.models import ContactMessage, Experience, IdempotencyKey
from app.routers.contact import get_notifier
from app.services import idempotency
from tests.integration.factories import audit_entries

pytestmark = pytest.mark.anyio

JOB = {"company": "Acme", "position": "Developer", "start_date": "2024-01-01"}
MESSAGE = {"name": "Ada", "email": "ada@example.com", "subject": "Hi", "message": "Hello!"}


def key_header(key: str) -> dict[str, str]:
    return {"Idempotency-Key": key}


async def count(session: AsyncSession, model: type[Experience] | type[ContactMessage]) -> int:
    return await session.scalar(select(func.count()).select_from(model)) or 0


async def test_a_repeated_create_returns_the_first_item(
    api: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    headers = admin_headers | key_header("job-key-0001")

    first = await api.post("/admin/experiences", json=JOB, headers=headers)
    repeat = await api.post("/admin/experiences", json=JOB, headers=headers)

    assert (first.status_code, repeat.status_code) == (201, 201)
    assert repeat.json() == first.json()
    assert await count(db_session, Experience) == 1
    assert len(await audit_entries(db_session, "experience.create")) == 1


async def test_new_keys_or_no_key_create_new_items(
    api: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    await api.post("/admin/experiences", json=JOB, headers=admin_headers | key_header("key-one-01"))
    await api.post("/admin/experiences", json=JOB, headers=admin_headers | key_header("key-two-02"))
    await api.post("/admin/experiences", json=JOB, headers=admin_headers)
    await api.post("/admin/experiences", json=JOB, headers=admin_headers)

    assert await count(db_session, Experience) == 4


async def test_keys_are_case_sensitive(
    api: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    await api.post("/admin/experiences", json=JOB, headers=admin_headers | key_header("Key-Case-A"))
    await api.post("/admin/experiences", json=JOB, headers=admin_headers | key_header("key-case-a"))

    assert await count(db_session, Experience) == 2


async def test_a_key_used_for_another_kind_of_request_is_refused(
    api: AsyncClient, admin_headers: dict[str, str]
) -> None:
    headers = admin_headers | key_header("shared-key-1")
    await api.post("/admin/experiences", json=JOB, headers=headers)

    response = await api.post(
        "/admin/education", json={"institution": "MIT", "start_date": "2020-09-01"}, headers=headers
    )

    assert response.status_code == 422
    [detail] = response.json()["error"]["details"]
    assert (detail["field"], detail["type"]) == ("header.Idempotency-Key", "idempotency_key_reused")


@pytest.mark.parametrize("key", ["short", "has space x", "x" * 65, "semi;colon!"])
async def test_malformed_keys_are_422(
    api: AsyncClient, admin_headers: dict[str, str], key: str
) -> None:
    response = await api.post(
        "/admin/experiences", json=JOB, headers=admin_headers | key_header(key)
    )

    assert response.status_code == 422
    assert response.json()["error"]["details"][0]["field"] == "header.Idempotency-Key"


async def test_an_expired_key_counts_as_new_and_is_cleared(
    api: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    old = utc_now() - idempotency.IDEMPOTENCY_WINDOW - timedelta(minutes=1)
    db_session.add(
        IdempotencyKey(idempotency_key="old-key-001", entity_type="experience", entity_id=999)
    )
    await db_session.flush()
    await db_session.execute(
        update(IdempotencyKey)
        .where(IdempotencyKey.idempotency_key == "old-key-001")
        .values(created_at=old)
    )

    response = await api.post(
        "/admin/experiences", json=JOB, headers=admin_headers | key_header("old-key-001")
    )

    assert response.status_code == 201
    row = await db_session.scalar(
        select(IdempotencyKey).where(IdempotencyKey.idempotency_key == "old-key-001")
    )
    assert row is not None
    assert row.entity_id == response.json()["id"]


async def test_a_repeat_after_the_item_was_deleted_is_409(
    api: AsyncClient, admin_headers: dict[str, str]
) -> None:
    headers = admin_headers | key_header("gone-key-01")
    created = await api.post("/admin/experiences", json=JOB, headers=headers)
    await api.delete(f"/admin/experiences/{created.json()['id']}", headers=admin_headers)

    repeat = await api.post("/admin/experiences", json=JOB, headers=headers)

    assert repeat.status_code == 409


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/admin/education", {"institution": "MIT", "start_date": "2020-09-01"}),
        (
            "/admin/certifications",
            {"name": "AWS", "issuing_organization": "Amazon", "issued_at": "2024-01-01"},
        ),
        ("/admin/profile/social-links", {"platform": "github", "url": "https://github.com/x"}),
    ],
)
async def test_every_unprotected_create_takes_a_key(
    api: AsyncClient, admin_headers: dict[str, str], path: str, body: dict[str, object]
) -> None:
    if path.startswith("/admin/profile"):
        profile = {"full_name": "Ada", "headline": "Developer"}
        assert (await api.put("/admin/profile", json=profile, headers=admin_headers)).is_success
    headers = admin_headers | key_header(f"cover-{uuid4().hex[:12]}")

    first = await api.post(path, json=body, headers=headers)
    repeat = await api.post(path, json=body, headers=headers)

    assert first.status_code == 201, first.text
    assert repeat.json()["id"] == first.json()["id"]


# --- contact form ------------------------------------------------------------------------


@pytest.fixture
async def contact(api: AsyncClient) -> AsyncIterator[tuple[AsyncClient, list[ContactNotification]]]:
    sent: list[ContactNotification] = []
    app.dependency_overrides[get_notifier] = lambda: sent.append
    app.dependency_overrides[get_settings] = lambda: get_settings().model_copy(
        update={"contact_max_messages": 2, "contact_window_seconds": 600}
    )
    yield api, sent


async def test_a_repeated_message_is_stored_sent_and_counted_once(
    contact: tuple[AsyncClient, list[ContactNotification]], db_session: AsyncSession
) -> None:
    client, sent = contact
    headers = key_header("contact-key-1")

    answers = [await client.post("/contact", json=MESSAGE, headers=headers) for _ in range(3)]
    other = await client.post("/contact", json=MESSAGE, headers=key_header("contact-key-2"))

    assert [a.status_code for a in answers] == [202, 202, 202]
    # Repeats didn't use up the limit of 2: the second real message still got in.
    assert other.status_code == 202
    assert await count(db_session, ContactMessage) == 2
    assert len(sent) == 2


# --- two copies racing -------------------------------------------------------------------


@pytest.mark.usefixtures("db_session")  # skips like the other database tests
async def test_a_racing_copy_gets_the_first_result() -> None:
    # Real commits on two connections: the test transaction would only hold a lock.
    settings = get_settings()
    engine = create_async_engine(
        settings.database_url, poolclass=pool.NullPool, connect_args=connect_args(settings)
    )
    key = f"race-{uuid4().hex}"
    try:
        async with AsyncSession(engine) as first, AsyncSession(engine) as second:
            assert await idempotency.earlier(second, key, "race_test") is None

            assert await idempotency.commit_once(first, key, "race_test", 1) is True
            assert await idempotency.commit_once(second, key, "race_test", 2) is False

            assert await idempotency.earlier(second, key, "race_test") == idempotency.Earlier(1)
    finally:
        async with engine.begin() as connection:
            await connection.execute(
                delete(IdempotencyKey).where(IdempotencyKey.idempotency_key == key)
            )
        await engine.dispose()
