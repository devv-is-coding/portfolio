import { MessagePage } from "@/components/site/message-page";
import { SiteButton } from "@/components/site/site-button";

/** The 404 message, shared by the site's two not-found pages. */
export function NotFoundMessage() {
  return (
    <MessagePage
      title="Page not found"
      actions={
        <>
          <SiteButton href="/">Go to the home page</SiteButton>
          <SiteButton href="/projects" tone="line">
            See the projects
          </SiteButton>
        </>
      }
    >
      <p>This address doesn&apos;t lead anywhere. It may have moved.</p>
    </MessagePage>
  );
}
