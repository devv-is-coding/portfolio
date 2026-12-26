import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/admin-ui";
import { ChecklistForm } from "@/components/admin/checklist-form";
import { DeleteButton } from "@/components/admin/delete-button";
import { ResourceForm } from "@/components/admin/resource-form";
import { ButtonLink } from "@/components/ui/button-link";
import { mediaOptions } from "@/lib/admin/media-options";
import { adminItem, getSkillsForAdmin, idParam } from "@/lib/admin/reads";
import { adminGalleryHref, describeContents, folderContents, GALLERY } from "@/lib/gallery";
import { deleteProject, saveProject, saveProjectSkills } from "../_lib/actions";
import { PROJECT_FIELDS } from "../_lib/fields";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Edit project" };

const SECTION = "mt-16 flex flex-col gap-6 border-t border-line pt-10";

export default async function EditProjectPage({ params }: PageProps<"/admin/projects/[id]">) {
  const id = idParam((await params).id);
  const [project, skills, media] = await Promise.all([
    adminItem((api) => api.GET("/admin/projects/{project_id}", { params: { path: { project_id: id } } })),
    getSkillsForAdmin(),
    mediaOptions(),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Projects"
        title={project.title}
        back={{ href: "/admin/projects", label: "All projects" }}
        action={<DeleteButton action={deleteProject.bind(null, id)} what={`the project ${project.title} and its gallery`} />}
      />
      <ResourceForm fields={PROJECT_FIELDS} action={saveProject.bind(null, id)} values={project} media={media} />

      <section className={SECTION} aria-labelledby="skills-heading">
        <h2 id="skills-heading" className="font-display text-2xl">Skills</h2>
        <ChecklistForm
          legend="Skills used in this project"
          options={skills.map((skill) => ({ id: skill.id, label: skill.name }))}
          selected={project.skills.map((skill) => skill.id)}
          action={saveProjectSkills.bind(null, id)}
          submitLabel="Save skills"
          empty="No skills yet: add them under Skills first."
        />
      </section>

      <section className={SECTION} aria-labelledby="gallery-heading">
        <h2 id="gallery-heading" className="font-display text-2xl">{GALLERY}</h2>
        <p className="text-muted">
          {describeContents(folderContents(project, null))}. Add folders, folders inside them, and pictures to any of them.
        </p>
        <ButtonLink href={adminGalleryHref(id, null)} variant="secondary" size="sm" className="self-start">
          Open the gallery
        </ButtonLink>
      </section>
    </>
  );
}
