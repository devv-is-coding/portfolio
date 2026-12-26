"""Folders in a project's gallery: nesting, moving, the cover rule and what a delete takes along."""

from collections.abc import AsyncIterator
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.imagekit import get_media_url_endpoint
from app.main import app
from app.models import Media, ProjectFolder, ProjectImage
from app.routers.media import get_file_deleter
from app.services.projects import MAX_FOLDER_DEPTH
from tests.integration.factories import audit_entries, create_media, create_via_api

pytestmark = pytest.mark.anyio

ENDPOINT = "https://ik.imagekit.io/portfolio"


class Gallery:
    """A project's gallery, written to through the API."""

    def __init__(self, client: AsyncClient, headers: dict[str, str], project_id: int, cover: int):
        self.client = client
        self.headers = headers
        self.project = f"/admin/projects/{project_id}"
        self.cover = cover

    async def folder(self, name: str, parent: int | None = None, **fields: object) -> int:
        body: dict[str, object] = {"cover_media_id": self.cover, "parent_id": parent} | fields
        created = await create_via_api(
            self.client, f"{self.project}/folders", self.headers, name=name, **body
        )
        return int(created["id"])

    async def image(self, folder: int | None) -> int:
        created = await create_via_api(
            self.client,
            f"{self.project}/images",
            self.headers,
            media_id=self.cover,
            folder_id=folder,
        )
        return int(created["id"])

    async def patch(self, path: str, **fields: object) -> tuple[int, Any]:
        response = await self.client.patch(
            f"{self.project}/{path}", json=fields, headers=self.headers
        )
        return response.status_code, response.json()

    async def delete(self, path: str) -> int:
        response = await self.client.delete(f"{self.project}/{path}", headers=self.headers)
        return response.status_code

    async def read(self) -> dict[str, Any]:
        body: dict[str, Any] = (await self.client.get(self.project, headers=self.headers)).json()
        return body


@pytest.fixture
async def client(api: AsyncClient) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_media_url_endpoint] = lambda: ENDPOINT
    yield api


