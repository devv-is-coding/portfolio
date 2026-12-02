from fastapi import APIRouter, Depends
from sqlalchemy.exc import SQLAlchemyError

from app.core.database import SessionDep, ping
from app.core.errors import DATABASE_UNAVAILABLE, ServiceUnavailableError, error_responses
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


async def check_database(session: SessionDep) -> None:
    """Fail with 503 when MariaDB can't be reached."""
    try:
        await ping(session)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(DATABASE_UNAVAILABLE) from exc


@router.get(
    "/health",
    dependencies=[Depends(check_database)],
    responses=error_responses(503),
)
async def health() -> HealthResponse:
    """Liveness and database check: 200 when MariaDB answers, else 503. Never cached."""
    return HealthResponse(status="ok")


@router.get("/health/live")
async def live() -> HealthResponse:
    """Liveness only: 200 once the API runs, without touching the database. For scheduled
    uptime checks: a free serverless database must be left to sleep (Layerbase forbids
    keep-alive pings), so only real requests and deploys wake it. Never cached."""
    return HealthResponse(status="ok")
