"""The free-plan usage report (app/services/usage.py) and ImageKit's usage call."""

from datetime import date

import httpx
import pytest

from app.core.imagekit import (
    AccountUsage,
    ImageKitClient,
    ImageKitConfig,
    ImageKitUnavailableError,
    create_http_client,
)
from app.services.usage import (
    DATABASE_STORAGE_LIMIT,
    GB,
    IMAGEKIT_BANDWIDTH_LIMIT,
    Meter,
    free_plan_meters,
    month_so_far,
    render,
)

CONFIG = ImageKitConfig(
    public_key="public_test",
    private_key="private_test",
    url_endpoint="https://ik.imagekit.io/portfolio",
)
QUIET = AccountUsage(
    bandwidth_bytes=98_106_022, storage_bytes=10_723_124, video_units=30, extension_units=0
)


def test_the_month_so_far_starts_on_the_first() -> None:
    assert month_so_far(date(2026, 12, 2)) == (date(2026, 12, 1), date(2026, 12, 2))
    assert month_so_far(date(2026, 12, 1)) == (date(2026, 12, 1), date(2026, 12, 1))


@pytest.mark.parametrize(("used", "near"), [(79, False), (80, True), (120, True)])
def test_a_meter_is_near_its_limit_from_80_percent(used: int, near: bool) -> None:
    assert Meter("x", used, 100).near_limit is near


def test_meters_cover_the_database_and_imagekit() -> None:
    meters = {meter.name: meter for meter in free_plan_meters(2 * 10**6, QUIET)}

    assert meters["Database storage (Layerbase)"].used == 2 * 10**6
    assert meters["Database storage (Layerbase)"].limit == DATABASE_STORAGE_LIMIT
    assert meters["Media bandwidth this month (ImageKit)"].limit == IMAGEKIT_BANDWIDTH_LIMIT
    assert meters["Video units this month (ImageKit)"].used == 30
    assert not any(meter.near_limit for meter in meters.values())


def test_the_report_flags_what_is_near_its_limit() -> None:
    busy = AccountUsage(
        bandwidth_bytes=17 * GB, storage_bytes=10**6, video_units=0, extension_units=0
    )

    report = render(free_plan_meters(4 * 10**6, busy), today=date(2026, 12, 20))

    assert "| Media bandwidth this month (ImageKit) | 17.00 GB | 20.00 GB | 85% ⚠ |" in report
    assert "| Database storage (Layerbase) | 4.0 MB | 5.00 GB | 0% |" in report
    assert report.endswith("free limit: Media bandwidth this month (ImageKit).")


def test_a_quiet_report_says_so() -> None:
    report = render(free_plan_meters(10**6, QUIET), today=date(2026, 12, 2))

    assert "| Video units this month (ImageKit) | 30 | 500 | 6% |" in report
    assert report.endswith("Everything under 80% of the free limits.")


@pytest.mark.anyio
async def test_get_usage_asks_for_the_dates_and_maps_the_fields() -> None:
    requests: list[httpx.Request] = []

    def usage(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(
            200,
            json={
                "bandwidthBytes": 98106022,
                "mediaLibraryStorageBytes": 10723124,
                "videoProcessingUnitsCount": 30,
                "extensionUnitsCount": 0,
                "originalCacheStorageBytes": 0,
            },
        )

    async with create_http_client(CONFIG, httpx.MockTransport(usage)) as http:
        result = await ImageKitClient(http).get_usage(date(2026, 12, 1), date(2026, 12, 2))

    assert result == QUIET
    assert requests[0].url.path == "/v1/accounts/usage"
    assert dict(requests[0].url.params) == {"startDate": "2026-12-01", "endDate": "2026-12-02"}


@pytest.mark.anyio
@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(400, json={"message": "startDate and endDate should be within 90 days"}),
        httpx.Response(200, json={"bandwidthBytes": -1}),
    ],
)
async def test_usage_errors_are_upstream_errors(response: httpx.Response) -> None:
    async with create_http_client(CONFIG, httpx.MockTransport(lambda _: response)) as http:
        with pytest.raises(ImageKitUnavailableError):
            await ImageKitClient(http).get_usage(date(2026, 12, 1), date(2026, 12, 2))
