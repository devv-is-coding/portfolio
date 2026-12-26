from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, IdMixin, TimestampMixin, UnsignedBigInt

if TYPE_CHECKING:
    from app.models.media import Media
    from app.models.project import Project


class ProjectFolder(IdMixin, TimestampMixin, Base):
    """A folder in a project's gallery. The gallery itself is the root: it has no row (and
    so no cover), and a folder without a parent sits directly in it."""

    __tablename__ = "project_folders"

    project_id: Mapped[int] = mapped_column(
        UnsignedBigInt, ForeignKey("projects.id", ondelete="CASCADE")
    )
    # Deleting a folder deletes everything inside it. InnoDB cascades at most 15 levels
    # deep: MAX_FOLDER_DEPTH (services/projects) keeps the tree below that.
    parent_id: Mapped[int | None] = mapped_column(
        UnsignedBigInt, ForeignKey("project_folders.id", ondelete="CASCADE")
    )
    name: Mapped[str] = mapped_column(String(100))
    # Every folder has a cover, so a media file in use as one can't be deleted.
    cover_media_id: Mapped[int] = mapped_column(
        UnsignedBigInt, ForeignKey("media.id", ondelete="RESTRICT")
    )
    display_order: Mapped[int] = mapped_column(default=0, server_default=text("0"))

    project: Mapped[Project] = relationship(back_populates="folders", lazy="raise")
    cover: Mapped[Media] = relationship(lazy="raise")
