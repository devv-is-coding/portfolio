"""Print how much of the free plans the site uses; exit 1 at 80% of any limit.

    uv run python -m app.commands.usage

Needs the DB_* and IMAGEKIT_* settings. Opens one short database connection (wakes a
sleeping serverless database once) and makes one ImageKit request. Run weekly by
.github/workflows/usage.yml.
"""

import asyncio
from datetime import UTC, datetime

from app.core.config import get_settings
from app.core.database import SessionLocal, database_size_bytes, engine
from app.core.imagekit import (
    ImageKitClient,
    ImageKitConfig,
    ImageKitNotConfiguredError,
    create_http_client,
)
from app.services.usage import free_plan_meters, month_so_far, render


async def _run() -> bool:
    """Print the report; True when a limit is near."""
    try:
        config = ImageKitConfig.from_settings(get_settings())
    except ImageKitNotConfiguredError:
        raise SystemExit(
            "Set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT."
        ) from None
    today = datetime.now(UTC).date()
    try:
        async with SessionLocal() as session:
            database_bytes = await database_size_bytes(session)
    finally:
        await engine.dispose()
    async with create_http_client(config) as http:
        imagekit = await ImageKitClient(http).get_usage(*month_so_far(today))

    meters = free_plan_meters(database_bytes, imagekit)
    print(render(meters, today=today))
    return any(meter.near_limit for meter in meters)


def main() -> None:
    if asyncio.run(_run()):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
