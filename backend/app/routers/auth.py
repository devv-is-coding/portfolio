from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Response, status

from app.core.config import SettingsDep
from app.core.database import SessionDep
from app.core.email import SmtpConfig
from app.core.errors import RateLimitedError, error_responses
from app.core.redis import RedisDep
from app.dependencies import ClientIpDep, CurrentUserDep
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    ResetPasswordRequest,
    TokenResponse,
)
from app.schemas.user import UserRead
from app.services import auth as auth_service
from app.services.rate_limit import RateLimiter, login_rate_limiter, reset_email_rate_limiter
from app.tasks.auth import enqueue_reset_link, send_reset_link_in_api

router = APIRouter(prefix="/auth", tags=["auth"], responses=error_responses(422, 503))


# The admin page that sets a new password. The token goes after the #, which browsers never
# send to a server: it can't end up in a log or a Referer header.
RESET_PAGE = "/login/reset#"


def get_reset_link_sender(
    settings: SettingsDep, background: BackgroundTasks
) -> auth_service.ResetLinkSender | None:
    """Emails the link after the response: queued for the Celery worker, or sent by the API
    itself with TASK_RUNNER=api. None without SMTP or ADMIN_URL. Overridden in tests."""
    config = SmtpConfig.from_settings(settings)
    if config is None or not settings.admin_url:
        return None
    page = settings.admin_url + RESET_PAGE

    def send(recipient: str, token: str) -> None:
        if settings.task_runner == "celery":
            enqueue_reset_link(recipient, page + token)
        else:
            background.add_task(send_reset_link_in_api, recipient, page + token, config)

    return send


ResetLinkSenderDep = Annotated[auth_service.ResetLinkSender | None, Depends(get_reset_link_sender)]


async def _refuse_when_blocked(limiter: RateLimiter, key: str, message: str) -> None:
    retry_after = await limiter.retry_after(key)
    if retry_after is not None:
        raise RateLimitedError(message, retry_after=retry_after)


def _token_response(tokens: auth_service.TokenPair) -> TokenResponse:
    return TokenResponse(
        access_token=tokens.access_token,
        refresh_token=tokens.refresh_token,
        expires_in=tokens.expires_in,
    )


@router.post("/login", responses=error_responses(401, 429))
async def login(
    body: LoginRequest,
    client_ip: ClientIpDep,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
) -> TokenResponse:
    """Exchange email and password for an access token and a refresh token.

    After too many failed logins from one IP, answers 429 with `Retry-After`.
    """
    limiter = login_rate_limiter(redis, settings)
    limiter_key = client_ip or "unknown"
    await _refuse_when_blocked(limiter, limiter_key, "Too many failed logins, try again later")
    try:
        tokens = await auth_service.login(
            session, body.email, body.password, settings, ip_address=client_ip
        )
    except auth_service.InvalidCredentialsError:
        await limiter.hit(limiter_key)
        raise
    await limiter.reset(limiter_key)
    return _token_response(tokens)


@router.post("/refresh", responses=error_responses(401))
async def refresh(
    body: RefreshRequest, client_ip: ClientIpDep, session: SessionDep, settings: SettingsDep
) -> TokenResponse:
    """Rotate a refresh token: the old one stops working, a new pair is returned.

    Reusing an old refresh token revokes every session of that admin.
    """
    tokens = await auth_service.refresh(session, body.refresh_token, settings, ip_address=client_ip)
    return _token_response(tokens)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(body: RefreshRequest, client_ip: ClientIpDep, session: SessionDep) -> Response:
    """Revoke the refresh token. Always 204, also for unknown or already revoked tokens."""
    await auth_service.logout(session, body.refresh_token, ip_address=client_ip)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/change-password", responses=error_responses(401, 429))
async def change_password(
    body: ChangePasswordRequest,
    user: CurrentUserDep,
    client_ip: ClientIpDep,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
) -> TokenResponse:
    """Set a new password. Every session ends; the answer is a new token pair for this one.

    A wrong current password is a 422 and counts as a failed login from this IP.
    """
    limiter = login_rate_limiter(redis, settings)
    limiter_key = client_ip or "unknown"
    await _refuse_when_blocked(limiter, limiter_key, "Too many wrong passwords, try again later")
    try:
        tokens = await auth_service.change_password(
            session,
            user,
            body.current_password,
            body.new_password,
            settings,
            ip_address=client_ip,
        )
    except auth_service.WrongPasswordError:
        await limiter.hit(limiter_key)
        raise
    await limiter.reset(limiter_key)
    return _token_response(tokens)


@router.post(
    "/forgot-password", status_code=status.HTTP_202_ACCEPTED, responses=error_responses(429)
)
async def forgot_password(
    body: ForgotPasswordRequest,
    client_ip: ClientIpDep,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
    send_link: ResetLinkSenderDep,
) -> Response:
    """Email a link to set a new password: it works once, for 30 minutes.

    Always 202, whether or not the account exists; one email per account every 5 minutes.
    503 when the API can't send email (SMTP or `ADMIN_URL` missing).
    """
    limiter = reset_email_rate_limiter(redis, settings)
    limiter_key = client_ip or "unknown"
    await _refuse_when_blocked(limiter, limiter_key, "Too many requests, try again later")
    await limiter.hit(limiter_key)
    await auth_service.request_password_reset(
        session, body.email, send_link, settings, ip_address=client_ip
    )
    return Response(status_code=status.HTTP_202_ACCEPTED)


@router.post(
    "/reset-password", status_code=status.HTTP_204_NO_CONTENT, responses=error_responses(400)
)
async def reset_password(
    body: ResetPasswordRequest,
    client_ip: ClientIpDep,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
) -> Response:
    """Set a new password with the token from the emailed link and end every session.

    400 `reset_link_invalid` when the link expired or was used. Lifts the failed-login limit
    of this IP: the admin proved who they are.
    """
    await auth_service.reset_password(
        session, body.token, body.new_password, settings, ip_address=client_ip
    )
    await login_rate_limiter(redis, settings).reset(client_ip or "unknown")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", responses=error_responses(401))
async def me(user: CurrentUserDep) -> UserRead:
    """The admin the access token belongs to."""
    return UserRead.model_validate(user)
