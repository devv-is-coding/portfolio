"""Portfolio projects: public reads (published only), admin CRUD, gallery and skills."""

from collections.abc import Mapping, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError, ValidationFailedError
from app.core.pagination import Page, PageParams, Sort
from app.core.slugs import slug_or_explicit
from app.core.validators import ensure_date_order
from app.models import Media, Project, ProjectFolder, ProjectImage
from app.models.enums import MediaKind, ProjectType, PublicationStatus
from app.repositories.project_folders import ProjectFolderRepository
from app.repositories.project_images import ProjectImageRepository
from app.repositories.projects import ProjectRepository
from app.repositories.skills import SkillRepository
from app.schemas.errors import ErrorDetail
from app.schemas.media import PublicMedia
from app.schemas.project import (
    SLUG_MAX_LENGTH,
    ProjectAdminRead,
    ProjectCreate,
    ProjectDetail,
    ProjectFolderCreate,
    ProjectFolderRead,
    ProjectFolderUpdate,
    ProjectImageCreate,
    ProjectImageRead,
    ProjectImageUpdate,
    ProjectSkillsUpdate,
    ProjectSummary,
    ProjectUpdate,
    SkillSummary,
)
from app.services import crud
from app.services.audit import AuditContext
from app.services.media import require_media, to_public
from app.services.publishing import publication_values, resolve_published_at

ENTITY_TYPE = "project"
IMAGE_ENTITY_TYPE = "project_image"
FOLDER_ENTITY_TYPE = "project_folder"
# Folders inside folders. InnoDB stops a cascading delete at 15 levels; no real gallery
# comes near either number.
MAX_FOLDER_DEPTH = 10
UNKNOWN_FOLDER = "No folder with this id in this project"
# Kept as dates: the JSON dump used for the rest of the body turns them into strings.
PERIOD_FIELDS = {"started_on", "ended_on"}
# Ticked gallery images a project's box shows; any more are ignored.
BOX_IMAGES = 3


class ProjectNotFoundError(NotFoundError):
    default_message = "Project not found"


class ProjectImageNotFoundError(NotFoundError):
    default_message = "Project image not found"


class ProjectFolderNotFoundError(NotFoundError):
    default_message = "Project folder not found"


# --- reads -----------------------------------------------------------------------------


def _summary_fields(
    project: Project, ticked: Sequence[ProjectImage], url_endpoint: str | None
) -> dict[str, object]:
    """`ticked`: the project's `on_box` images, in display order."""
    return {
        "id": project.id,
        "title": project.title,
        "slug": project.slug,
        "short_description": project.short_description,
        "thumbnail": to_public(project.thumbnail, url_endpoint),
        "live_url": project.live_url,
        "repository_url": project.repository_url,
        "project_type": project.project_type,
        "is_featured": project.is_featured,
        "display_order": project.display_order,
        "published_at": project.published_at,
        "started_on": project.started_on,
        "ended_on": project.ended_on,
        "short_title": project.short_title,
        "tagline": project.tagline,
        "color": project.color,
        "box_images": [_image_read(image, url_endpoint).image for image in ticked[:BOX_IMAGES]],
        "skills": [SkillSummary.model_validate(skill) for skill in project.skills],
    }


def _required_media(media: Media, url_endpoint: str | None) -> PublicMedia:
    public = to_public(media, url_endpoint)
    if public is None:  # can't happen: gallery images and covers are NOT NULL
        raise ValueError("a gallery item has no media")
    return public


def _folder_read(folder: ProjectFolder, url_endpoint: str | None) -> ProjectFolderRead:
    return ProjectFolderRead(
        id=folder.id,
        parent_id=folder.parent_id,
        name=folder.name,
        cover_media_id=folder.cover_media_id,
        cover=_required_media(folder.cover, url_endpoint),
        display_order=folder.display_order,
    )


def _image_read(image: ProjectImage, url_endpoint: str | None) -> ProjectImageRead:
    media = _required_media(image.media, url_endpoint)
    return ProjectImageRead(
        id=image.id,
        folder_id=image.folder_id,
        media_id=image.media_id,
        image=media.model_copy(update={"alt_text": image.alt_text or media.alt_text}),
        display_order=image.display_order,
        on_box=image.on_box,
    )


