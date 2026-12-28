"""Login, refresh token rotation, logout, passwords and admin accounts.

Each function commits its own work, so a failure that must still be recorded
(revoking every token after a reused refresh token, a failed login's audit entry)
is committed before raising. Every security event is written to the audit log;
passwords and tokens never are.
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Never

import jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.errors import (
    AppError,
    ConflictError,
    NotFoundError,
    ServiceUnavailableError,
    UnauthorizedError,
    ValidationFailedError,
)
from app.core.security import (
    create_access_token,
    create_password_reset_token,
    decode_password_reset_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    utc_now,
    verify_dummy_password,
    verify_password,
)
from app.models import RefreshToken, User
from app.repositories.audit_logs import AuditLogRepository
from app.repositories.refresh_tokens import RefreshTokenRepository
from app.repositories.users import UserRepository
from app.schemas.errors import ErrorDetail
from app.services import audit
from app.services.audit import AuditContext

# How long expired refresh tokens stay in the table before the daily cleanup deletes them.
REFRESH_TOKEN_RETENTION = timedelta(days=7)
# How long a rotated refresh token still works. Requests that left together with the same
# token (an admin page's parallel requests, a second tab, several Next.js server instances)
# would otherwise look like a stolen token and log the admin out everywhere (D9).
REFRESH_REUSE_GRACE = timedelta(seconds=10)
# At most one password reset email per account in this time, so nobody can fill the admin's
# inbox. Read from the audit log: it holds without Redis too.
RESET_EMAIL_INTERVAL = timedelta(minutes=5)

# Sends the reset link: called with the account's email and the token for the link.
type ResetLinkSender = Callable[[str, str], None]


class InvalidCredentialsError(UnauthorizedError):
    """Unknown email, wrong password or inactive account (deliberately not told apart)."""

    default_message = "Incorrect email or password"


class InvalidRefreshTokenError(UnauthorizedError):
    """Unknown, expired, revoked or reused refresh token, or the user is inactive."""

    default_message = "Invalid refresh token"


class WrongPasswordError(ValidationFailedError):
    """The current password typed to change it is wrong. Not a 401: the session is fine."""

    default_message = "Your current password is wrong"


class InvalidResetLinkError(AppError):
    """Expired, already used or made-up, or the account is inactive (not told apart)."""

    status_code = 400
    code = "reset_link_invalid"
    default_message = "This link doesn't work anymore. Please ask for a new one."


class UserExistsError(ConflictError):
    default_message = "A user with this email already exists"


class UserNotFoundError(NotFoundError):
    default_message = "No user with this email"


@dataclass(frozen=True)
class TokenPair:
    access_token: str
    refresh_token: str
    expires_in: int


async def login(
    session: AsyncSession,
    email: str,
    password: str,
    settings: Settings,
    *,
    ip_address: str | None,
) -> TokenPair:
    user = await UserRepository(session).get_by_email(email)
    if user is None:
        verify_dummy_password(password)
        await _login_failed(session, None, email, "unknown_email", ip_address)
    matches, new_hash = verify_password(password, user.password_hash)
    if not matches:
        await _login_failed(session, user.id, email, "wrong_password", ip_address)
    if not user.is_active:
        await _login_failed(session, user.id, email, "inactive", ip_address)
    if new_hash is not None:
        user.password_hash = new_hash
    user.last_login_at = utc_now()
    tokens, _ = await _issue_tokens(session, user.id, settings)
    audit.record(session, AuditContext(user.id, ip_address), "auth.login")
    await session.commit()
    return tokens


async def _login_failed(
    session: AsyncSession, user_id: int | None, email: str, reason: str, ip_address: str | None
) -> Never:
    audit.record(
        session,
        AuditContext(user_id, ip_address),
        "auth.login_failed",
        details={"email": email, "reason": reason},
    )
    await session.commit()
    raise InvalidCredentialsError


async def refresh(
    session: AsyncSession, refresh_token: str, settings: Settings, *, ip_address: str | None
) -> TokenPair:
    """Rotate a refresh token: revoke it and issue a new pair.

    A refresh token that was already rotated or revoked means someone else has a
    copy, so every live token of that user is revoked and they must log in again.
    The one exception: a token rotated within `REFRESH_REUSE_GRACE` whose replacement
    is still live gets another new pair, since a parallel request got there first.
    """
    now = utc_now()
    tokens_repo = RefreshTokenRepository(session)
    token = await tokens_repo.get_by_hash_for_update(hash_refresh_token(refresh_token))
    if token is None:
        raise InvalidRefreshTokenError
    if token.revoked_at is not None and not await _rotated_moments_ago(tokens_repo, token, now):
        await tokens_repo.revoke_all_for_user(token.user_id, now)
        audit.record(
            session,
            AuditContext(token.user_id, ip_address),
            "auth.refresh_reuse_detected",
            entity_type="refresh_token",
            entity_id=token.id,
        )
        await session.commit()
        raise InvalidRefreshTokenError
    user = await UserRepository(session).get(token.user_id)
    if token.expires_at <= now or user is None or not user.is_active:
        raise InvalidRefreshTokenError

    tokens, replacement = await _issue_tokens(session, user.id, settings)
    if token.revoked_at is None:
        token.revoked_at = now
        token.replaced_by_id = replacement.id
    await session.commit()
    return tokens


async def _rotated_moments_ago(
    tokens_repo: RefreshTokenRepository, token: RefreshToken, now: datetime
) -> bool:
    """Whether the token was rotated within the grace period and its replacement is live.

    A logged-out token has no replacement, and a reuse alarm revokes the replacement,
    so neither gets the grace period.
    """
    if token.revoked_at is None or token.replaced_by_id is None:
        return False
    if now - token.revoked_at > REFRESH_REUSE_GRACE:
        return False
    replacement = await tokens_repo.get(token.replaced_by_id)
    return replacement is not None and replacement.revoked_at is None


async def logout(session: AsyncSession, refresh_token: str, *, ip_address: str | None) -> None:
    """Revoke one refresh token. Unknown or already revoked tokens are ignored."""
    token = await RefreshTokenRepository(session).get_by_hash_for_update(
        hash_refresh_token(refresh_token)
    )
    if token is not None and token.revoked_at is None:
        token.revoked_at = utc_now()
        audit.record(session, AuditContext(token.user_id, ip_address), "auth.logout")
    await session.commit()


async def change_password(
    session: AsyncSession,
    user: User,
    current_password: str,
    new_password: str,
    settings: Settings,
    *,
    ip_address: str | None,
) -> TokenPair:
    """Set a new password and end every session; the caller goes on with the new pair."""
    context = AuditContext(user.id, ip_address)
    matches, _ = verify_password(current_password, user.password_hash)
    if not matches:
        audit.record(session, context, "auth.password_change_failed")
        await session.commit()
        raise WrongPasswordError(details=[_field_error("current_password", "Wrong password")])
    if new_password == current_password:
        raise ValidationFailedError(
            details=[_field_error("new_password", "Choose a password you don't use yet")]
        )
    await _set_password(session, user, new_password)
    tokens, _ = await _issue_tokens(session, user.id, settings)
    audit.record(session, context, "auth.password_changed")
    await session.commit()
    return tokens


def _field_error(field: str, message: str) -> ErrorDetail:
    return ErrorDetail(field=f"body.{field}", message=message, type="value_error")


async def _set_password(session: AsyncSession, user: User, password: str) -> None:
    """Store the new password and end every session. The refresh tokens are deleted, not
    revoked: a revoked one that comes back (another device of the same admin) counts as
    stolen and would end the new session too."""
    user.password_hash = hash_password(password)
    await RefreshTokenRepository(session).delete_all_for_user(user.id)


async def request_password_reset(
    session: AsyncSession,
    email: str,
    send_link: ResetLinkSender | None,
    settings: Settings,
    *,
    ip_address: str | None,
) -> None:
    """Email a link to set a new password. For an unknown or inactive account, or a second
    request within RESET_EMAIL_INTERVAL, nothing is sent and the caller can't tell."""
    if send_link is None:
        raise ServiceUnavailableError("Password reset by email isn't set up")
    user = await UserRepository(session).get_by_email_for_update(email)
    if user is None or not user.is_active:
        audit.record(
            session,
            AuditContext(user.id if user else None, ip_address),
            "auth.password_reset_refused",
            details={"email": email, "reason": "inactive" if user else "unknown_email"},
        )
        await session.commit()
        return
    action = "auth.password_reset_requested"
    since = utc_now() - RESET_EMAIL_INTERVAL
    if await AuditLogRepository(session).happened_since(action, user.id, since):
        await session.rollback()
        return
    audit.record(session, AuditContext(user.id, ip_address), action)
    await session.commit()
    send_link(user.email, create_password_reset_token(user.id, user.password_hash, settings))


