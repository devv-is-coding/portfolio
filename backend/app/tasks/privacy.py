"""Scheduled purge of personal data past its retention period (app/services/retention.py)."""

import asyncio
import logging
from dataclasses import asdict

from app.core.database import SessionLocal, engine
from app.services.retention import PurgeResult
from app.services.retention import purge_expired as purge
from app.worker import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(name="privacy.purge_expired")
def purge_expired() -> dict[str, int]:
    """Daily (Celery beat): old contact messages, contact IPs, audit entries and
    expired refresh tokens."""
    result = asyncio.run(_purge())
    logger.info("Purged expired data: %s", asdict(result))
    return asdict(result)


async def _purge() -> PurgeResult:
    try:
        async with SessionLocal() as session:
            return await purge(session)
    finally:
        # Each task run has its own event loop; pooled connections belong to the old one.
        await engine.dispose()
