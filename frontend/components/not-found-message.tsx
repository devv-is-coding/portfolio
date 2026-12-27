import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";

/** The 404 message, shared by the site's two not-found pages: the number set as a poster. */
export function NotFoundMessage() {
  return (
    <PageFrame>
      <LevelUp to="/" />
      <Container className="flex flex-col items-start gap-8 py-16 sm:py-22">
      <p aria-hidden="true" className="font-display text-[clamp(7rem,25vw,18rem)] leading-[0.8] tracking-[-0.04em] text-accent">
        404
      </p>
      <h1 className="font-display text-headline">Nothing lives at this address.</h1>
      <p className="max-w-md text-lg text-muted">The projects and the contact form are one click away.</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/projects">See the projects</ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Back home
        </ButtonLink>
      </div>
      </Container>
    </PageFrame>
  );
}