async def reset_password(
    session: AsyncSession,
    token: str,
    new_password: str,
    settings: Settings,
    *,
    ip_address: str | None,
) -> None:
    """Set a new password with the token from the emailed link and end every session."""
    try:
        claims = decode_password_reset_token(token, settings)
    except jwt.InvalidTokenError as exc:
        raise InvalidResetLinkError from exc
    user = await UserRepository(session).get_for_update(claims.user_id)
    if user is None or not user.is_active or not claims.is_for(user.password_hash):
        raise InvalidResetLinkError
    await _set_password(session, user, new_password)
    audit.record(session, AuditContext(user.id, ip_address), "auth.password_reset")
    await session.commit()


async def cleanup_refresh_tokens(session: AsyncSession) -> int:
    """Delete refresh tokens that expired more than REFRESH_TOKEN_RETENTION ago.

    Revoked tokens are kept until then: presenting a revoked token is how a stolen
    one is detected (see `refresh`), so deleting it earlier would hide the theft.
    An expired token can't be used either way. Returns the number deleted.
    """
    deleted = await RefreshTokenRepository(session).delete_expired_before(
        utc_now() - REFRESH_TOKEN_RETENTION
    )
    await session.commit()
    return deleted


async def create_admin(
    session: AsyncSession, email: str, password: str, *, reset_password: bool = False
) -> User:
    """Create an admin, or with reset_password change an existing admin's password.

    A reset also ends every session of that admin. Run from the CLI, so the
    audit entry has no acting user or IP.
    """
    email = email.strip().lower()
    users = UserRepository(session)
    user = await users.get_by_email(email)
    if reset_password:
        if user is None:
            raise UserNotFoundError
        await _set_password(session, user, password)
        action = "auth.password_reset"
    elif user is not None:
        raise UserExistsError
    else:
        user = User(email=email, password_hash=hash_password(password))
        users.add(user)
        await users.flush()
        action = "auth.admin_created"
    audit.record(session, AuditContext(None, None), action, entity_type="user", entity_id=user.id)
    await session.commit()
    return user


async def _issue_tokens(
    session: AsyncSession, user_id: int, settings: Settings
) -> tuple[TokenPair, RefreshToken]:
    refresh_token = generate_refresh_token()
    row = RefreshToken(
        user_id=user_id,
        token_hash=hash_refresh_token(refresh_token),
        expires_at=utc_now() + timedelta(days=settings.refresh_token_expire_days),
    )
    tokens_repo = RefreshTokenRepository(session)
    tokens_repo.add(row)
    await tokens_repo.flush()
    tokens = TokenPair(
        access_token=create_access_token(user_id, settings),
        refresh_token=refresh_token,
        expires_in=settings.access_token_expire_minutes * 60,
    )
    return tokens, row
