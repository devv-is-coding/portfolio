"""Background work for the admin account: the email with the link to set a new password."""

import asyncio
import logging
import smtplib

from app.core.config import get_settings
from app.core.email import SmtpConfig, SmtpConnector, build_password_reset_email, send_email
from app.tasks.inline import run_with_retries
from app.worker import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    name="auth.send_reset_link",
    autoretry_for=(smtplib.SMTPException, OSError),
    retry_backoff=True,  # 1s, 2s, 4s, ... with jitter
    retry_backoff_max=60,  # the link only works for half an hour
    max_retries=5,
)
def send_reset_link(recipient: str, link: str) -> None:
    """Email the link that sets a new password."""
    config = SmtpConfig.from_settings(get_settings())
    if config is None:
        logger.warning("SMTP is not configured, no password reset email sent")
        return
    send_email(config, build_password_reset_email(config, recipient, link))


def enqueue_reset_link(recipient: str, link: str) -> None:
    """Queue the email. A broken broker is logged, never shown: the answer must not depend
    on whether the account exists. The link itself is never logged."""
    try:
        send_reset_link.delay(recipient, link)
    except Exception:
        logger.exception("Could not queue the password reset email")


async def send_reset_link_in_api(
    recipient: str, link: str, config: SmtpConfig, connect: SmtpConnector | None = None
) -> None:
    """The email, sent by the API after the response (TASK_RUNNER=api). smtplib blocks, so
    it runs in a thread."""
    email = build_password_reset_email(config, recipient, link)
    await run_with_retries(
        lambda: asyncio.to_thread(send_email, config, email, connect),
        retry_on=(smtplib.SMTPException, OSError),
        description="Password reset email",
    )