def _detail_fields(project: Project, url_endpoint: str | None) -> dict[str, object]:
    ticked = [image for image in project.images if image.on_box]
    return _summary_fields(project, ticked, url_endpoint) | {
        "description": project.description,
        "role": project.role,
        "problem": project.problem,
        "outcome": project.outcome,
        "folders": [_folder_read(folder, url_endpoint) for folder in project.folders],
        "images": [_image_read(image, url_endpoint) for image in project.images],
        "updated_at": project.updated_at,
    }


def to_admin_read(project: Project, url_endpoint: str | None) -> ProjectAdminRead:
    return ProjectAdminRead.model_validate(
        _detail_fields(project, url_endpoint)
        | {
            "status": project.status,
            "thumbnail_media_id": project.thumbnail_media_id,
            "created_at": project.created_at,
        }
    )


async def list_published(
    session: AsyncSession,
    url_endpoint: str | None,
    *,
    project_type: ProjectType | None,
    featured: bool | None,
    skill_slug: str | None,
    q: str | None,
    sort: Sort,
    page: PageParams,
) -> Page[ProjectSummary]:
    items, total = await ProjectRepository(session).search(
        published_only=True,
        project_type=project_type,
        featured=featured,
        skill_slug=skill_slug,
        q=q,
        sort=sort,
        page=page,
    )
    summaries = [
        ProjectSummary.model_validate(_summary_fields(p, p.box_images, url_endpoint)) for p in items
    ]
    return Page.create(summaries, total, page)


async def get_published(
    session: AsyncSession, url_endpoint: str | None, slug: str
) -> ProjectDetail:
    """Drafts and archived projects are a 404, exactly like missing ones."""
    project = await ProjectRepository(session).get_published_by_slug(slug)
    if project is None:
        raise ProjectNotFoundError
    return ProjectDetail.model_validate(_detail_fields(project, url_endpoint))


async def list_all(
    session: AsyncSession,
    url_endpoint: str | None,
    *,
    status: PublicationStatus | None,
    project_type: ProjectType | None,
    q: str | None,
    sort: Sort,
    page: PageParams,
) -> Page[ProjectAdminRead]:
    items, total = await ProjectRepository(session).search(
        published_only=False, status=status, project_type=project_type, q=q, sort=sort, page=page
    )
    return Page.create([to_admin_read(p, url_endpoint) for p in items], total, page)


async def _load(session: AsyncSession, project_id: int) -> Project:
    project = await ProjectRepository(session).get_with_details(project_id)
    if project is None:
        raise ProjectNotFoundError
    return project


async def get(session: AsyncSession, url_endpoint: str | None, project_id: int) -> ProjectAdminRead:
    return to_admin_read(await _load(session, project_id), url_endpoint)


# --- writes ----------------------------------------------------------------------------


async def create(
    session: AsyncSession, url_endpoint: str | None, context: AuditContext, body: ProjectCreate
) -> ProjectAdminRead:
    if body.thumbnail_media_id is not None:
        await require_media(session, body.thumbnail_media_id, MediaKind.IMAGE, "thumbnail_media_id")
    ensure_date_order(body.started_on, body.ended_on, field="ended_on")
    values = body.model_dump(
        mode="json", exclude={"slug", "status", "published_at", *PERIOD_FIELDS}
    )
    project = Project(
        **values,
        started_on=body.started_on,
        ended_on=body.ended_on,
        slug=slug_or_explicit(body.slug, body.title, SLUG_MAX_LENGTH),
        status=body.status,
        published_at=resolve_published_at(
            body.status, body.published_at, sent="published_at" in body.model_fields_set
        ),
    )
    await crud.create(
        session,
        context,
        project,
        entity_type=ENTITY_TYPE,
        details={"title": project.title, "slug": project.slug, "status": project.status.value},
    )
    return to_admin_read(await _load(session, project.id), url_endpoint)


