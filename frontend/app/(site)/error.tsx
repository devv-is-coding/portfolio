"use client";

import { OutageMessage } from "@/components/outage-message";
import { MessagePage } from "@/components/site/message-page";
import { SiteButton } from "@/components/site/site-button";

/** A page couldn't load; the message says when the database or the server is offline. */
export default function SiteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <MessagePage
      title="This page couldn't load."
      actions={
        <>
          <SiteButton onClick={retry}>Try again</SiteButton>
          <SiteButton href="/" tone="line">
            Go to the home page
          </SiteButton>
        </>
      }
    >
      <OutageMessage fallback="Part of the site is briefly unavailable. Try again in a moment." />
    </MessagePage>
  );
}
