"""Free-plan usage: how much of each metered limit the site has used.

Only limits an API can read are here (Layerbase database size, ImageKit). FastAPI Cloud,
Vercel and Sentry show their usage on their own dashboards (docs/operations.md).
"""

from dataclasses import dataclass
from datetime import date

from app.core.imagekit import AccountUsage

# The decimal gigabyte, the smaller reading of "GB": warnings come early rather than late.
GB = 10**9
WARN_AT = 0.8

# Free plans, checked 2026-12-02 (layerbase.com, imagekit.io/plans).
DATABASE_STORAGE_LIMIT = 5 * GB
IMAGEKIT_BANDWIDTH_LIMIT = 20 * GB  # per month
IMAGEKIT_STORAGE_LIMIT = 3 * GB
IMAGEKIT_VIDEO_UNITS_LIMIT = 500  # per month
IMAGEKIT_EXTENSION_UNITS_LIMIT = 650  # per month


@dataclass(frozen=True)
class Meter:
    name: str
    used: int
    limit: int
    is_bytes: bool = True

    @property
    def share(self) -> float:
        return self.used / self.limit

    @property
    def near_limit(self) -> bool:
        return self.share >= WARN_AT


def month_so_far(today: date) -> tuple[date, date]:
    """From the 1st of `today`'s month to `today`: the window ImageKit's monthly limits use."""
    return today.replace(day=1), today


def free_plan_meters(database_bytes: int, imagekit: AccountUsage) -> list[Meter]:
    return [
        Meter("Database storage (Layerbase)", database_bytes, DATABASE_STORAGE_LIMIT),
        Meter("Media storage (ImageKit)", imagekit.storage_bytes, IMAGEKIT_STORAGE_LIMIT),
        Meter(
            "Media bandwidth this month (ImageKit)",
            imagekit.bandwidth_bytes,
            IMAGEKIT_BANDWIDTH_LIMIT,
        ),
        Meter(
            "Video units this month (ImageKit)",
            imagekit.video_units,
            IMAGEKIT_VIDEO_UNITS_LIMIT,
            is_bytes=False,
        ),
        Meter(
            "Extension units this month (ImageKit)",
            imagekit.extension_units,
            IMAGEKIT_EXTENSION_UNITS_LIMIT,
            is_bytes=False,
        ),
    ]


def _amount(value: int, *, is_bytes: bool) -> str:
    if not is_bytes:
        return str(value)
    if value >= GB:
        return f"{value / GB:.2f} GB"
    return f"{value / 10**6:.1f} MB"


def render(meters: list[Meter], *, today: date) -> str:
    """A Markdown table, for the terminal and the CI run's summary page."""
    lines = [
        f"### Free-plan usage, {today.isoformat()}",
        "",
        "| | Used | Limit | Share |",
        "|---|---|---|---|",
    ]
    for meter in meters:
        flag = " ⚠" if meter.near_limit else ""
        lines.append(
            f"| {meter.name} | {_amount(meter.used, is_bytes=meter.is_bytes)}"
            f" | {_amount(meter.limit, is_bytes=meter.is_bytes)}"
            f" | {meter.share:.0%}{flag} |"
        )
    near = [meter.name for meter in meters if meter.near_limit]
    lines.append("")
    if near:
        lines.append(f"At or over {WARN_AT:.0%} of the free limit: {', '.join(near)}.")
    else:
        lines.append(f"Everything under {WARN_AT:.0%} of the free limits.")
    return "\n".join(lines)
