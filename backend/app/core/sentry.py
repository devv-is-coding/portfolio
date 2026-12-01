import logging

import sentry_sdk
from sentry_sdk.integrations.logging import LoggingIntegration

from app.core.config import Settings


def init_sentry(settings: Settings) -> None:
    """Enable Sentry when SENTRY_DSN is set (FastAPI, SQLAlchemy and Celery integrations
    load automatically).

    Errors become issues (a database outage is logged as an error, so it alerts). Warnings
    and errors also go to Sentry Logs, such as slow queries (`DB_SLOW_QUERY_MS`) and
    skipped rate limits, next to the issue of the same request; INFO lines (the access log)
    stay in the platform's logs. No personal data: `send_default_pii` stays off. The
    release comes from the `SENTRY_RELEASE` environment variable when the host sets one.
    """
    if not settings.sentry_dsn:
        return
    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.environment,
        traces_sample_rate=settings.sentry_traces_sample_rate,
        send_default_pii=False,
        enable_logs=True,
        integrations=[LoggingIntegration(sentry_logs_level=logging.WARNING)],
    )
