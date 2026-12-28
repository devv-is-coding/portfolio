from typing import Any

import pytest
from pydantic import SecretStr, ValidationError

from app.core.config import Settings
from tests.fakes import IsolatedSettings

STRONG_KEY = "a-production-secret-key-of-at-least-32-chars"
FRONTEND_KEY = "a-frontend-api-key-of-at-least-32-characters"
IMAGEKIT: dict[str, Any] = {
    "imagekit_public_key": "public_test",
    "imagekit_private_key": "private_test",
    "imagekit_url_endpoint": "https://ik.imagekit.io/portfolio",
}


def _production(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "environment": "production",
        "jwt_secret_key": STRONG_KEY,
        "frontend_api_key": FRONTEND_KEY,
        "cors_origins": ["https://example.com"],
    }
    values |= IMAGEKIT | overrides
    return IsolatedSettings(**values)


def test_short_jwt_secret_key_is_rejected() -> None:
    with pytest.raises(ValidationError, match="at least 32 characters"):
        IsolatedSettings(jwt_secret_key=SecretStr("too-short"))


def test_production_refuses_the_development_jwt_secret_key() -> None:
    with pytest.raises(ValidationError, match="JWT_SECRET_KEY must be set in production"):
        IsolatedSettings(environment="production", cors_origins=["https://example.com"], **IMAGEKIT)


def test_production_accepts_its_own_settings() -> None:
    settings = _production()

    assert settings.jwt_secret_key.get_secret_value() == STRONG_KEY


def test_production_requires_the_frontend_api_key() -> None:
    with pytest.raises(ValidationError, match="FRONTEND_API_KEY must be set in production"):
        _production(frontend_api_key=None)


def test_a_short_frontend_api_key_is_rejected() -> None:
    with pytest.raises(ValidationError, match="FRONTEND_API_KEY must be at least 32 characters"):
        IsolatedSettings(frontend_api_key=SecretStr("too-short"))


def test_the_frontend_api_key_is_optional_in_development() -> None:
    settings = IsolatedSettings()

    assert settings.frontend_api_key is None
    assert not settings.is_production


@pytest.mark.parametrize("missing", list(IMAGEKIT))
def test_production_requires_every_imagekit_setting(missing: str) -> None:
    with pytest.raises(ValidationError, match="must be set in production"):
        _production(**{missing: None})


def test_imagekit_is_optional_in_development() -> None:
    settings = IsolatedSettings()

    assert settings.imagekit_private_key is None


def test_imagekit_url_endpoint_must_be_https() -> None:
    with pytest.raises(ValidationError, match="must start with https://"):
        IsolatedSettings(imagekit_url_endpoint="http://ik.imagekit.io/portfolio")


@pytest.mark.parametrize(
    ("origins", "message"),
    [
        (["*"], "can't contain"),
        (["https://example.com/"], "no path"),
        (["https://example.com/app"], "no path"),
        (["example.com"], "no path"),
        (["ftp://example.com"], "no path"),
    ],
)
def test_cors_origins_must_be_exact_origins(origins: list[str], message: str) -> None:
    with pytest.raises(ValidationError, match=message):
        IsolatedSettings(cors_origins=origins)


@pytest.mark.parametrize("url", ["admin.example.com", "https://example.com/admin", "ftp://a.com"])
def test_admin_url_is_an_address_without_a_path(url: str) -> None:
    with pytest.raises(ValidationError, match="ADMIN_URL"):
        IsolatedSettings(admin_url=url)


def test_admin_url_is_optional_and_https_in_production() -> None:
    assert IsolatedSettings(admin_url="").admin_url == ""
    assert IsolatedSettings(admin_url="http://localhost:3000").admin_url == "http://localhost:3000"
    assert _production(admin_url="https://admin.example.com").admin_url
    with pytest.raises(ValidationError, match="ADMIN_URL must be https://"):
        _production(admin_url="http://admin.example.com")


def test_production_cors_origins_must_be_https() -> None:
    with pytest.raises(ValidationError, match="https:// origins in production"):
        _production(cors_origins=["https://example.com", "http://example.com"])

    assert _production().cors_origins == ["https://example.com"]
    assert IsolatedSettings(cors_origins=["http://localhost:3000"]).cors_origins


def test_pool_and_worker_sizes_have_safe_defaults() -> None:
    settings = IsolatedSettings()

    assert (settings.db_pool_size, settings.db_max_overflow) == (5, 10)
    assert settings.celery_worker_concurrency == 1  # small server: not one per CPU core


@pytest.mark.parametrize(
    "invalid",
    [
        {"db_pool_size": 0},
        {"db_max_overflow": -1},
        {"db_connect_timeout": 0},
        {"db_slow_query_ms": -1},
        {"celery_worker_concurrency": 0},
    ],
)
def test_pool_and_worker_sizes_are_bounded(invalid: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        IsolatedSettings(**invalid)
