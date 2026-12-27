from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.core.slugs import Slug
from app.models.enums import ProjectType, PublicationStatus
from app.schemas.fields import (
    BlankToNone,
    DisplayOrder,
    MediaId,
    NotNull,
    RequiredText,
    UtcDateTime,
    WebUrl,
)
from app.schemas.media import PublicMedia

SLUG_MAX_LENGTH = 220
DESCRIPTION_MAX_LENGTH = 100_000  # Markdown; far below the LONGTEXT limit

Title = Annotated[RequiredText, Field(max_length=200)]
ProjectSlug = Annotated[Slug, Field(max_length=SLUG_MAX_LENGTH)]
ShortDescription = Annotated[str | None, Field(max_length=500), BlankToNone]
Description = Annotated[str | None, Field(max_length=DESCRIPTION_MAX_LENGTH), BlankToNone]
StartedOn = Annotated[date | None, Field(description="When the work started (month shown).")]
EndedOn = Annotated[date | None, Field(description="When it ended; left out or null: still going.")]
Role = Annotated[str | None, Field(max_length=200, examples=["Full-stack developer"]), BlankToNone]
Problem = Annotated[str | None, Field(max_length=500), BlankToNone]
Outcome = Annotated[str | None, Field(max_length=500), BlankToNone]
ShortTitle = Annotated[
    str | None,
    Field(max_length=40, description="Its name on boxes; null: the first part of the title."),
    BlankToNone,
]
Tagline = Annotated[
    str | None,
    Field(
        max_length=60,
        description="One line under the name on boxes; null: the start of the short description.",
    ),
    BlankToNone,
]
Color = Annotated[
    str | None,
    Field(
        pattern=r"^(#[0-9a-f]{6})?$",  # empty becomes null, like the other texts
        description="The box's background, `#rrggbb` in small letters; null: picked by the site.",
    ),
    BlankToNone,
]
FolderName = Annotated[RequiredText, Field(max_length=100)]
FolderId = Annotated[int | None, Field(ge=1)]


class ProjectCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "title": "Online shop",
                    "short_description": "A small shop with Stripe payments.",
                    "description": "## What it does\n\nCatalog, cart and checkout.",
                    "live_url": "https://shop.example.com",
                    "repository_url": "https://github.com/ada/shop",
                    "status": "published",
                    "project_type": "work",
                    "is_featured": True,
                    "display_order": 1,
                    "started_on": "2025-03-01",
                    "ended_on": "2025-06-30",
                    "role": "Full-stack developer, solo",
                    "problem": "The shop sold through social media messages only.",
                    "outcome": "Orders and payments in one place; checkout in under a minute.",
                    "short_title": "Shop",
                    "tagline": "Online shop with card payments",
                    "color": "#11394a",
                }
            ]
        },
    )

    title: Title
    slug: ProjectSlug | None = Field(default=None, description="Made from the title when left out.")
    short_description: ShortDescription = None
    description: Description = Field(default=None, description="Markdown.")
    thumbnail_media_id: MediaId | None = Field(default=None, description="An image.")
    live_url: WebUrl | None = None
    repository_url: WebUrl | None = None
    status: PublicationStatus = PublicationStatus.DRAFT
    project_type: ProjectType = Field(
        default=ProjectType.WORK, description="The tab it is under on the projects page."
    )
    is_featured: bool = False
    display_order: DisplayOrder = 0
    published_at: UtcDateTime | None = Field(
        default=None, description="Set to now when publishing without one."
    )
    started_on: StartedOn = None
    ended_on: EndedOn = None
    role: Role = None
    problem: Problem = None
    outcome: Outcome = None
    short_title: ShortTitle = None
    tagline: Tagline = None
    color: Color = None


