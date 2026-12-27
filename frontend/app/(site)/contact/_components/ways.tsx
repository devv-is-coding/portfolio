import type { CSSProperties } from "react";
import { CopyButton } from "@/components/site/copy-button";
import { LocalTime } from "@/components/site/local-time";
import { Tile } from "@/components/site/tile";
import { getProfile, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { platformName } from "@/lib/social";
import styles from "./letter.module.css";

const ADDRESS = "email-address";

/** Email, profiles and résumé, and what time it is there: a box each, when there is something for it. */
export async function Ways() {
  await readAtRequestTimeWithoutApi();
  const profile = await getProfile();
  const links = [
    ...(profile?.social_links ?? []).map(({ id, platform, url }) => ({ key: String(id), text: platformName(platform), href: url, rel: "noopener noreferrer me" })),
    ...(profile?.resume ? [{ key: "resume", text: "Résumé", href: profile.resume.url, rel: "noopener noreferrer" }] : []),
  ];
  return (
    <>
      {profile?.email && <Email address={profile.email} />}
      {links.length > 0 && (
        <Tile>
          <h2 className="sr-only">Elsewhere</h2>
          <ul className={styles.links}>
            {links.map(({ key, text, href, rel }) => (
              <li key={key}>
                <a href={href} target="_blank" rel={rel}>
                  {text}
                  <span className="sr-only"> (opens a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </Tile>
      )}
      <MyTime location={profile?.location ?? null} />
    </>
  );
}

/** As large as the box allows; it may break in front of the "@". */
function Email({ address }: { address: string }) {
  const at = address.lastIndexOf("@");
  const [name, host] = [address.slice(0, at), address.slice(at)];
  const sizes = { "--letters": address.length, "--longest": Math.max(name.length, host.length) } as CSSProperties;
  return (
    <Tile tone="paper">
      <h2>Email</h2>
      <p className={styles.address} style={sizes}>
        <a id={ADDRESS} href={`mailto:${address}`}>
          {name}
          <wbr />
          {host}
        </a>
      </p>
      <CopyButton text={address} shownAt={ADDRESS}>
        Copy address
      </CopyButton>
    </Tile>
  );
}

export function MyTime({ location }: { location: string | null }) {
  return (
    <Tile className={styles.time}>
      <h2>My time</h2>
      <p className={styles.clock}>
        <LocalTime />
      </p>
      {location && <p className={styles.place}>{location}</p>}
    </Tile>
  );
}

/** The boxes, empty. */
export function WaysWaiting() {
  return (
    <>
      <Tile tone="paper" />
      <Tile />
      <Tile />
    </>
  );
}