async def update(
    session: AsyncSession,
    url_endpoint: str | None,
    context: AuditContext,
    project_id: int,
    body: ProjectUpdate,
) -> ProjectAdminRead:
    if body.thumbnail_media_id is not None:
        await require_media(session, body.thumbnail_media_id, MediaKind.IMAGE, "thumbnail_media_id")
    project = await _load(session, project_id)
    # Checked against the stored dates before anything changes.
    sent = body.model_fields_set
    ensure_date_order(
        body.started_on if "started_on" in sent else project.started_on,
        body.ended_on if "ended_on" in sent else project.ended_on,
        field="ended_on" if "ended_on" in sent else "started_on",
    )
    # URLs as strings (JSON mode); status, published_at and the period keep their types.
    values = body.model_dump(
        mode="json", exclude_unset=True, exclude={"status", "published_at", *PERIOD_FIELDS}
    )
    values |= body.model_dump(include=PERIOD_FIELDS, exclude_unset=True)
    values |= publication_values(project, body.status, body.published_at, body.model_fields_set)
    if await crud.update(session, context, project, values, entity_type=ENTITY_TYPE):
        project = await _load(session, project_id)
    return to_admin_read(project, url_endpoint)


async def delete(session: AsyncSession, context: AuditContext, project_id: int) -> None:
    """Its gallery (folders and images) and skill links go with it (database cascade)."""
    project = await _load(session, project_id)
    await crud.delete(
        session,
        context,
        project,
        entity_type=ENTITY_TYPE,
        details={"title": project.title, "slug": project.slug},
    )


async def replace_skills(
    session: AsyncSession,
    url_endpoint: str | None,
    context: AuditContext,
    project_id: int,
    body: ProjectSkillsUpdate,
) -> ProjectAdminRead:
    """Set the project's skills to exactly these ids (duplicates ignored)."""
    requested = list(dict.fromkeys(body.skill_ids))
    skills = await SkillRepository(session).get_many(requested)
    crud.require_all_found(requested, skills, field="skill_ids")
    project = await _load(session, project_id)
    changed = await crud.replace_links(
        session,
        context,
        project,
        project.skills,
        skills,
        action=f"{ENTITY_TYPE}.skills_update",
        entity_type=ENTITY_TYPE,
        field="skill_ids",
    )
    if changed:
        project = await _load(session, project_id)
    return to_admin_read(project, url_endpoint)


# --- gallery ---------------------------------------------------------------------------


async def add_image(
    session: AsyncSession,
    url_endpoint: str | None,
    context: AuditContext,
    project_id: int,
    body: ProjectImageCreate,
    idempotency_key: str | None = None,
) -> ProjectImageRead:
    await _load(session, project_id)
    await require_media(session, body.media_id, MediaKind.IMAGE, "media_id")
    await _require_folder(session, project_id, body.folder_id, "folder_id")
    image = ProjectImage(project_id=project_id, **body.model_dump())
    image = await crud.create(
        session,
        context,
        image,
        entity_type=IMAGE_ENTITY_TYPE,
        details={"project_id": project_id, "media_id": body.media_id},
        idempotency_key=idempotency_key,
    )
    return await _image(session, url_endpoint, project_id, image.id)


async def _get_image(session: AsyncSession, project_id: int, image_id: int) -> ProjectImage:
    image = await ProjectImageRepository(session).get_for_project(project_id, image_id)
    if image is None:
        raise ProjectImageNotFoundError
    return image


async def _image(
    session: AsyncSession, url_endpoint: str | None, project_id: int, image_id: int
) -> ProjectImageRead:
    return _image_read(await _get_image(session, project_id, image_id), url_endpoint)


async def update_image(
    session: AsyncSession,
    url_endpoint: str | None,
    context: AuditContext,
    project_id: int,
    image_id: int,
    body: ProjectImageUpdate,
) -> ProjectImageRead:
    image = await _get_image(session, project_id, image_id)
    await _require_folder(session, project_id, body.folder_id, "folder_id")
    values = body.model_dump(exclude_unset=True)
    await crud.update(session, context, image, values, entity_type=IMAGE_ENTITY_TYPE)
    return await _image(session, url_endpoint, project_id, image_id)


async def delete_image(
    session: AsyncSession, context: AuditContext, project_id: int, image_id: int
) -> None:
    """Removes the image from the gallery; the media file itself stays in the library."""
    image = await _get_image(session, project_id, image_id)
    await crud.delete(
        session,
        context,
        image,
        entity_type=IMAGE_ENTITY_TYPE,
        details={"project_id": project_id, "media_id": image.media_id},
    )


# --- gallery folders ---------------------------------------------------------------------


