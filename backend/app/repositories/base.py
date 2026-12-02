from collections.abc import Mapping, Sequence
from typing import Any

from sqlalchemy import (
    ColumnElement,
    CursorResult,
    Delete,
    Select,
    Update,
    func,
    inspect,
    or_,
    select,
)
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import QueryableAttribute

from app.core.pagination import PageParams, Sort
from app.models.base import Base

type SortColumns = Mapping[str, QueryableAttribute[Any]]


class BaseRepository[ModelT: Base]:
    """The operations every repository needs. Subclasses set `model` and add only
    the queries their service actually uses."""

    model: type[ModelT]

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, id_: int) -> ModelT | None:
        return await self.session.get(self.model, id_)

    def add(self, instance: ModelT) -> None:
        self.session.add(instance)

    async def delete(self, instance: ModelT) -> None:
        await self.session.delete(instance)

    async def get_many(self, ids: Sequence[int]) -> list[ModelT]:
        """The rows with these ids (missing ones are simply absent)."""
        if not ids:
            return []
        [primary_key] = inspect(self.model).primary_key
        rows = await self.session.scalars(select(self.model).where(primary_key.in_(ids)))
        return list(rows.all())

    async def refresh(self, instance: ModelT) -> None:
        """Reload the columns, e.g. the timestamps MariaDB set on insert or update."""
        await self.session.refresh(instance)

    async def flush(self) -> None:
        """Send pending changes, so generated ids and constraint errors appear now."""
        await self.session.flush()

    async def execute_bulk(self, statement: Delete | Update) -> int:
        """Run a bulk DELETE or UPDATE; returns how many rows it touched."""
        result = await self.session.execute(statement)
        if not isinstance(result, CursorResult):  # DELETE and UPDATE always return one
            raise TypeError(f"unexpected result type {type(result).__name__}")
        return result.rowcount

    async def paginate(
        self, statement: Select[ModelT], params: PageParams
    ) -> tuple[list[ModelT], int]:
        """One page of `statement` plus the total row count across all pages.

        A page that comes back less than full is the last one, so its total is known
        without a COUNT query; most portfolio lists fit on one page.
        """
        result = await self.session.scalars(statement.limit(params.size).offset(params.offset))
        rows = list(result.all())
        if len(rows) < params.size and (rows or params.page == 1):
            return rows, params.offset + len(rows)
        count = select(func.count()).select_from(statement.order_by(None).subquery())
        return rows, await self.session.scalar(count) or 0


def apply_sort[*RowTs](
    statement: Select[*RowTs],
    sort: Sort,
    columns: SortColumns,
    tiebreaker: QueryableAttribute[Any],
) -> Select[*RowTs]:
    """ORDER BY the requested fields, then `tiebreaker` (the id), so rows with equal
    sort values keep a stable order and pages never repeat or skip a row. The id
    follows the first field's direction: with `-created_at`, rows created in the same
    second still come newest first.

    `sort` comes from `parse_sort`, which only allows names that are in `columns`.
    """
    clauses = [
        columns[field.name].desc() if field.descending else columns[field.name].asc()
        for field in sort
    ]
    newest_first = bool(sort) and sort[0].descending
    return statement.order_by(*clauses, tiebreaker.desc() if newest_first else tiebreaker.asc())


def search_filter(
    columns: Sequence[QueryableAttribute[str] | QueryableAttribute[str | None]], term: str
) -> ColumnElement[bool]:
    """Rows where any of `columns` contains `term`. `%` and `_` in the term are
    escaped, so they match literally; the collation makes it case-insensitive."""
    return or_(*(column.contains(term, autoescape=True) for column in columns))
