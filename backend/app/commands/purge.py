"""Delete personal data past its retention period (app/services/retention.py) now.

    uv run python -m app.commands.purge

Needs the DB_* settings. Runs the same purge as the daily Celery task, in this
process: for hosts without a worker (FastAPI Cloud), .github/workflows/purge.yml
runs it weekly. Prints what it removed as a Markdown table.
"""

from app.tasks.privacy import purge_expired

LABELS = {
    "contact_messages": "Contact messages older than 12 months (deleted)",
    "contact_ip_addresses": "Contact IP addresses older than 30 days (erased)",
    "audit_logs": "Audit entries older than 1 year (deleted)",
    "refresh_tokens": "Refresh tokens expired over 7 days ago (deleted)",
}


def main() -> None:
    counts = purge_expired()
    print("| | Rows |\n|---|---|")
    for key, count in counts.items():
        print(f"| {LABELS[key]} | {count} |")


if __name__ == "__main__":
    main()
