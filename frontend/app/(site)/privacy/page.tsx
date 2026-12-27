import Link from "next/link";
import { Suspense } from "react";
import { Markdown } from "@/components/markdown";
import { PosterHeading } from "@/components/poster-heading";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { Container } from "@/components/ui/container";
import { getProfile, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy policy",
  description: `What personal data ${SITE.name}'s site collects, why, for how long, and your rights under the Philippine Data Privacy Act.`,
});

const UPDATED = "2 December 2026";

// The retention periods are enforced by the API's purge (backend app/services/retention.py):
// change both together. docs/privacy.md has the full data map behind this page.
const POLICY = `
## What this site collects

**When you send a message** through the contact form: your name, email address, the subject (optional), your message, and your IP address.

**When you only read the site:** no cookies and no tracking across sites. Visits are counted by Vercel Web Analytics, which uses no cookies and keeps no data that identifies you. The hosting providers see your IP address to deliver the pages and to block attacks, as every website's host does.

The admin area sets cookies only for my own login. Nothing else on the site sets any.

## Why

- **Your name, email, subject and message:** to read and answer your message. Sending it is your request for a reply, which is the basis for processing it (Data Privacy Act, Section 12(b)).
- **Your IP address:** to stop spam and abuse of the form, a legitimate interest in keeping the site working (Section 12(f)).

Nothing is used for advertising, sold, or shared with anyone for their own purposes.

## How long it is kept

- Messages are deleted automatically **12 months** after they arrive.
- The IP address stored with a message is erased after **30 days**; the message stays until its 12 months are up.
- A copy of each message is emailed to me so I can answer it; I delete those copies within the same 12 months.

You can ask me to delete your message sooner (see your rights below).

## Who else handles it

These services store or carry the data for me, under their own security and privacy terms, and only to run the site:

- **Layerbase** stores the database where messages are kept.
- **FastAPI Cloud** runs the API that receives the form.
- **Vercel** hosts the site, its firewall and the visit counter.
- **Resend** delivers the email copy of each message to me.
- **Sentry** receives error reports from the site and the API. They are set up to leave out personal data: no cookies, form contents or IP addresses.

Their servers may be outside the Philippines. All data travels over encrypted connections (HTTPS, and TLS to the database).

## How it is protected

Only I can read the messages, through an admin area protected by a password and short-lived login tokens. Connections are encrypted end to end, backups of the database are encrypted, and every admin action is recorded in an audit log (kept for one year).

## Your rights

Under the Data Privacy Act of 2012 (Republic Act No. 10173) you can:

- be informed of how your data is processed (this page),
- see the data I hold about you, and get a copy in a common format,
- have it corrected,
- have it deleted or blocked, or object to its processing,
- be compensated for damages caused by inaccurate, unlawfully obtained or misused data,
- file a complaint with the [National Privacy Commission](https://privacy.gov.ph).

Write to me at the address above and I will answer within 30 days.

## If something goes wrong

If a breach of this site puts your personal data at real risk, I will tell you and the National Privacy Commission within 72 hours of finding out, with what happened and what to do.

## Changes

When this policy changes, the date at the top changes with it.
`;

export default function PrivacyPage() {
  return (
    <PageFrame>
      <LevelUp to="/" />
      <Container className="flex flex-col gap-12 py-14 sm:py-20">
      <div className="flex flex-col gap-6">
        <PosterHeading as="h1" title="Privacy" />
        <p className="text-sm text-muted">Last updated {UPDATED}</p>
      </div>
      <div className="flex max-w-prose flex-col gap-10">
        <section aria-labelledby="privacy-who" className="flex flex-col gap-4">
          <h2 id="privacy-who" className="font-display text-headline">
            Who is responsible
          </h2>
          <Suspense fallback={<Responsible name={SITE.name} email={null} />}>
            <ResponsibleFromProfile />
          </Suspense>
        </section>
        <Markdown className="text-lg">{POLICY}</Markdown>
      </div>
      </Container>
    </PageFrame>
  );
}

/** The name and privacy contact come from the profile, like the rest of the site. */
async function ResponsibleFromProfile() {
  await readAtRequestTimeWithoutApi();
  const profile = await getProfile();
  return (
    <Responsible
      name={profile?.full_name ?? SITE.name}
      email={profile?.email ?? null}
    />
  );
}

function Responsible({ name, email }: { name: string; email: string | null }) {
  return (
    <p className="text-lg leading-relaxed">
      {name} runs this site and decides what happens to the personal data it
      collects. For anything about your data, write to{" "}
      {email ? (
        <a
          href={`mailto:${email}`}
          className="font-semibold text-accent underline underline-offset-4"
        >
          {email}
        </a>
      ) : (
        <>
          me through the{" "}
          <Link
            href="/contact"
            className="font-semibold text-accent underline underline-offset-4"
          >
            contact form
          </Link>
        </>
      )}
      .
    </p>
  );
}