def _invalid_folder(field: str, message: str) -> ValidationFailedError:
    return ValidationFailedError(
        details=[ErrorDetail(field=f"body.{field}", message=message, type="invalid_folder")]
    )


async def _require_folder(
    session: AsyncSession, project_id: int, folder_id: int | None, field: str
) -> None:
    """422 on `body.<field>` unless it is null (the gallery itself) or a folder of the project."""
    if folder_id is None:
        return
    if await ProjectFolderRepository(session).get_for_project(project_id, folder_id) is None:
        raise _invalid_folder(field, UNKNOWN_FOLDER)


def _ancestors(parents: Mapping[int, int | None], folder_id: int | None) -> list[int]:
    """The folder itself, then the ones it is in, up to the gallery."""
    path: list[int] = []
    while folder_id is not None:
        path.append(folder_id)
        folder_id = parents[folder_id]
    return path


def ensure_folder_fits(
    parents: Mapping[int, int | None], parent_id: int | None, folder_id: int | None = None
) -> None:
    """422 on `body.parent_id` unless the folder can go into `parent_id` (null: the gallery):
    a folder of the same project, not the folder itself or one inside it, and at most
    MAX_FOLDER_DEPTH levels with everything it holds. No `folder_id`: a new folder."""
    if parent_id is not None and parent_id not in parents:
        raise _invalid_folder("parent_id", UNKNOWN_FOLDER)
    above = _ancestors(parents, parent_id)
    levels = 1
    if folder_id is not None:
        if folder_id in above:
            raise _invalid_folder("parent_id", "A folder can't go inside itself")
        paths = [_ancestors(parents, id_) for id_ in parents]
        levels = max(path.index(folder_id) + 1 for path in paths if folder_id in path)
    if len(above) + levels > MAX_FOLDER_DEPTH:
        raise _invalid_folder("parent_id", f"Folders can be at most {MAX_FOLDER_DEPTH} levels deep")


async def _get_folder(session: AsyncSession, project_id: int, folder_id: int) -> ProjectFolder:
    folder = await ProjectFolderRepository(session).get_for_project(project_id, folder_id)
    if folder is None:
        raise ProjectFolderNotFoundError
    return folder


async def add_folder(
    session: AsyncSession,
    url_endpoint: str | None,
    context: AuditContext,
    project_id: int,
    body: ProjectFolderCreate,
    idempotency_key: str | None = None,
) -> ProjectFolderRead:
    if await ProjectRepository(session).get(project_id) is None:
        raise ProjectNotFoundError
    await require_media(session, body.cover_media_id, MediaKind.IMAGE, "cover_media_id")
    parents = await ProjectFolderRepository(session).lock_parents(project_id)
    ensure_folder_fits(parents, body.parent_id)
    folder = await crud.create(
        session,
        context,
        ProjectFolder(project_id=project_id, **body.model_dump()),
        entity_type=FOLDER_ENTITY_TYPE,
        details={"project_id": project_id, "name": body.name, "parent_id": body.parent_id},
        idempotency_key=idempotency_key,
    )
    return _folder_read(await _get_folder(session, project_id, folder.id), url_endpoint)


async def update_folder(
    session: AsyncSession,
    url_endpoint: str | None,
    context: AuditContext,
    project_id: int,
    folder_id: int,
    body: ProjectFolderUpdate,
) -> ProjectFolderRead:
    folder = await _get_folder(session, project_id, folder_id)
    if body.cover_media_id is not None:
        await require_media(session, body.cover_media_id, MediaKind.IMAGE, "cover_media_id")
    if "parent_id" in body.model_fields_set:
        parents = await ProjectFolderRepository(session).lock_parents(project_id)
        ensure_folder_fits(parents, body.parent_id, folder_id)
    values = body.model_dump(exclude_unset=True)
    await crud.update(session, context, folder, values, entity_type=FOLDER_ENTITY_TYPE)
    return _folder_read(await _get_folder(session, project_id, folder_id), url_endpoint)


async def delete_folder(
    session: AsyncSession, context: AuditContext, project_id: int, folder_id: int
) -> None:
    """The folders and images inside go with it (database cascade); media files stay."""
    folder = await _get_folder(session, project_id, folder_id)
    await crud.delete(
        session,
        context,
        folder,
        entity_type=FOLDER_ENTITY_TYPE,
        details={"project_id": project_id, "name": folder.name},
    )
