from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.models import ProjectFolder
from app.repositories.base import BaseRepository


class ProjectFolderRepository(BaseRepository[ProjectFolder]):
    model = ProjectFolder

    async def get_for_project(self, project_id: int, folder_id: int) -> ProjectFolder | None:
        """The folder, only when it belongs to that project."""
        return await self.session.scalar(
            select(ProjectFolder)
            .where(ProjectFolder.id == folder_id, ProjectFolder.project_id == project_id)
            .options(joinedload(ProjectFolder.cover))
            .execution_options(populate_existing=True)
        )

    async def lock_parents(self, project_id: int) -> dict[int, int | None]:
        """Every folder of the project with its parent's id. The rows stay locked until the
        transaction ends, so two moves at once can't put two folders inside each other."""
        rows = await self.session.execute(
            select(ProjectFolder.id, ProjectFolder.parent_id)
            .where(ProjectFolder.project_id == project_id)
            .with_for_update()
        )
        return {folder_id: parent_id for folder_id, parent_id in rows}

    async def get_by_cover(self, media_id: int) -> ProjectFolder | None:
        """A folder that uses this media file as its cover, with its project."""
        return await self.session.scalar(
            select(ProjectFolder)
            .where(ProjectFolder.cover_media_id == media_id)
            .options(joinedload(ProjectFolder.project))
            .limit(1)
        )
