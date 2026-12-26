import { ScrollHere } from "@/components/scroll-here";
import { SectionHeading } from "@/components/section-heading";
import { SkillGroups } from "@/components/skill-groups";
import { Container } from "@/components/ui/container";
import { getProjectIndex, getSkills, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { slugsWithProjects } from "@/lib/skills";

/**
 * Every skill by category (about page); a skill links to the filtered projects only when it
 * has some. The home page's "See all skills" points here.
 */
export async function SkillsOverview() {
  await readAtRequestTimeWithoutApi();
  const [skills, projectIndex] = await Promise.all([getSkills(), getProjectIndex()]);
  if (skills.length === 0) {
    return null;
  }
  return (
    <section id="skills" className="scroll-mt-16 border-t border-line py-16 sm:py-22">
      <Container className="flex flex-col gap-12">
        <SectionHeading title="Skills" />
        <SkillGroups skills={skills} withProjects={slugsWithProjects(projectIndex)} />
        <ScrollHere id="skills" />
      </Container>
    </section>
  );
}
