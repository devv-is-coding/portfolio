from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Index, String, false, text
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    TABLE_OPTIONS,
    Base,
    IdMixin,
    TimestampMixin,
    UnsignedBigInt,
    code_column,
    status_column,
)
from app.models.enums import (
    PROJECT_TYPE_CODES,
    PUBLICATION_STATUS_CODES,
    ProjectType,
    PublicationStatus,
)

if TYPE_CHECKING:
    from app.models.media import Media
    from app.models.project_folder import ProjectFolder
    from app.models.project_image import ProjectImage
    from app.models.skill import Skill


class Project(IdMixin, TimestampMixin, Base):
    __tablename__ = "projects"
    __table_args__ = (
        # Public listing: published projects, newest first or in display order.
        Index(None, "status", "published_at"),
        Index(None, "status", "display_order"),
        CheckConstraint(
            f"status <> {PUBLICATION_STATUS_CODES[PublicationStatus.PUBLISHED]}"
            " OR published_at IS NOT NULL",
            name="published_at_required",
        ),
        CheckConstraint(
            "started_on IS NULL OR ended_on IS NULL OR ended_on >= started_on",
            name="ended_after_started",
        ),
        TABLE_OPTIONS,
    )

    title: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(220), unique=True)
    short_description: Mapped[str | None] = mapped_column(String(500))
    description: Mapped[str | None] = mapped_column(LONGTEXT)
    thumbnail_media_id: Mapped[int | None] = mapped_column(
        UnsignedBigInt, ForeignKey("media.id", ondelete="SET NULL")
    )
    live_url: Mapped[str | None] = mapped_column(String(2048))
    repository_url: Mapped[str | None] = mapped_column(String(2048))
    status: Mapped[PublicationStatus] = status_column(
        PUBLICATION_STATUS_CODES, default=PublicationStatus.DRAFT
    )
    project_type: Mapped[ProjectType] = code_column(
        "project_type", PROJECT_TYPE_CODES, default=ProjectType.WORK
    )
    is_featured: Mapped[bool] = mapped_column(default=False, server_default=false())
    display_order: Mapped[int] = mapped_column(default=0, server_default=text("0"))
    published_at: Mapped[datetime | None] = mapped_column(DateTime)
    # When the work happened, shown instead of the publish date; no end: still going.
    started_on: Mapped[date | None] = mapped_column(Date)
    ended_on: Mapped[date | None] = mapped_column(Date)
    # The project page's summary, a sentence or two each.
    role: Mapped[str | None] = mapped_column(String(200))
    problem: Mapped[str | None] = mapped_column(String(500))
    outcome: Mapped[str | None] = mapped_column(String(500))
    # The project's box on the site; each has a fallback there, so all are optional.
    short_title: Mapped[str | None] = mapped_column(String(40))
    tagline: Mapped[str | None] = mapped_column(String(60))
    color: Mapped[str | None] = mapped_column(String(7))  # "#rrggbb"

    thumbnail: Mapped[Media | None] = relationship(lazy="raise")
    images: Mapped[list[ProjectImage]] = relationship(
        back_populates="project",
        lazy="raise",
        # Loaded images are deleted with the project, not orphaned (project_id is NOT NULL).
        cascade="all, delete-orphan",
        passive_deletes=True,
        # Stable order for images with the same display_order.
        order_by="(ProjectImage.display_order, ProjectImage.id)",
    )
    # The ticked images alone, for lists: they don't load whole galleries.
    box_images: Mapped[list[ProjectImage]] = relationship(
        viewonly=True,
        lazy="raise",
        primaryjoin="and_(Project.id == ProjectImage.project_id, ProjectImage.on_box)",
        order_by="(ProjectImage.display_order, ProjectImage.id)",
    )
    folders: Mapped[list[ProjectFolder]] = relationship(
        back_populates="project",
        lazy="raise",
        # The database deletes them, loaded or not: the ORM doesn't know a folder's parent
        # and could delete it before the folders inside it.
        passive_deletes="all",
        order_by="(ProjectFolder.display_order, ProjectFolder.id)",
    )
    skills: Mapped[list[Skill]] = relationship(
        secondary="project_skills",
        lazy="raise",
        passive_deletes=True,
        order_by="(Skill.display_order, Skill.id)",
    )
