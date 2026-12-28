"""Cloudflare Turnstile: is a person sending the contact form?

The visitor's browser gets a token from Cloudflare and sends it with the message; Cloudflare
says once whether the token is good. The visitor's IP isn't sent along: it's optional, and
Cloudflare already saw it when it made the token.
"""

import logging
from collections.abc import AsyncIterator
from typing import Annotated

import httpx
from fastapi import Depends
from pydantic import BaseModel, Field

from app.core.config import SettingsDep

logger = logging.getLogger(__name__)

SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
REQUEST_TIMEOUT_SECONDS = 5.0
# Cloudflare's own limit.
MAX_TOKEN_LENGTH = 2048

# Errors that say nothing about the visitor: our secret is wrong, or Cloudflare is failing.
_CANNOT_CHECK = frozenset({"missing-input-secret", "invalid-input-secret", "internal-error"})


class _Verdict(BaseModel):
    success: bool
    error_codes: list[str] = Field(default=[], alias="error-codes")


class TurnstileClient:
    def __init__(self, http: httpx.AsyncClient, secret_key: str) -> None:
        self._http = http
        self._secret_key = secret_key

    async def is_human(self, token: str | None) -> bool:
        """False for a missing, made-up, old or already used token. When the check itself
        can't run, True: losing a real message is worse than letting a bot's through (the
        spam trap and the limit per IP still apply). That is logged as an error for Sentry."""
        if not token or len(token) > MAX_TOKEN_LENGTH:
            return False
        try:
            response = await self._http.post(
                SITEVERIFY_URL, json={"secret": self._secret_key, "response": token}
            )
            verdict = _Verdict.model_validate(response.json())
        except (httpx.HTTPError, ValueError) as exc:
            logger.error("Turnstile check failed, message let through: %s", type(exc).__name__)
            return True
        if not verdict.success and _CANNOT_CHECK.intersection(verdict.error_codes):
            logger.error("Turnstile can't check, message let through: %s", verdict.error_codes)
            return True
        return verdict.success


async def get_turnstile(settings: SettingsDep) -> AsyncIterator[TurnstileClient | None]:
    """None while TURNSTILE_SECRET_KEY isn't set: messages are then not checked."""
    key = settings.turnstile_secret_key
    if key is None or not key.get_secret_value():
        yield None
        return
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS) as http:
        yield TurnstileClient(http, key.get_secret_value())


TurnstileDep = Annotated[TurnstileClient | None, Depends(get_turnstile)]
