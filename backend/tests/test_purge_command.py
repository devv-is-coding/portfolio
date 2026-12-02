"""`python -m app.commands.purge` prints what the purge removed."""

import pytest

from app.commands import purge


def test_the_command_prints_a_row_per_kind_of_data(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    counts = {
        "contact_messages": 2,
        "contact_ip_addresses": 5,
        "audit_logs": 0,
        "refresh_tokens": 3,
    }
    monkeypatch.setattr(purge, "purge_expired", lambda: counts)

    purge.main()

    lines = capsys.readouterr().out.splitlines()
    assert lines[:2] == ["| | Rows |", "|---|---|"]
    assert "| Contact IP addresses older than 30 days (erased) | 5 |" in lines
    assert len(lines) == 2 + len(counts)
