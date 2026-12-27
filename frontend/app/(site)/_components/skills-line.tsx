import Link from "next/link";
import type { ReactNode } from "react";
import { Tile } from "@/components/site/tile";
import { getSkills, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import styles from "./board.module.css";

/** One line with the skills that fit, whole words only; "more…" has them all. */
export async function SkillsLine() {
  await readAtRequestTimeWithoutApi();
  const skills = await getSkills();
  if (skills.length === 0) {
    return null;
  }
  return (
    <SkillsBox>
      <ul data-clips>
        {skills.map((skill) => (
          <li key={skill.id} data-skill={skill.slug}>
            {skill.name}
          </li>
        ))}
      </ul>
      <Link href="/about#skills">
        more<span className="sr-only"> skills</span>…
      </Link>
    </SkillsBox>
  );
}

/** The line itself: empty while the skills load, or with a message in it. */
export function SkillsBox({ children }: { children?: ReactNode }) {
  return (
    <Tile className={styles.skills}>
      <h2>Skills</h2>
      {children}
    </Tile>
  );
}
