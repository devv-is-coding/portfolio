import Link from "next/link";
import { PageTurner } from "@/components/site/page-turner";
import { Tile } from "@/components/site/tile";
import type { Skill } from "@/lib/api/public";
import { listHref } from "@/lib/search-params";
import { groupSkills } from "@/lib/skills";
import styles from "./about.module.css";

type AllSkillsProps = {
  skills: readonly Skill[];
  /** Slugs of the skills with projects: only those lead to a list of them. */
  withProjects: ReadonlySet<string>;
};

/** Every skill by category. "more…" on the home page leads here. */
export function AllSkills({ skills, withProjects }: AllSkillsProps) {
  return (
    <Tile id="skills" className={styles.skills} aria-labelledby="skills-title">
      <h2 id="skills-title">Skills</h2>
      <PageTurner id="skills" label="Skills" kind="list">
        <dl>
          {groupSkills(skills).map((group) => (
            <div key={group.category}>
              <dt>{group.category}</dt>
              <dd>
                {group.skills.map((skill, index) => (
                  <span key={skill.id}>
                    {index > 0 && ", "}
                    {withProjects.has(skill.slug) ? <Link href={listHref("/projects", { skill: skill.slug })}>{skill.name}</Link> : skill.name}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </PageTurner>
    </Tile>
  );
}