@pytest.fixture
async def gallery(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> Gallery:
    media = await create_media(db_session, "cover", file_path="/cover.webp")
    project = await create_via_api(
        client, "/admin/projects", admin_headers, title="Dorm", status="published"
    )
    return Gallery(client, admin_headers, project["id"], media.id)


def _error(body: Any) -> tuple[str, str]:
    [detail] = body["error"]["details"]
    return detail["field"], detail["message"]


async def test_folders_nest_and_are_public_with_their_images(
    gallery: Gallery, client: AsyncClient, db_session: AsyncSession
) -> None:
    regular = await gallery.folder("Regular users", display_order=3)
    tenant = await gallery.folder("Tenant", display_order=2)
    staff = await gallery.folder("Staff", tenant)
    in_root = await gallery.image(None)
    in_staff = await gallery.image(staff)

    project = (await client.get("/projects/dorm")).json()

    assert [(f["id"], f["name"], f["parent_id"]) for f in project["folders"]] == [
        (staff, "Staff", tenant),
        (tenant, "Tenant", None),
        (regular, "Regular users", None),
    ]
    assert project["folders"][0]["cover"]["url"] == f"{ENDPOINT}/cover.webp"
    assert [(i["id"], i["folder_id"]) for i in project["images"]] == [
        (in_root, None),
        (in_staff, staff),
    ]
    entries = await audit_entries(db_session, "project_folder.create")
    assert entries[-1].details is not None
    assert (entries[-1].details["name"], entries[-1].details["parent_id"]) == ("Staff", tenant)


@pytest.mark.parametrize(
    ("fields", "field"),
    [
        ({"cover_media_id": None}, "body.cover_media_id"),
        ({"cover_media_id": 999_999_999}, "body.cover_media_id"),
        ({"name": "  "}, "body.name"),
        ({"name": "x" * 101}, "body.name"),
        ({"parent_id": 999_999_999}, "body.parent_id"),
        ({"colour": "red"}, "body.colour"),
    ],
)
async def test_folder_input_is_validated(
    gallery: Gallery, fields: dict[str, object], field: str
) -> None:
    body = {"name": "Tenant", "cover_media_id": gallery.cover} | fields
    created = await gallery.client.post(
        f"{gallery.project}/folders", json=body, headers=gallery.headers
    )
    folder = await gallery.folder("Tenant")
    status, changed = await gallery.patch(f"folders/{folder}", **fields)

    assert (created.status_code, status) == (422, 422)
    assert _error(created.json())[0] == _error(changed)[0] == field


async def test_a_folder_needs_a_cover_and_it_must_be_an_image(
    gallery: Gallery, db_session: AsyncSession
) -> None:
    pdf = await create_media(db_session, "doc", "application/pdf")

    async def create(**fields: object) -> Any:
        response = await gallery.client.post(
            f"{gallery.project}/folders", json={"name": "A"} | fields, headers=gallery.headers
        )
        assert response.status_code == 422
        return _error(response.json())

    assert await create() == ("body.cover_media_id", "Field required")
    assert await create(cover_media_id=pdf.id) == ("body.cover_media_id", "Must be an image")


async def test_update_renames_moves_and_audits(gallery: Gallery, db_session: AsyncSession) -> None:
    tenant = await gallery.folder("Tenant")
    staff = await gallery.folder("Staf")

    status, moved = await gallery.patch(f"folders/{staff}", name="Staff", parent_id=tenant)
    _, renamed = await gallery.patch(f"folders/{staff}", display_order=4)
    _, back = await gallery.patch(f"folders/{staff}", parent_id=None)

    assert (status, moved["name"], moved["parent_id"]) == (200, "Staff", tenant)
    assert (renamed["parent_id"], renamed["display_order"]) == (tenant, 4)  # stays where it was
    assert back["parent_id"] is None
    first = (await audit_entries(db_session, "project_folder.update"))[0]
    assert first.details == {
        "name": {"old": "Staf", "new": "Staff"},
        "parent_id": {"old": None, "new": tenant},
    }


async def test_a_folder_cannot_go_inside_itself(gallery: Gallery) -> None:
    a = await gallery.folder("A")
    b = await gallery.folder("B", a)
    c = await gallery.folder("C", b)

    for target in (a, b, c):
        status, body = await gallery.patch(f"folders/{a}", parent_id=target)
        assert status == 422
        assert _error(body) == ("body.parent_id", "A folder can't go inside itself")
    assert (await gallery.patch(f"folders/{c}", parent_id=a))[0] == 200


async def test_folders_stop_at_the_deepest_level(gallery: Gallery) -> None:
    parent: int | None = None
    levels = []
    for level in range(MAX_FOLDER_DEPTH):
        parent = await gallery.folder(f"Level {level + 1}", parent)
        levels.append(parent)
    too_deep = await gallery.client.post(
        f"{gallery.project}/folders",
        json={"name": "Deeper", "cover_media_id": gallery.cover, "parent_id": parent},
        headers=gallery.headers,
    )
    outer = await gallery.folder("Outer")
    status, body = await gallery.patch(f"folders/{levels[0]}", parent_id=outer)

    assert _error(too_deep.json()) == ("body.parent_id", "Folders can be at most 10 levels deep")
    # Moving counts what the folder holds: its deepest level would be the eleventh.
    assert (status, _error(body)[0]) == (422, "body.parent_id")
    assert (await gallery.patch(f"folders/{levels[1]}", parent_id=outer))[0] == 200


async def test_images_move_between_folders(gallery: Gallery) -> None:
    folder = await gallery.folder("Tenant")
    image = await gallery.image(None)

    _, moved = await gallery.patch(f"images/{image}", folder_id=folder)
    _, relabelled = await gallery.patch(f"images/{image}", alt_text="Tenant list")
    _, back = await gallery.patch(f"images/{image}", folder_id=None)
    status, unknown = await gallery.patch(f"images/{image}", folder_id=999_999_999)

    assert (moved["folder_id"], relabelled["folder_id"], back["folder_id"]) == (
        folder,
        folder,
        None,
    )
    assert (status, _error(unknown)[0]) == (422, "body.folder_id")


async def test_folders_of_another_project_are_out_of_reach(
    gallery: Gallery, client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    other = await create_via_api(client, "/admin/projects", admin_headers, title="Other")
    theirs = await Gallery(client, admin_headers, other["id"], gallery.cover).folder("Theirs")
    mine = await gallery.folder("Mine")

    created = await client.post(
        f"{gallery.project}/images",
        json={"media_id": gallery.cover, "folder_id": theirs},
        headers=admin_headers,
    )
    moved_status, _ = await gallery.patch(f"folders/{mine}", parent_id=theirs)
    renamed_status, _ = await gallery.patch(f"folders/{theirs}", name="Stolen")
    no_project = await client.post(
        "/admin/projects/999999999/folders",
        json={"name": "A", "cover_media_id": gallery.cover},
        headers=admin_headers,
    )

    assert (created.status_code, moved_status) == (422, 422)
    assert (renamed_status, await gallery.delete(f"folders/{theirs}")) == (404, 404)
    assert no_project.status_code == 404


async def test_deleting_a_folder_takes_everything_inside_but_keeps_media(
    gallery: Gallery, db_session: AsyncSession
) -> None:
    tenant = await gallery.folder("Tenant")
    staff = await gallery.folder("Staff", tenant)
    manager = await gallery.folder("Manager", staff)
    kept = await gallery.folder("Regular users")
    await gallery.image(tenant)
    await gallery.image(manager)
    kept_images = [await gallery.image(None), await gallery.image(kept)]

    status = await gallery.delete(f"folders/{tenant}")

    project = await gallery.read()
    assert status == 204
    assert [folder["id"] for folder in project["folders"]] == [kept]
    assert [image["id"] for image in project["images"]] == kept_images
    assert await db_session.get(Media, gallery.cover) is not None
    [entry] = await audit_entries(db_session, "project_folder.delete")
    assert entry.details is not None
    assert entry.details["name"] == "Tenant"


async def test_deleting_the_project_takes_its_deepest_folders(
    gallery: Gallery, db_session: AsyncSession
) -> None:
    parent: int | None = None
    for level in range(MAX_FOLDER_DEPTH):
        parent = await gallery.folder(f"Level {level + 1}", parent)
        await gallery.image(parent)

    response = await gallery.client.delete(gallery.project, headers=gallery.headers)

    assert response.status_code == 204
    for model in (ProjectFolder, ProjectImage):
        assert await db_session.scalar(select(func.count()).select_from(model)) == 0


async def test_a_cover_cannot_be_deleted_from_the_library(
    gallery: Gallery, db_session: AsyncSession
) -> None:
    deleted_files: list[str] = []
    app.dependency_overrides[get_file_deleter] = lambda: deleted_files.append
    folder = await gallery.folder("Tenant")
    other = await create_media(db_session, "other")
    url = f"/admin/media/{gallery.cover}"

    refused = await gallery.client.delete(url, headers=gallery.headers)
    kept = list(deleted_files)
    await gallery.patch(f"folders/{folder}", cover_media_id=other.id)
    deleted = await gallery.client.delete(url, headers=gallery.headers)

    assert refused.status_code == 409
    assert refused.json()["error"]["message"] == (
        'This is the cover of the folder "Tenant" in "Dorm": give the folder another cover first'
    )
    assert deleted.status_code == 204
    assert (kept, deleted_files) == ([], ["cover"])  # the file itself goes only once unused


async def test_a_repeated_create_returns_the_first_folder(gallery: Gallery) -> None:
    async def create() -> int:
        response = await gallery.client.post(
            f"{gallery.project}/folders",
            json={"name": "Tenant", "cover_media_id": gallery.cover},
            headers=gallery.headers | {"Idempotency-Key": "folder-key-1"},
        )
        assert response.status_code == 201
        return int(response.json()["id"])

    assert await create() == await create()
    assert len((await gallery.read())["folders"]) == 1
