"""Tests never report to Sentry, even when the developer's backend/.env has a SENTRY_DSN.

Python imports this package before any test module or conftest, so the empty value (which
beats .env) is in place before `app.main` starts Sentry. Without it, the errors the tests
provoke on purpose would show up as issues in the real Sentry project.
"""

import os

os.environ["SENTRY_DSN"] = ""
