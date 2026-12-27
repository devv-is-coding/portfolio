from collections.abc import AsyncIterator

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.imagekit import get_media_url_endpoint
from app.main import app
from app.models import Project, ProjectImage, Skill
from tests.integration.factories import audit_entries, create_media

pytestmark = pytest.mark.anyio

ENDPOINT = "https://ik.imagekit.io/portfolio"


@pytest.fixture
async def client(api: AsyncClient) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_media_url_endpoint] = lambda: ENDPOINT
    yield api


async def _create(
    client: AsyncClient, headers: dict[str, str], **fields: object
) -> dict[str, object]:
    response = await client.post("/admin/projects", json=fields, headers=headers)
    assert response.status_code == 201, response.text
    body: dict[str, object] = response.json()
    return body


async def _skill(session: AsyncSession, name: str, order: int = 0) -> Skill:
    skill = Skill(name=name, slug=name.lower(), display_order=order)
    session.add(skill)
    await session.flush()
    return skill


# --- create and publish ----------------------------------------------------------------


async def test_create_a_draft_with_a_slug_from_the_title(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    project = await _create(client, admin_headers, title="Online Shop", live_url="https://shop.dev")

    assert (project["slug"], project["status"], project["published_at"]) == (
        "online-shop",
        "draft",
        None,
    )
    assert project["live_url"] == "https://shop.dev/"
    [entry] = await audit_entries(db_session, "project.create")
    assert entry.details == {"title": "Online Shop", "slug": "online-shop", "status": "draft"}


async def test_publishing_sets_published_at_unless_given(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    now_published = await _create(client, admin_headers, title="A", status="published")
    dated = await _create(
        client,
        admin_headers,
        title="B",
        status="published",
        published_at="2025-01-02T10:00:00+08:00",
    )

    assert now_published["published_at"] is not None
    assert dated["published_at"] == "2025-01-02T02:00:00"  # stored as UTC


async def test_published_at_cannot_be_cleared_while_published(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    project = await _create(client, admin_headers, title="A", status="published")
    url = f"/admin/projects/{project['id']}"

    create = await client.post(
        "/admin/projects",
        json={"title": "B", "status": "published", "published_at": None},
        headers=admin_headers,
    )
    clear = await client.patch(url, json={"published_at": None}, headers=admin_headers)
    archive_and_clear = await client.patch(
        url, json={"status": "archived", "published_at": None}, headers=admin_headers
    )

    for response in (create, clear):
        assert response.status_code == 422
        assert response.json()["error"]["details"][0]["field"] == "body.published_at"
    assert archive_and_clear.status_code == 200


async def test_patch_publishes_and_audits_both_fields(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    project = await _create(client, admin_headers, title="A")

    published = await client.patch(
        f"/admin/projects/{project['id']}", json={"status": "published"}, headers=admin_headers
    )

    assert published.json()["status"] == "published"
    assert published.json()["published_at"] is not None
    [entry] = await audit_entries(db_session, "project.update")
    assert entry.details is not None
    assert entry.details["status"] == {"old": "draft", "new": "published"}
    published_at = entry.details["published_at"]
    assert isinstance(published_at, dict)
    assert published_at["old"] is None


@pytest.mark.parametrize(
    ("fields", "status_code", "field"),
    [
        ({"title": ""}, 422, "body.title"),
        ({"title": "日本語"}, 422, "body.slug"),
        ({"title": "A", "slug": "Not Valid"}, 422, "body.slug"),
        ({"title": "A", "status": "deleted"}, 422, "body.status"),
        ({"title": "A", "project_type": "school"}, 422, "body.project_type"),
        ({"title": "A", "live_url": "javascript:alert(1)"}, 422, "body.live_url"),
        ({"title": "A", "short_description": "x" * 501}, 422, "body.short_description"),
        ({"title": "A", "thumbnail_media_id": 999_999_999}, 422, "body.thumbnail_media_id"),
        ({"title": "A", "secret": True}, 422, "body.secret"),
    ],
)
async def test_create_validates(
    client: AsyncClient,
    admin_headers: dict[str, str],
    fields: dict[str, object],
    status_code: int,
    field: str,
) -> None:
    response = await client.post("/admin/projects", json=fields, headers=admin_headers)

    assert response.status_code == status_code
    assert [d["field"] for d in response.json()["error"]["details"]] == [field]


async def test_duplicate_slug_is_409_and_thumbnail_must_be_an_image(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    await _create(client, admin_headers, title="Shop")
    pdf = await create_media(db_session, "doc1", "application/pdf")

    # The thumbnail check first: the 409's rollback also drops the uncommitted media row.
    pdf_thumb = await client.post(
        "/admin/projects", json={"title": "B", "thumbnail_media_id": pdf.id}, headers=admin_headers
    )
    duplicate = await client.post("/admin/projects", json={"title": "SHOP"}, headers=admin_headers)

    assert duplicate.status_code == 409
    assert pdf_thumb.json()["error"]["details"][0]["message"] == "Must be an image"


# --- public visibility -----------------------------------------------------------------


async def test_drafts_and_archived_projects_are_never_public(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    await _create(client, admin_headers, title="Draft")
    await _create(client, admin_headers, title="Archived", status="archived")
    await _create(client, admin_headers, title="Live", status="published")

    listed = (await client.get("/projects")).json()
    draft = await client.get("/projects/draft")
    archived = await client.get("/projects/archived")
    live = await client.get("/projects/live")

    assert [p["slug"] for p in listed["items"]] == ["live"]
    assert (draft.status_code, archived.status_code, live.status_code) == (404, 404, 200)
    assert "status" not in live.json()
    assert "description" not in listed["items"][0]


async def test_public_list_filters_searches_and_sorts(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    python = await _skill(db_session, "Python")
    shop = await _create(
        client, admin_headers, title="Shop", status="published", is_featured=True, display_order=2
    )
    await _create(
        client,
        admin_headers,
        title="Blog engine",
        short_description="A Markdown blog",
        status="published",
        display_order=1,
    )
    await client.put(
        f"/admin/projects/{shop['id']}/skills",
        json={"skill_ids": [python.id]},
        headers=admin_headers,
    )

    async def slugs(query: str = "") -> list[str]:
        return [p["slug"] for p in (await client.get(f"/projects?{query}")).json()["items"]]

    assert await slugs() == ["blog-engine", "shop"]
    assert await slugs("featured=true") == ["shop"]
    assert await slugs("skill=python") == ["shop"]
    assert await slugs("q=markdown") == ["blog-engine"]
    assert await slugs("sort=-display_order") == ["shop", "blog-engine"]
    assert (await client.get("/projects?sort=created_at")).status_code == 422


async def test_project_type_defaults_to_work_and_filters_both_lists(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    work = await _create(client, admin_headers, title="Client site", status="published")
    await _create(client, admin_headers, title="Synth", status="published", project_type="hobby")
    moved = await client.patch(
        f"/admin/projects/{work['id']}", json={"project_type": "personal"}, headers=admin_headers
    )
    cleared = await client.patch(
        f"/admin/projects/{work['id']}", json={"project_type": None}, headers=admin_headers
    )

    async def slugs(path: str) -> list[str]:
        return [p["slug"] for p in (await client.get(path, headers=admin_headers)).json()["items"]]

    assert (work["project_type"], moved.json()["project_type"]) == ("work", "personal")
    assert cleared.status_code == 422
    for path in ("/projects", "/admin/projects"):
        assert await slugs(f"{path}?project_type=hobby") == ["synth"]
        assert await slugs(f"{path}?project_type=personal") == ["client-site"]
        assert await slugs(f"{path}?project_type=work") == []
        assert (
            await client.get(f"{path}?project_type=x", headers=admin_headers)
        ).status_code == 422
    assert (await client.get("/projects/synth")).json()["project_type"] == "hobby"
    [entry] = await audit_entries(db_session, "project.update")
    assert entry.details == {"project_type": {"old": "work", "new": "personal"}}


# --- admin reads, update, delete -------------------------------------------------------


async def test_admin_lists_every_status_and_filters_by_status(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    await _create(client, admin_headers, title="Draft")
    await _create(client, admin_headers, title="Live", status="published")

    every = (await client.get("/admin/projects", headers=admin_headers)).json()
    drafts = (await client.get("/admin/projects?status=draft", headers=admin_headers)).json()

    assert sorted(p["slug"] for p in every["items"]) == ["draft", "live"]
    assert [p["slug"] for p in drafts["items"]] == ["draft"]


async def test_update_validates_and_404s(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    project = await _create(client, admin_headers, title="A")
    url = f"/admin/projects/{project['id']}"

    responses = [
        await client.patch(url, json={"title": None}, headers=admin_headers),
        await client.patch(url, json={"status": None}, headers=admin_headers),
        await client.patch("/admin/projects/999999999", json={"title": "x"}, headers=admin_headers),
        await client.get("/admin/projects/999999999", headers=admin_headers),
    ]

    assert [r.status_code for r in responses] == [422, 422, 404, 404]


async def test_delete_removes_gallery_and_skill_links_but_keeps_media(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    media = await create_media(db_session, "shot1")
    skill = await _skill(db_session, "Python")
    project = await _create(client, admin_headers, title="A")
    await client.post(
        f"/admin/projects/{project['id']}/images",
        json={"media_id": media.id},
        headers=admin_headers,
    )
    await client.put(
        f"/admin/projects/{project['id']}/skills",
        json={"skill_ids": [skill.id]},
        headers=admin_headers,
    )

    deleted = await client.delete(f"/admin/projects/{project['id']}", headers=admin_headers)

    assert deleted.status_code == 204
    assert await db_session.get(Project, project["id"]) is None
    images = await db_session.scalars(select(ProjectImage).where(ProjectImage.media_id == media.id))
    assert images.all() == []
    assert await db_session.get(Skill, skill.id) is not None
    [entry] = await audit_entries(db_session, "project.delete")
    assert entry.details == {"title": "A", "slug": "a"}


# --- skills ------------------------------------------------------------------------------


async def test_replace_skills_sets_exactly_the_list(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    python = await _skill(db_session, "Python", order=2)
    go = await _skill(db_session, "Go", order=1)
    project = await _create(client, admin_headers, title="A")
    url = f"/admin/projects/{project['id']}/skills"

    both = await client.put(
        url, json={"skill_ids": [python.id, go.id, go.id]}, headers=admin_headers
    )
    one = await client.put(url, json={"skill_ids": [python.id]}, headers=admin_headers)
    unknown = await client.put(
        url, json={"skill_ids": [python.id, 999_999_999]}, headers=admin_headers
    )
    missing_project = await client.put(
        "/admin/projects/999999999/skills", json={"skill_ids": []}, headers=admin_headers
    )

    assert [s["name"] for s in both.json()["skills"]] == ["Go", "Python"]  # by display order
    assert [s["name"] for s in one.json()["skills"]] == ["Python"]
    assert unknown.status_code == 422
    assert unknown.json()["error"]["details"][0]["message"] == "Unknown ids: 999999999"
    assert missing_project.status_code == 404
    entries = await audit_entries(db_session, "project.skills_update")
    assert [e.details for e in entries] == [
        {"skill_ids": {"old": [], "new": sorted([python.id, go.id])}},
        {"skill_ids": {"old": sorted([python.id, go.id]), "new": [python.id]}},
    ]


# --- gallery -----------------------------------------------------------------------------


async def test_gallery_add_order_override_and_remove(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    first = await create_media(db_session, "shot1", file_path="/one.webp")
    first.alt_text = "Library alt"
    second = await create_media(db_session, "shot2", file_path="/two.webp")
    project = await _create(client, admin_headers, title="A", status="published")
    images_url = f"/admin/projects/{project['id']}/images"

    one = (
        await client.post(
            images_url, json={"media_id": first.id, "display_order": 2}, headers=admin_headers
        )
    ).json()
    two = (
        await client.post(
            images_url,
            json={"media_id": second.id, "alt_text": "Checkout page", "display_order": 1},
            headers=admin_headers,
        )
    ).json()

    gallery = (await client.get("/projects/a")).json()["images"]
    assert [image["id"] for image in gallery] == [two["id"], one["id"]]
    assert gallery[0]["image"]["alt_text"] == "Checkout page"  # override
    assert gallery[1]["image"]["alt_text"] == "Library alt"  # from the media
    assert gallery[1]["image"]["url"] == f"{ENDPOINT}/one.webp"

    moved = await client.patch(
        f"{images_url}/{one['id']}", json={"display_order": 0}, headers=admin_headers
    )
    removed = await client.delete(f"{images_url}/{two['id']}", headers=admin_headers)

    assert moved.json()["display_order"] == 0
    assert removed.status_code == 204
    assert [i["id"] for i in (await client.get("/projects/a")).json()["images"]] == [one["id"]]


async def test_gallery_rejects_documents_and_images_of_other_projects(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    pdf = await create_media(db_session, "doc1", "application/pdf")
    shot = await create_media(db_session, "shot1")
    a = await _create(client, admin_headers, title="A")
    b = await _create(client, admin_headers, title="B")
    image = (
        await client.post(
            f"/admin/projects/{a['id']}/images", json={"media_id": shot.id}, headers=admin_headers
        )
    ).json()

    document = await client.post(
        f"/admin/projects/{a['id']}/images", json={"media_id": pdf.id}, headers=admin_headers
    )
    other_project = await client.patch(
        f"/admin/projects/{b['id']}/images/{image['id']}",
        json={"display_order": 1},
        headers=admin_headers,
    )
    no_project = await client.post(
        "/admin/projects/999999999/images", json={"media_id": shot.id}, headers=admin_headers
    )

    assert document.status_code == 422
    assert (other_project.status_code, no_project.status_code) == (404, 404)


# --- work period and summary -----------------------------------------------------------

SUMMARY = {
    "role": "Full-stack developer, solo",
    "problem": "Orders came in through chat messages.",
    "outcome": "One checkout; orders in one list.",
}


async def test_work_period_and_summary_are_shown_publicly(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    await _create(
        client,
        admin_headers,
        title="Timing",
        status="published",
        started_on="2025-03-01",
        ended_on="2025-06-30",
        **SUMMARY,
    )

    [listed] = (await client.get("/projects")).json()["items"]
    detail = (await client.get("/projects/timing")).json()

    assert (listed["started_on"], listed["ended_on"]) == ("2025-03-01", "2025-06-30")
    assert "role" not in listed
    assert {key: detail[key] for key in SUMMARY} == SUMMARY
    assert (detail["started_on"], detail["ended_on"]) == ("2025-03-01", "2025-06-30")


async def test_an_end_before_the_start_is_refused(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    refused = await client.post(
        "/admin/projects",
        json={"title": "Timing", "started_on": "2025-06-01", "ended_on": "2025-01-01"},
        headers=admin_headers,
    )
    project = await _create(client, admin_headers, title="Timing", started_on="2025-03-01")
    url = f"/admin/projects/{project['id']}"

    end_too_early = await client.patch(url, json={"ended_on": "2025-02-01"}, headers=admin_headers)
    ended = await client.patch(url, json={"ended_on": "2025-12-31"}, headers=admin_headers)
    start_after_end = await client.patch(
        url, json={"started_on": "2026-01-01"}, headers=admin_headers
    )
    moved = await client.patch(
        url, json={"started_on": "2026-01-01", "ended_on": None}, headers=admin_headers
    )

    assert refused.status_code == 422
    assert refused.json()["error"]["details"][0]["field"] == "body.ended_on"
    assert end_too_early.json()["error"]["details"][0] == {
        "field": "body.ended_on",
        "message": "Must not be before the start date",
        "type": "date_order",
    }
    assert ended.status_code == 200
    # A new start is checked against the stored end, and refused without changing anything.
    assert start_after_end.status_code == 422
    assert start_after_end.json()["error"]["details"][0]["field"] == "body.started_on"
    # Moving the start while clearing the end in the same request is fine.
    assert (moved.status_code, moved.json()["started_on"], moved.json()["ended_on"]) == (
        200,
        "2026-01-01",
        None,
    )


async def test_patch_sets_and_clears_the_period_and_summary(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    project = await _create(client, admin_headers, title="Timing")
    url = f"/admin/projects/{project['id']}"

    filled = await client.patch(
        url, json={"started_on": "2025-03-01", "role": "Lead developer"}, headers=admin_headers
    )
    cleared = await client.patch(
        url, json={"started_on": None, "role": "  "}, headers=admin_headers
    )

    assert (filled.json()["started_on"], filled.json()["role"]) == ("2025-03-01", "Lead developer")
    assert (cleared.json()["started_on"], cleared.json()["role"]) == (None, None)
    first, second = await audit_entries(db_session, "project.update")
    assert first.details == {
        "started_on": {"old": None, "new": "2025-03-01"},
        "role": {"old": None, "new": "Lead developer"},
    }
    assert second.details == {
        "started_on": {"old": "2025-03-01", "new": None},
        "role": {"old": "Lead developer", "new": None},
    }


@pytest.mark.parametrize(
    ("fields", "field"),
    [
        ({"role": "x" * 201}, "body.role"),
        ({"problem": "x" * 501}, "body.problem"),
        ({"outcome": "x" * 501}, "body.outcome"),
        ({"started_on": "2025-13-01"}, "body.started_on"),
    ],
)
async def test_summary_and_period_are_validated(
    client: AsyncClient, admin_headers: dict[str, str], fields: dict[str, object], field: str
) -> None:
    response = await client.post(
        "/admin/projects", json={"title": "Timing"} | fields, headers=admin_headers
    )

    assert response.status_code == 422
    assert [detail["field"] for detail in response.json()["error"]["details"]] == [field]


# --- the project's box: short texts, colour and pictures -------------------------------

BOX = {
    "short_title": "Marathon",
    "tagline": "Desktop app that times races",
    "color": "#1e3d7a",
}


async def test_box_fields_are_shown_publicly(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    await _create(client, admin_headers, title="Timing", status="published", **BOX)

    [listed] = (await client.get("/projects")).json()["items"]
    detail = (await client.get("/projects/timing")).json()

    for project in (listed, detail):
        assert {key: project[key] for key in BOX} == BOX
        assert project["box_images"] == []


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("short_title", "x" * 41),
        ("tagline", "x" * 61),
        ("color", "#11394A"),
        ("color", "#123"),
        ("color", "teal"),
    ],
)
async def test_box_fields_are_validated(
    client: AsyncClient, admin_headers: dict[str, str], field: str, value: str
) -> None:
    refused = await client.post(
        "/admin/projects", json={"title": "A", field: value}, headers=admin_headers
    )

    assert refused.status_code == 422
    assert [d["field"] for d in refused.json()["error"]["details"]] == [f"body.{field}"]


async def test_blank_box_text_is_stored_as_null(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    project = await _create(client, admin_headers, title="A", short_title=" ", tagline="", color="")

    assert (project["short_title"], project["tagline"], project["color"]) == (None, None, None)


async def test_ticked_pictures_are_the_box_pictures(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    project = await _create(client, admin_headers, title="A", status="published")
    await _create(client, admin_headers, title="B", status="published")
    url = f"/admin/projects/{project['id']}"
    media = {
        name: await create_media(db_session, f"box-{name}", file_path=f"/{name}.webp")
        for name in "abcde"
    }
    folder = (
        await client.post(
            f"{url}/folders",
            json={"name": "Inside", "cover_media_id": media["a"].id},
            headers=admin_headers,
        )
    ).json()
    # b isn't ticked; e is in a folder; the four ticked ones are one too many.
    for order, name in zip(range(5, 0, -1), "abcde", strict=True):
        created = await client.post(
            f"{url}/images",
            json={
                "media_id": media[name].id,
                "alt_text": f"Picture {name}",
                "display_order": order,
                "folder_id": folder["id"] if name == "e" else None,
            }
            | ({} if name == "b" else {"on_box": True}),
            headers=admin_headers,
        )
        assert created.json()["on_box"] is (name != "b")

    listed = {p["slug"]: p for p in (await client.get("/projects")).json()["items"]}
    detail = (await client.get("/projects/a")).json()
    admin = (await client.get(url, headers=admin_headers)).json()

    for read in (listed["a"], detail, admin):
        assert [image["url"] for image in read["box_images"]] == [
            f"{ENDPOINT}/{name}.webp" for name in "edc"
        ]
        assert read["box_images"][0]["alt_text"] == "Picture e"  # the gallery's own alt text
    assert listed["b"]["box_images"] == []


async def test_patch_ticks_and_unticks_a_picture(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    shot = await create_media(db_session, "box-shot")
    project = await _create(client, admin_headers, title="A", status="published")
    images_url = f"/admin/projects/{project['id']}/images"
    image = (
        await client.post(images_url, json={"media_id": shot.id}, headers=admin_headers)
    ).json()
    url = f"{images_url}/{image['id']}"

    ticked = await client.patch(url, json={"on_box": True}, headers=admin_headers)
    with_picture = (await client.get("/projects/a")).json()["box_images"]
    unticked = await client.patch(url, json={"on_box": False}, headers=admin_headers)
    without = (await client.get("/projects/a")).json()["box_images"]
    refused = await client.patch(url, json={"on_box": None}, headers=admin_headers)

    assert (ticked.json()["on_box"], len(with_picture)) == (True, 1)
    assert (unticked.json()["on_box"], without) == (False, [])
    assert refused.status_code == 422
    assert [d["field"] for d in refused.json()["error"]["details"]] == ["body.on_box"]
    entries = await audit_entries(db_session, "project_image.update")
    assert [entry.details for entry in entries] == [
        {"on_box": {"old": False, "new": True}},
        {"on_box": {"old": True, "new": False}},
    ]
