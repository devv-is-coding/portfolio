import json
from collections.abc import Callable

import httpx
import pytest

from app.core.turnstile import MAX_TOKEN_LENGTH, SITEVERIFY_URL, TurnstileClient

pytestmark = pytest.mark.anyio

type Answer = Callable[[httpx.Request], httpx.Response]


async def _is_human(answer: Answer, token: str | None = "token") -> bool:
    async with httpx.AsyncClient(transport=httpx.MockTransport(answer)) as http:
        return await TurnstileClient(http, "the-secret").is_human(token)


def _verdict(success: bool, *codes: str, status: int = 200) -> Answer:
    return lambda _: httpx.Response(status, json={"success": success, "error-codes": list(codes)})


async def test_the_token_is_checked_with_the_secret_and_nothing_else() -> None:
    requests: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(200, json={"success": True, "hostname": "example.com"})

    assert await _is_human(answer) is True
    [request] = requests
    assert (request.method, str(request.url)) == ("POST", SITEVERIFY_URL)
    assert json.loads(request.content) == {"secret": "the-secret", "response": "token"}


@pytest.mark.parametrize("token", [None, "", "x" * (MAX_TOKEN_LENGTH + 1)])
async def test_a_missing_or_impossible_token_fails_without_asking_cloudflare(
    token: str | None,
) -> None:
    def answer(_: httpx.Request) -> httpx.Response:
        raise AssertionError("Cloudflare was asked")

    assert await _is_human(answer, token) is False


@pytest.mark.parametrize(
    "code", ["invalid-input-response", "timeout-or-duplicate", "bad-request", "something-new"]
)
async def test_a_refused_token_fails(code: str) -> None:
    assert await _is_human(_verdict(False, code)) is False
    assert await _is_human(_verdict(False)) is False


@pytest.mark.parametrize(
    "answer",
    [
        _verdict(False, "invalid-input-secret"),
        _verdict(False, "internal-error", status=500),
        lambda _: httpx.Response(502, text="Bad gateway"),
        lambda _: httpx.Response(200, json=["unexpected"]),
    ],
)
async def test_a_check_that_cannot_run_lets_the_message_through_and_is_reported(
    answer: Answer, caplog: pytest.LogCaptureFixture
) -> None:
    assert await _is_human(answer) is True
    [record] = caplog.records
    assert record.levelname == "ERROR"
    assert "the-secret" not in caplog.text


async def test_an_unreachable_cloudflare_lets_the_message_through(
    caplog: pytest.LogCaptureFixture,
) -> None:
    def answer(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("too slow", request=request)

    assert await _is_human(answer) is True
    assert [record.levelname for record in caplog.records] == ["ERROR"]
