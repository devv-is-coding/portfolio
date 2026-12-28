from functools import lru_cache
from typing import Annotated, Literal, Self
from urllib.parse import urlsplit

from fastapi import Depends
from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

# Local development only. Production refuses to start with it (see Settings).
DEV_JWT_SECRET_KEY = "dev-only-insecure-jwt-secret-key-change-me"
MIN_JWT_SECRET_KEY_LENGTH = 32
MIN_FRONTEND_API_KEY_LENGTH = 32


def _is_origin(url: str) -> bool:
    """scheme://host[:port] and nothing after it."""
    parts = urlsplit(url)
    has_path = bool(parts.path or parts.query or parts.fragment)
    return parts.scheme in ("http", "https") and bool(parts.netloc) and not has_path


class Settings(BaseSettings):
    """App settings, read from environment variables (and backend/.env in development).

    Defaults match the local services from compose.yaml as seen from the host
    (MariaDB on 3307, Redis on 6380). Inside Docker, compose.yaml overrides the hosts
    and ports. Production must set every DB_* variable and REDIS_URL.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Portfolio API"
    environment: str = "development"
    # Exact origins (scheme://host[:port], no path); https:// only in production.
    cors_origins: list[str] = ["http://localhost:3000"]
    # Largest accepted request body. Files go to ImageKit directly, never through the API;
    # the biggest JSON body is a blog post (up to 200,000 characters of Markdown).
    max_request_body_bytes: int = 1_048_576

    # Where the admin is opened (scheme://host[:port], no path): the start of the link in a
    # password reset email, never taken from the request, which anyone can fake. Optional:
    # without it (or without SMTP) there is no "forgot password".
    admin_url: str | None = None

    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    # "json" (one JSON object per line) for production log collectors.
    log_format: Literal["text", "json"] = "text"

    db_host: str = "localhost"
    db_port: int = 3307
    db_name: str = "portfolio"
    db_user: str = "portfolio"
    db_password: SecretStr = SecretStr("portfolio")
    # Connections per API process: up to pool_size kept open, max_overflow more under load.
    # Keep WEB_CONCURRENCY x (DB_POOL_SIZE + DB_MAX_OVERFLOW) below MariaDB's
    # max_connections (151 by default), with room for the worker and migrations.
    db_pool_size: int = Field(default=5, ge=1)
    db_max_overflow: int = Field(default=10, ge=0)
    # Encrypt the database connection and check the server's certificate and hostname
    # against the system's trusted authorities. Needed whenever the database is reached
    # over the internet (Layerbase accepts unencrypted connections too); a database on the
    # same private network (the Docker stacks) has no certificate and doesn't need it.
    db_ssl: bool = False
    # Seconds to wait for a new connection. A free serverless database (Layerbase) takes a
    # few seconds to wake from its nap.
    db_connect_timeout: int = Field(default=10, ge=1)
    # Statements that run this long (milliseconds) or longer are logged as warnings with
    # their SQL (never the values); 0 turns it off. Public reads take 4-12 ms (B13.5).
    db_slow_query_ms: int = Field(default=200, ge=0)

    # Cache and Celery broker/result backend.
    redis_url: str = "redis://localhost:6380/0"
    # Celery worker processes. One is enough for a portfolio's few, short tasks; each more
    # costs ~50 MB (Celery's own default, one per CPU core, used ~1 GB on 16 cores).
    celery_worker_concurrency: int = Field(default=1, ge=1)
    # Who runs background work (ImageKit deletions, contact emails): "celery" queues it for
    # the worker; "api" runs it in the API process right after the response, for hosts
    # without a worker (FastAPI Cloud). Scheduled jobs (the daily refresh token cleanup)
    # need Celery beat, so they don't run with "api".
    task_runner: Literal["celery", "api"] = "celery"

    # Sentry is enabled only when a DSN is set.
    sentry_dsn: str | None = None
    sentry_traces_sample_rate: float = 0.1

    # Shared with the Next.js server, which sends it in X-Frontend-Key. In production the API
    # answers only requests that carry it (and /health), so nobody else can call it; in
    # development it isn't checked. Required in production.
    frontend_api_key: SecretStr | None = None

    # Signs access tokens (HS256). Production must set its own random value.
    jwt_secret_key: SecretStr = SecretStr(DEV_JWT_SECRET_KEY)
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    # Failed logins allowed per client IP within the window, then 429 until it ends.
    login_max_attempts: int = 5
    login_window_seconds: int = 900
    # Contact form messages allowed per client IP within the window.
    contact_max_messages: int = 5
    contact_window_seconds: int = 3600
    # Cloudflare Turnstile checks that a person sends the contact form. Optional: without the
    # secret key messages aren't checked. Set it only once the site sends the token (the
    # frontend's NEXT_PUBLIC_TURNSTILE_SITE_KEY), or every message is refused.
    turnstile_secret_key: SecretStr | None = None

    # Email about new contact messages and password reset links (SMTP, e.g. Gmail with an app
    # password). Optional: without SMTP_HOST, SMTP_FROM and CONTACT_NOTIFY_EMAIL nothing is sent.
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None
    # True: STARTTLS on the port (587). False: implicit TLS (465).
    smtp_starttls: bool = True
    smtp_from: str | None = None
    contact_notify_email: str | None = None

    # ImageKit (media files). Optional locally: media endpoints answer 503 without them.
    # Production refuses to start unless all three are set.
    imagekit_public_key: str | None = None
    imagekit_private_key: SecretStr | None = None
    imagekit_url_endpoint: str | None = None

    @model_validator(mode="after")
    def _check_imagekit(self) -> Self:
        if self.imagekit_url_endpoint and not self.imagekit_url_endpoint.startswith("https://"):
            raise ValueError("IMAGEKIT_URL_ENDPOINT must start with https://")
        configured = (
            self.imagekit_public_key,
            self.imagekit_private_key,
            self.imagekit_url_endpoint,
        )
        if self.environment == "production" and not all(configured):
            raise ValueError(
                "IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT "
                "must be set in production"
            )
        return self

    @model_validator(mode="after")
    def _check_cors_origins(self) -> Self:
        for origin in self.cors_origins:
            if origin == "*":
                raise ValueError('CORS_ORIGINS can\'t contain "*": the API allows credentials')
            # An origin never has a path: "https://example.com/" would match no request.
            if not _is_origin(origin):
                raise ValueError(
                    f"CORS_ORIGINS entry {origin!r} must be scheme://host[:port] with no path"
                )
            if self.environment == "production" and not origin.startswith("https://"):
                raise ValueError("CORS_ORIGINS must be https:// origins in production")
        return self

    @model_validator(mode="after")
    def _check_admin_url(self) -> Self:
        if self.admin_url:
            if not _is_origin(self.admin_url):
                raise ValueError("ADMIN_URL must be scheme://host[:port] with no path")
            if self.environment == "production" and not self.admin_url.startswith("https://"):
                raise ValueError("ADMIN_URL must be https:// in production")
        return self

    @model_validator(mode="after")
    def _check_jwt_secret_key(self) -> Self:
        key = self.jwt_secret_key.get_secret_value()
        if len(key) < MIN_JWT_SECRET_KEY_LENGTH:
            raise ValueError(
                f"JWT_SECRET_KEY must be at least {MIN_JWT_SECRET_KEY_LENGTH} characters"
            )
        if self.environment == "production" and key == DEV_JWT_SECRET_KEY:
            raise ValueError("JWT_SECRET_KEY must be set in production")
        return self

    @model_validator(mode="after")
    def _check_frontend_api_key(self) -> Self:
        key = self.frontend_api_key.get_secret_value() if self.frontend_api_key else ""
        if self.environment == "production" and not key:
            raise ValueError("FRONTEND_API_KEY must be set in production")
        if key and len(key) < MIN_FRONTEND_API_KEY_LENGTH:
            raise ValueError(
                f"FRONTEND_API_KEY must be at least {MIN_FRONTEND_API_KEY_LENGTH} characters"
            )
        return self

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def database_url(self) -> URL:
        """Async SQLAlchemy URL for MariaDB (asyncmy driver). Password is escaped safely."""
        return URL.create(
            drivername="mysql+asyncmy",
            username=self.db_user,
            password=self.db_password.get_secret_value(),
            host=self.db_host,
            port=self.db_port,
            database=self.db_name,
            query={"charset": "utf8mb4"},
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


SettingsDep = Annotated[Settings, Depends(get_settings)]
