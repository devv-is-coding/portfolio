import type { Education, Experience, PostDetail, Profile, Skill } from "@/lib/api/public";
import { parseApiDate } from "@/lib/format";
import { clipDescription } from "@/lib/metadata";
import { SITE } from "@/lib/site";

/*
 * schema.org descriptions of the site for search engines (JSON-LD, rendered by
 * components/json-ld.tsx). Every fact comes from the API, and one it doesn't have is left out.
 * The person has one @id on every page, so search engines read them all as the same person.
 */

export type JsonLdNode = { "@type": string; [property: string]: unknown };

const PERSON_ID = `${SITE.url}/#person`;
const WEBSITE_ID = `${SITE.url}/#website`;

type PersonInput = {
  profile: Pick<Profile, "full_name" | "headline" | "avatar" | "social_links"> | null;
  experiences?: Pick<Experience, "company" | "is_current">[];
  education?: Pick<Education, "institution" | "end_date">[];
  skills?: Pick<Skill, "name">[];
};

function isoTimestamp(value: string): string {
  return parseApiDate(value).toISOString();
}

/** A list property, or nothing at all when the list is empty. */
function listOf<T>(property: string, items: T[]): Record<string, T[]> {
  return items.length > 0 ? { [property]: items } : {};
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function person({ profile, experiences = [], education = [], skills = [] }: PersonInput): JsonLdNode {
  const employers = unique(experiences.filter((job) => job.is_current).map((job) => job.company));
  // Without an end date they are still studying there, not an alumnus.
  const schools = unique(education.filter((school) => school.end_date).map((school) => school.institution));
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: SITE.name,
    url: SITE.url,
    ...(profile && profile.full_name !== SITE.name ? { alternateName: profile.full_name } : {}),
    ...(profile?.headline ? { jobTitle: profile.headline } : {}),
    ...(profile?.avatar ? { image: profile.avatar.url } : {}),
    ...listOf("sameAs", profile?.social_links.map((link) => link.url) ?? []),
    ...listOf("worksFor", employers.map((name) => ({ "@type": "Organization", name }))),
    ...listOf("alumniOf", schools.map((name) => ({ "@type": "EducationalOrganization", name }))),
    ...listOf("knowsAbout", unique(skills.map((skill) => skill.name))),
  };
}

/** The home page: the site (its name in Google's results) and whose it is. */
export function homeStructuredData(input: PersonInput): JsonLdNode[] {
  return [
    {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      url: SITE.url,
      name: SITE.name,
      description: SITE.description,
      inLanguage: "en",
      publisher: { "@id": PERSON_ID },
    },
    person(input),
  ];
}

/** The about page: a profile page about the person, with everything known. */
export function aboutStructuredData({ profile, ...rest }: PersonInput & { profile: Profile }): JsonLdNode[] {
  return [
    {
      "@type": "ProfilePage",
      url: `${SITE.url}/about`,
      dateModified: isoTimestamp(profile.updated_at),
      isPartOf: { "@id": WEBSITE_ID },
      mainEntity: person({ profile, ...rest }),
    },
  ];
}

/** Where a page sits on the site ("Projects › Marathon Timing System"). */
export function breadcrumbs(trail: { name: string; path: string }[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: `${SITE.url}${path}`,
    })),
  };
}

type PostInput = Pick<PostDetail, "title" | "slug" | "excerpt" | "cover" | "published_at" | "updated_at">;

export function postStructuredData(post: PostInput): JsonLdNode[] {
  const url = `${SITE.url}/blog/${post.slug}`;
  return [
    {
      "@type": "BlogPosting",
      headline: post.title,
      url,
      mainEntityOfPage: url,
      ...(post.excerpt ? { description: clipDescription(post.excerpt) } : {}),
      ...(post.cover ? { image: post.cover.url } : {}),
      ...(post.published_at ? { datePublished: isoTimestamp(post.published_at) } : {}),
      dateModified: isoTimestamp(post.updated_at),
      inLanguage: "en",
      author: { "@type": "Person", "@id": PERSON_ID, name: SITE.name, url: SITE.url },
    },
    breadcrumbs([
      { name: "Writing", path: "/blog" },
      { name: post.title, path: `/blog/${post.slug}` },
    ]),
  ];
}
