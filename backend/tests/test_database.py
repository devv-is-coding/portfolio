"""The driver options every new database connection gets (`connect_args`)."""

import ssl

from app.core.database import connect_args
from tests.fakes import IsolatedSettings


def test_connections_are_unencrypted_without_db_ssl() -> None:
    args = connect_args(IsolatedSettings())

    assert "ssl" not in args
    assert args["connect_timeout"] == 10


def test_db_ssl_requires_a_trusted_certificate_for_the_host() -> None:
    context = connect_args(IsolatedSettings(db_ssl=True))["ssl"]

    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname is True


def test_connect_timeout_comes_from_the_settings() -> None:
    assert connect_args(IsolatedSettings(db_connect_timeout=30))["connect_timeout"] == 30
