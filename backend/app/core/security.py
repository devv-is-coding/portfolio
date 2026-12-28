"""Password hashing (pwdlib, argon2), access and reset tokens (PyJWT), refresh token helpers."""

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from pwdlib import PasswordHash

from app.core.config import Settings

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_TYPE = "access"
RESET_TOKEN_TYPE = "password_reset"
# How long the emailed link to set a new password works.
RESET_TOKEN_LIFETIME = timedelta(minutes=30)

password_hasher = PasswordHash.recommended()

# Checked when the email is unknown, so a failed login takes the same time
# whether or not the account exists (no account discovery by timing).
_DUMMY_PASSWORD_HASH = password_hasher.hash(secrets.token_urlsafe(16))


def utc_now() -> datetime:
    """Current time as naive UTC, the format stored in MariaDB DATETIME columns."""
    return datetime.now(UTC).replace(tzinfo=None)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> tuple[bool, str | None]:
    """Return (matches, new_hash). new_hash is set when the stored hash should be upgraded."""
    return password_hasher.verify_and_update(password, password_hash)


def verify_dummy_password(password: str) -> None:
    password_hasher.verify(password, _DUMMY_PASSWORD_HASH)


def create_access_token(user_id: int, settings: Settings) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "type": ACCESS_TOKEN_TYPE,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret_key.get_secret_value(), JWT_ALGORITHM)


def decode_access_token(token: str, settings: Settings) -> int:
    """Return the user id.

    Raises jwt.InvalidTokenError when the token is invalid, expired or not an access token.
    """
    user_id, _ = _decode(token, ACCESS_TOKEN_TYPE, settings)
    return user_id


def _decode(token: str, token_type: str, settings: Settings) -> tuple[int, dict[str, Any]]:
    """The user id and all claims of a valid, unexpired token of this type."""
    payload = jwt.decode(
        token,
        settings.jwt_secret_key.get_secret_value(),
        algorithms=[JWT_ALGORITHM],
        options={"require": ["exp", "iat", "sub"]},
    )
    if payload.get("type") != token_type:
        raise jwt.InvalidTokenError("Wrong token type")
    try:
        return int(payload["sub"]), payload
    except ValueError as exc:
        raise jwt.InvalidTokenError("Invalid subject") from exc


@dataclass(frozen=True)
class ResetClaims:
    user_id: int
    password_fingerprint: str

    def is_for(self, password_hash: str) -> bool:
        """Whether the account still has the password it had when the link was sent. Setting
        a new one changes the hash, so a link works only once."""
        return hmac.compare_digest(self.password_fingerprint, _fingerprint(password_hash))


def _fingerprint(password_hash: str) -> str:
    """Tells password hashes apart without giving one away."""
    return hashlib.sha256(password_hash.encode()).hexdigest()


def create_password_reset_token(user_id: int, password_hash: str, settings: Settings) -> str:
    """The secret part of the emailed link that sets a new password."""
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "type": RESET_TOKEN_TYPE,
        "iat": now,
        "exp": now + RESET_TOKEN_LIFETIME,
        "pwd": _fingerprint(password_hash),
    }
    return jwt.encode(payload, settings.jwt_secret_key.get_secret_value(), JWT_ALGORITHM)


def decode_password_reset_token(token: str, settings: Settings) -> ResetClaims:
    """Raises jwt.InvalidTokenError when the token is invalid, expired or of another type.
    The caller still has to check `is_for` against the account."""
    user_id, payload = _decode(token, RESET_TOKEN_TYPE, settings)
    return ResetClaims(user_id, str(payload.get("pwd", "")))


def generate_refresh_token() -> str:
    """An opaque random token (64 URL-safe characters). Only its hash is stored."""
    return secrets.token_urlsafe(48)


def hash_refresh_token(token: str) -> str:
    """SHA-256 hex (64 characters), the value in refresh_tokens.token_hash."""
    return hashlib.sha256(token.encode()).hexdigest()
