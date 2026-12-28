"""The public contact form (rate-limited, with a spam trap) and the admin inbox."""

import logging
from collections.abc import Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.email import ContactNotification
from app.core.errors import AppError, NotFoundError, RateLimitedError
from app.core.pagination import Page, PageParams, Sort
from app.core.turnstile import TurnstileClient
from app.models import ContactMessage
from app.models.enums import ContactMessageStatus
from app.repositories.contact_messages import ContactMessageRepository
from app.schemas.contact import ContactMessageCreate, ContactMessageRead, ContactMessageUpdate
from app.services import crud, idempotency
from app.services.audit import AuditContext
from app.services.rate_limit import RateLimiter

logger = logging.getLogger(__name__)

ENTITY_TYPE = "contact_message"

type Notifier = Callable[[ContactNotification], None]


class ContactMessageNotFoundError(NotFoundError):
    default_message = "Message not found"


class HumanCheckFailedError(AppError):
    status_code = 403
    code = "human_check_failed"
    default_message = "The spam check didn't go through. Please send the message again."


async def submit(
    session: AsyncSession,
    limiter: RateLimiter,
    turnstile: TurnstileClient | None,
    notify: Notifier | None,
    client_ip: str | None,
    body: ContactMessageCreate,
    idempotency_key: str | None = None,
) -> None:
    """Store the message and queue the email (when SMTP is configured).

    Every submission counts against the per-IP limit, spam included. A filled spam
    trap gets the same answer as a real message, so bots learn nothing, but nothing
    is stored or sent. With Turnstile on, a real message needs a good token. A repeat
    with the same `idempotency_key` (a double submit, a retry) gets the same answer and
    is not checked, stored, sent or counted again.
    """
    if await idempotency.earlier(session, idempotency_key, ENTITY_TYPE) is not None:
        return
    limiter_key = client_ip or "unknown"
    retry_after = await limiter.retry_after(limiter_key)
    if retry_after is not None:
        raise RateLimitedError("Too many messages, try again later", retry_after=retry_after)
    await limiter.hit(limiter_key)
    if body.website:
        logger.info("Contact message dropped: spam trap filled")
        return
    if turnstile is not None and not await turnstile.is_human(body.turnstile_token):
        raise HumanCheckFailedError
    message = ContactMessage(
        **body.model_dump(exclude={"website", "turnstile_token"}),
        ip_address=client_ip,
    )
    repository = ContactMessageRepository(session)
    repository.add(message)
    await repository.flush()
    if not await idempotency.commit_once(session, idempotency_key, ENTITY_TYPE, message.id):
        return  # a concurrent copy of this request already stored it
    if notify is not None:
        notify(
            ContactNotification(
                message_id=message.id,
                name=message.name,
                email=message.email,
                subject=message.subject,
                message=message.message,
            )
        )


async def list_messages(
    session: AsyncSession,
    *,
    status: ContactMessageStatus | None,
    q: str | None,
    sort: Sort,
    page: PageParams,
) -> Page[ContactMessageRead]:
    items, total = await ContactMessageRepository(session).search(
        status=status, q=q, sort=sort, page=page
    )
    return Page.create([ContactMessageRead.model_validate(item) for item in items], total, page)


async def _load(session: AsyncSession, message_id: int) -> ContactMessage:
    message = await ContactMessageRepository(session).get(message_id)
    if message is None:
        raise ContactMessageNotFoundError
    return message


async def get_message(session: AsyncSession, message_id: int) -> ContactMessageRead:
    return ContactMessageRead.model_validate(await _load(session, message_id))


async def update_message(
    session: AsyncSession, context: AuditContext, message_id: int, body: ContactMessageUpdate
) -> ContactMessageRead:
    """Change the status (unread, read, replied, archived)."""
    message = await _load(session, message_id)
    values = body.model_dump(exclude_unset=True)
    if await crud.update(session, context, message, values, entity_type=ENTITY_TYPE):
        await ContactMessageRepository(session).refresh(message)
    return ContactMessageRead.model_validate(message)


async def delete_message(session: AsyncSession, context: AuditContext, message_id: int) -> None:
    """Gone for good. The audit entry keeps only the id, not the sender's details."""
    message = await _load(session, message_id)
    await crud.delete(session, context, message, entity_type=ENTITY_TYPE)