class ProjectUpdate(BaseModel):
    """Only the fields sent change; `null` clears optional fields."""

    model_config = ConfigDict(extra="forbid")

    title: Annotated[Title | None, NotNull] = None
    slug: Annotated[ProjectSlug | None, NotNull] = None
    short_description: ShortDescription = None
    description: Description = None
    thumbnail_media_id: MediaId | None = None
    live_url: WebUrl | None = None
    repository_url: WebUrl | None = None
    status: Annotated[PublicationStatus | None, NotNull] = None
    project_type: Annotated[ProjectType | None, NotNull] = None
    is_featured: Annotated[bool | None, NotNull] = None
    display_order: Annotated[DisplayOrder | None, NotNull] = None
    published_at: UtcDateTime | None = None
    started_on: StartedOn = None
    ended_on: EndedOn = None
    role: Role = None
    problem: Problem = None
    outcome: Outcome = None
    short_title: ShortTitle = None
    tagline: Tagline = None
    color: Color = None


class ProjectFolderCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: FolderName
    cover_media_id: MediaId = Field(description="An image; every folder needs a cover.")
    parent_id: FolderId = Field(
        default=None, description="The folder it goes in; left out or null: the gallery itself."
    )
    display_order: DisplayOrder = 0


class ProjectFolderUpdate(BaseModel):
    """Only the fields sent change; `parent_id: null` moves it to the gallery itself."""

    model_config = ConfigDict(extra="forbid")

    name: Annotated[FolderName | None, NotNull] = None
    cover_media_id: Annotated[MediaId | None, NotNull] = None
    parent_id: FolderId = None
    display_order: Annotated[DisplayOrder | None, NotNull] = None


class ProjectImageCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    media_id: MediaId = Field(description="An image from the media library.")
    alt_text: Annotated[str | None, Field(max_length=255), BlankToNone] = Field(
        default=None, description="Overrides the media's own alt text."
    )
    folder_id: FolderId = Field(
        default=None, description="The folder it goes in; left out or null: the gallery itself."
    )
    display_order: DisplayOrder = 0
    on_box: bool = Field(
        default=False,
        description="Show it on the project's box; the first three by display order are used.",
    )


class ProjectImageUpdate(BaseModel):
    """Only the fields sent change; `folder_id: null` moves it to the gallery itself."""

    model_config = ConfigDict(extra="forbid")

    folder_id: FolderId = None
    alt_text: Annotated[str | None, Field(max_length=255), BlankToNone] = None
    display_order: Annotated[DisplayOrder | None, NotNull] = None
    on_box: Annotated[bool | None, NotNull] = Field(
        default=None, description="Show it on the project's box."
    )


class ProjectSkillsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    skill_ids: list[Annotated[int, Field(ge=1)]] = Field(
        max_length=100, description="The complete set; replaces the current skills."
    )


class SkillSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str


class ProjectFolderRead(BaseModel):
    """A gallery folder; the tree is a flat list, linked by `parent_id`."""

    id: int
    parent_id: int | None = Field(description="The folder it is in; null: the gallery itself.")
    name: str
    cover_media_id: int
    cover: PublicMedia
    display_order: int


class ProjectImageRead(BaseModel):
    id: int
    folder_id: int | None = Field(description="The folder it is in; null: the gallery itself.")
    media_id: int
    image: PublicMedia = Field(description="`alt_text` is the override, else the media's.")
    display_order: int
    on_box: bool = Field(description="Ticked for the project's box.")


class ProjectSummary(BaseModel):
    """A published project in public lists (no long description or gallery)."""

    id: int
    title: str
    slug: str
    short_description: str | None
    thumbnail: PublicMedia | None
    live_url: str | None
    repository_url: str | None
    project_type: ProjectType
    is_featured: bool
    display_order: int
    published_at: datetime | None
    started_on: date | None
    ended_on: date | None
    short_title: str | None
    tagline: str | None
    color: str | None
    box_images: list[PublicMedia] = Field(
        description="Up to three ticked gallery images, by display order; empty when none is."
    )
    skills: list[SkillSummary]


class ProjectDetail(ProjectSummary):
    description: str | None
    role: str | None
    problem: str | None
    outcome: str | None
    folders: list[ProjectFolderRead] = Field(description="Every gallery folder, at any depth.")
    images: list[ProjectImageRead] = Field(description="Every gallery image, in any folder.")
    updated_at: datetime


class ProjectAdminRead(ProjectDetail):
    status: PublicationStatus
    thumbnail_media_id: int | None
    created_at: datetime
