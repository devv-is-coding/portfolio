import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/admin-ui";
import { DeleteButton } from "@/components/admin/delete-button";
import { ResourceForm } from "@/components/admin/resource-form";
import { ButtonLink } from "@/components/ui/button-link";
import { adminItem, idParam } from "@/lib/admin/reads";
import { formatDate } from "@/lib/format";
import { deleteMessage, saveMessageStatus } from "../_lib/actions";
import { MESSAGE_FIELDS } from "../_lib/fields";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Message" };

export default async function MessagePage({ params }: PageProps<"/admin/messages/[id]">) {
  const id = idParam((await params).id);
  const message = await adminItem((api) =>
    api.GET("/admin/contact-messages/{message_id}", { params: { path: { message_id: id } } }),
  );
  const subject = message.subject ?? "(no subject)";
  const reply = `mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject ?? "your message"}`)}`;

  return (
    <>
      <PageHeader
        title={subject}
        back={{ href: "/messages", label: "All messages" }}
        action={<DeleteButton action={deleteMessage.bind(null, id)} what={`the message from ${message.name}`} />}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        {/* Plain text from a visitor: rendered as text (React escapes it), keeping line breaks. */}
        <p className="rounded-card border border-line p-6 text-lg break-words whitespace-pre-wrap">{message.message}</p>
        <div className="flex flex-col gap-6 rounded-card bg-ink-raised p-5">
          <dl className="flex flex-col gap-4 text-sm">
            <div>
              <dt className="text-muted">From</dt>
              <dd className="font-semibold break-words">{message.name}</dd>
              <dd className="break-all">{message.email}</dd>
            </div>
            <div>
              <dt className="text-muted">Received</dt>
              <dd>{formatDate(message.created_at)}</dd>
            </div>
            {message.ip_address && (
              <div>
                <dt className="text-muted">IP address</dt>
                <dd className="font-mono">{message.ip_address}</dd>
              </div>
            )}
          </dl>
          <ButtonLink href={reply} variant="secondary">
            Reply by email
          </ButtonLink>
          <ResourceForm fields={MESSAGE_FIELDS} action={saveMessageStatus.bind(null, id)} values={message} submitLabel="Save status" />
        </div>
      </div>
    </>
  );
}
