import { getImageProps } from "next/image";
import { Markdown } from "@/components/markdown";
import { MediaImage } from "@/components/media-image";
import { LocalTime } from "@/components/site/local-time";
import { PageTurner } from "@/components/site/page-turner";
import { SharedBox } from "@/components/site/shared-box";
import { EagerImage } from "@/components/site/pictures";
import { SiteButton } from "@/components/site/site-button";
import { Tile } from "@/components/site/tile";
import type { Profile } from "@/lib/api/public";
import { SITE } from "@/lib/site";
import portrait from "@/public/images/portrait-shadow.webp";
import styles from "./about.module.css";

const SIZES = "(max-width: 640px) 94vw, (orientation: portrait) 48vw, 30vw";
const PORTRAIT_ALT = `Portrait of ${SITE.name} in a graduation gown`;
const { props: portraitProps } = getImageProps({ src: portrait, alt: PORTRAIT_ALT, loading: "eager", sizes: SIZES });

// A sentence or two stand large; a long text gets the room, and pages if it needs them.
const SHORT = 150;

/** Portrait, biography, name and place. */
export function Person({ profile }: { profile: Profile | null }) {
  const biography = profile?.biography ?? "";
  const isLong = biography.length > SHORT;
  const name = profile?.full_name ?? SITE.name;
  return (
    <SharedBox name="about">
      <Tile tone="light" className={styles.person} data-text={isLong ? "long" : "short"}>
        <h1>About me</h1>
        {biography &&
          (isLong ? (
            <PageTurner id="biography" label="About me">
              <Markdown>{biography}</Markdown>
            </PageTurner>
          ) : (
            <Markdown className={styles.biography}>{biography}</Markdown>
          ))}
        <p className={styles.facts}>
          {name}
          <br />
          {profile?.headline ?? SITE.role}
          {profile?.location && (
            <>
              <br />
              {profile.location}, <LocalTime />
            </>
          )}
        </p>
        <div className={styles.buttons}>
          {/* The menu fetches this page early where there is room for it; a phone gets it on the tap. */}
          <SiteButton href="/contact" prefetch={false}>
            Get in touch
          </SiteButton>
          {profile?.resume && (
            <SiteButton href={profile.resume.url} external tone="line">
              Résumé
            </SiteButton>
          )}
        </div>
        <span data-clips className={styles.portrait}>
          {profile?.avatar ? (
            <MediaImage
              src={profile.avatar.url}
              alt={profile.avatar.alt_text ?? `Portrait of ${name}`}
              width={profile.avatar.width}
              height={profile.avatar.height}
              sizes={SIZES}
              loading="eager"
            />
          ) : (
            <EagerImage {...portraitProps} alt={PORTRAIT_ALT} />
          )}
        </span>
      </Tile>
    </SharedBox>
  );
}
