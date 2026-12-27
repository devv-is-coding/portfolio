"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, useLayoutEffect, useRef } from "react";
import type { ProjectType } from "@/lib/api/public";
import { listHref } from "@/lib/search-params";
import styles from "./projects.module.css";

type SkillPickerProps = {
  skills: readonly { slug: string; name: string }[];
  current?: string;
  type?: ProjectType;
};

/** Choosing a skill opens the projects built with it. Without JavaScript a button does. */
export function SkillPicker({ skills, current = "", type }: SkillPickerProps) {
  const router = useRouter();
  const select = useRef<HTMLSelectElement>(null);

  // The page stays in the document, hidden, when another one opens: it comes back as it was.
  useLayoutEffect(() => {
    const element = select.current;
    return () => {
      if (element) {
        element.value = current;
      }
    };
  }, [current]);

  function open(event: ChangeEvent<HTMLSelectElement>) {
    router.push(listHref("/projects", { type, skill: event.target.value }));
  }

  return (
    <form action="/projects" className={styles.picker}>
      {type && <input type="hidden" name="type" value={type} />}
      <select ref={select} name="skill" aria-label="Built with" defaultValue={current} onChange={open}>
        <option value="">Built with anything</option>
        {skills.map((skill) => (
          <option key={skill.slug} value={skill.slug}>
            Built with {skill.name}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit">Show</button>
      </noscript>
    </form>
  );
}
