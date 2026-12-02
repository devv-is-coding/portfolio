"""How long personal data is kept, and the purge that enforces it.

The public privacy policy (frontend `/privacy`) states these periods: change both
together.
"""

from dataclasses import asdict, dataclass
from datetime import timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import utc_now
from app.repositories.audit_logs import AuditLogRepository
from app.repositories.contact_messages import ContactMessageRepository
from app.services import audit
from app.services.audit import AuditContext
from app.services.auth import cleanup_refresh_tokens

# A hiring conversation or a freelance lead can take months; older messages go.
CONTACT_MESSAGE_RETENTION = timedelta(days=365)
# The sender's IP only helps against spam and abuse, which shows up within days.
CONTACT_IP_RETENTION = timedelta(days=30)
# Long enough to investigate a break-in noticed late.
AUDIT_LOG_RETENTION = timedelta(days=365)


@dataclass(frozen=True)
class PurgeResult:
    contact_messages: int
    contact_ip_addresses: int
    audit_logs: int
    refresh_tokens: int

    @property
    def total(self) -> int:
        return sum(asdict(self).values())


async def purge_expired(session: AsyncSession) -> PurgeResult:
    """Delete or anonymise what is past its retention period, expired refresh tokens
    included (`cleanup_refresh_tokens`, whose commit saves the other deletes too).

    A purge that removed anything leaves an audit entry with the counts, which
    itself expires with the audit log.
    """
    now = utc_now()
    messages = ContactMessageRepository(session)
    contact_messages = await messages.delete_created_before(now - CONTACT_MESSAGE_RETENTION)
    contact_ips = await messages.clear_ip_addresses_before(now - CONTACT_IP_RETENTION)
    audit_logs = await AuditLogRepository(session).delete_created_before(now - AUDIT_LOG_RETENTION)
    refresh_tokens = await cleanup_refresh_tokens(session)
    result = PurgeResult(contact_messages, contact_ips, audit_logs, refresh_tokens)
    if result.total:
        audit.record(session, AuditContext(None, None), "privacy.purge", details=asdict(result))
        await session.commit()
    return result
