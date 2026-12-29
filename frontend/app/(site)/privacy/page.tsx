import Link from "next/link";
import { Suspense } from "react";
import { Markdown, Prose } from "@/components/markdown";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { PageHead } from "@/components/site/page-head";
import { PageTurner } from "@/components/site/page-turner";
import pageStyles from "@/components/site/page.module.css";
import { Tile } from "@/components/site/tile";
import { cn } from "@/lib/cn";
import { getProfile, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile";
import styles from "./privacy.module.css";

export const metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy policy",
  description: `What personal data ${SITE.name}'s site collects, why, for how long, and your rights under the Philippine Data Privacy Act.`,
});

const UPDATED = "28 December 2026";

// The retention periods are enforced by the API's purge (backend app/services/retention.py):
// change both together. docs/privacy.md has the full data map behind this page.
const SPAM_CHECK = `

**When you begin to write a message:** Cloudflare Turnstile checks that you are a person and not a spam program. For that it sees your IP address and technical details of your browser, under [Cloudflare's own terms](https://www.cloudflare.com/turnstile-privacy-policy/). It doesn't get your message.`;

const POLICY = `
## What this site collects

**When you send a message** through the contact form: your name, email address, the subject (optional), your message, and your IP address.${TURNSTILE_SITE_KEY && SPAM_CHECK}

**When you read the site:** Plerdy shows me how the pages are used. It records your clicks, scrolling and mouse movements, which I can watch as a replay of your visit, together with your IP address, the page you came from and technical details of your browser. From those details it makes an ID and keeps it in your browser's storage, to recognize you when you come back. What you type is hidden in the recording. Plerdy works under [its own privacy terms](https://www.plerdy.com/privacy-policy/). To keep it off, turn on "Do Not Track" in your browser.

Visits are also counted by Vercel Web Analytics, which uses no cookies and keeps no data that identifies you. The hosting providers see your IP address to deliver the pages and to block attacks, as every website's host does.

The site shows more or less movement depending on how fast your device is. If it corrects its first guess, it keeps the result in your browser's storage for a week. It never leaves your device.

The only cookies are those of the admin area, for my own login.

## Why

- **Your name, email, subject and message:** to read and answer your message. Sending it is your request for a reply, which is the basis for processing it (Data Privacy Act, Section 12(b)).
- **Your IP address:** to stop spam and abuse of the form, a legitimate interest in keeping the site working (Section 12(f)).
- **The recording of your visit:** to see what works on the site and what doesn't, a legitimate interest in improving it (Section 12(f)).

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
- **Plerdy** records how the pages are used, and keeps those recordings for me.
- **Resend** delivers the email copy of each message to me.${TURNSTILE_SITE_KEY && "\n- **Cloudflare** checks that a person is writing the message."}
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
    <PageFrame className={cn(pageStyles.page, pageStyles.withHead)}>
      <LevelUp to="/" />
      <PageHead title="Privacy policy">
        <p className={styles.updated}>What this site does with your data. Last updated {UPDATED}</p>
      </PageHead>
      <Tile tone="paper" className={pageStyles.box}>
        <PageTurner id="privacy" label="Privacy policy" columns={4} reserve>
          <Prose>
            <h2>Who is responsible</h2>
            <Suspense fallback={<Responsible name={SITE.name} email={null} />}>
              <ResponsibleFromProfile />
            </Suspense>
          </Prose>
          <Markdown>{POLICY}</Markdown>
        </PageTurner>
      </Tile>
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
    <p>
      {name} runs this site and decides what happens to the personal data it
      collects. For anything about your data, write to{" "}
      {email ? (
        <a href={`mailto:${email}`}>{email}</a>
      ) : (
        <>
          me through the{" "}
          <Link href="/contact">contact form</Link>
        </>
      )}
      .
    </p>
  );
}
