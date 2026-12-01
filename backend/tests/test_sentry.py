"""Sentry starts only with a DSN, and then with the privacy and log settings we chose."""

import logging

import pytest
import sentry_sdk
from sentry_sdk.integrations.logging import LoggingIntegration

from app.core import sentry
from tests.fakes import IsolatedSettings

DSN = "https://public@o1.ingest.us.sentry.io/1"


@pytest.fixture
def init_calls(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, object]]:
    calls: list[dict[str, object]] = []
    monkeypatch.setattr(sentry_sdk, "init", lambda **options: calls.append(options))
    return calls


def test_sentry_stays_off_without_a_dsn(init_calls: list[dict[str, object]]) -> None:
    sentry.init_sentry(IsolatedSettings())

    assert init_calls == []


def test_sentry_starts_with_a_dsn(init_calls: list[dict[str, object]]) -> None:
    sentry.init_sentry(
        IsolatedSettings(sentry_dsn=DSN, sentry_traces_sample_rate=0.25, environment="staging")
    )

    [options] = init_calls
    assert options["dsn"] == DSN
    assert options["environment"] == "staging"
    assert options["traces_sample_rate"] == 0.25
    assert options["send_default_pii"] is False  # no IP addresses or cookies
    assert options["enable_logs"] is True


def test_only_warnings_and_errors_go_to_sentry_logs(init_calls: list[dict[str, object]]) -> None:
    sentry.init_sentry(IsolatedSettings(sentry_dsn=DSN))

    [options] = init_calls
    integrations = options["integrations"]
    assert isinstance(integrations, list)
    [logging_integration] = integrations
    assert isinstance(logging_integration, LoggingIntegration)
    assert logging_integration._sentry_logs_handler is not None
    assert logging_integration._sentry_logs_handler.level == logging.WARNING
