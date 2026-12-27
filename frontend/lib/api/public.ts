import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { CACHE_TAGS } from "@/lib/api/cache-tags";
import { apiClient, unwrap } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

/*
 * Cached reads of the public API, for Server Components. Each is cached under its resource's
 * tag (PUBLIC_CACHE_LIFE); admin writes refresh the tag (updateTag), so changes show up at once.
 * A failed read throws (never cached): a background revalidation then keeps the last good
 * page, and a first visit gets the error page instead of an empty one.
 */

type Schemas = components["schemas"];
export type Profile = Schemas["ProfileRead"];
export type ProjectSummary = Schemas["ProjectSummary"];
export type ProjectDetail = Schemas["ProjectDetail"];
export type ProjectType = Schemas["ProjectType"];
export type Skill = Schemas["SkillRead"];
export type Experience = Schemas["ExperienceRead"];
export type Education = Schemas["EducationRead"];
export type Certification = Schemas["CertificationRead"];
export type PostSummary = Schemas["BlogPostSummary"];
export type PostDetail = Schemas["BlogPostDetail"];
export type BlogTerm = Schemas["BlogTermRead"];
export type Media = Schemas["PublicMedia"];
export type Page<T> = { items: T[]; total: number; page: number; size: number; pages: number };

// The API's largest page: lists the site shows whole (skills, timeline) fit in one.
const ALL = 100;

// The "hours" preset's refresh (at most hourly, in the background) without its expiry. With
// it, a page nobody had opened for a day was rebuilt while its visitor waited, on a backend
// that had gone to sleep by then (FastAPI Cloud and the free database both start cold), or
// failed if the API was down. Without it the visitor gets the cached page at once and the
// refresh happens behind them. Expire is left out, so the default profile's (never) applies.
const PUBLIC_CACHE_LIFE = { stale: 5 * 60, revalidate: 60 * 60 };

/**
 * Data components call this first. Without API_URL at build time (CI, Docker image builds)
 * nothing can be prerendered, so the data is read per request instead (still cached).
 * With API_URL (local builds, Vercel) the pages prerender with their data.
 */
export async function readAtRequestTimeWithoutApi(): Promise<void> {
  if (!process.env.API_URL) {
    await connection();
  }
}

function nullIfNotFound(error: unknown): null {
  if (error instanceof ApiError && error.status === 404) {
    return null;
  }
  throw error;
}

/** The profile, or null until the admin has created it. */
export async function getProfile(): Promise<Profile | null> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.profile);
  return unwrap(apiClient().GET("/profile")).catch(nullIfNotFound);
}

export type ProjectQuery = { page?: number; size?: number; featured?: boolean; skill?: string; type?: ProjectType };

export async function getProjects({ type, ...query }: ProjectQuery = {}): Promise<Page<ProjectSummary>> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.projects);
  return unwrap(apiClient().GET("/projects", { params: { query: { ...query, project_type: type } } }));
}

/** A published project, or null for an unknown, draft or archived one. */
export async function getProject(slug: string): Promise<ProjectDetail | null> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.projects);
  return unwrap(apiClient().GET("/projects/{slug}", { params: { path: { slug } } })).catch(
    nullIfNotFound,
  );
}

/** A published project in short: what a link to it shows, its tab, and the skills (slugs) it uses. */
export type ProjectIndexEntry = Pick<ProjectSummary, "id" | "slug" | "title" | "short_title" | "color"> & {
  type: ProjectType;
  skills: string[];
};

/**
 * Every published project in display order, for the tabs' counts, the skills that lead to
 * projects and the links between projects (lib/projects.ts, lib/skills.ts). Cached under both tags, since editing a
 * project's skills or a skill's slug changes the answer.
 */
export async function getProjectIndex(): Promise<ProjectIndexEntry[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.projects, CACHE_TAGS.skills);
  const index: ProjectIndexEntry[] = [];
  for (let page = 1, pages = 1; page <= pages; page += 1) {
    const list = await unwrap(apiClient().GET("/projects", { params: { query: { page, size: ALL } } }));
    for (const project of list.items) {
      const { id, slug, title, short_title, color, project_type: type, skills } = project;
      index.push({ id, slug, title, short_title, color, type, skills: skills.map((skill) => skill.slug) });
    }
    pages = list.pages;
  }
  return index;
}

export async function getSkills(): Promise<Skill[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.skills);
  const page = await unwrap(apiClient().GET("/skills", { params: { query: { size: ALL } } }));
  return page.items;
}

export async function getExperiences(): Promise<Experience[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.experiences);
  const page = await unwrap(apiClient().GET("/experiences", { params: { query: { size: ALL } } }));
  return page.items;
}

export async function getEducation(): Promise<Education[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.education);
  const page = await unwrap(apiClient().GET("/education", { params: { query: { size: ALL } } }));
  return page.items;
}

export async function getCertifications(): Promise<Certification[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.certifications);
  const page = await unwrap(
    apiClient().GET("/certifications", { params: { query: { size: ALL } } }),
  );
  return page.items;
}

export type PostQuery = { page?: number; size?: number; category?: string; tag?: string };

export async function getPosts(query: PostQuery = {}): Promise<Page<PostSummary>> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.blog);
  return unwrap(apiClient().GET("/blog/posts", { params: { query } }));
}

/** Every published post's address and title, newest first, for the link to the next one. */
export async function getPostIndex(): Promise<{ slug: string; title: string }[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.blog);
  const index: { slug: string; title: string }[] = [];
  for (let page = 1, pages = 1; page <= pages; page += 1) {
    const list = await unwrap(apiClient().GET("/blog/posts", { params: { query: { page, size: ALL } } }));
    index.push(...list.items.map(({ slug, title }) => ({ slug, title })));
    pages = list.pages;
  }
  return index;
}

/** A published post, or null for an unknown, draft or archived one. */
export async function getPost(slug: string): Promise<PostDetail | null> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.blog);
  return unwrap(apiClient().GET("/blog/posts/{slug}", { params: { path: { slug } } })).catch(
    nullIfNotFound,
  );
}

export async function getCategories(): Promise<BlogTerm[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.blog);
  const page = await unwrap(
    apiClient().GET("/blog/categories", { params: { query: { size: ALL } } }),
  );
  return page.items;
}

export async function getTags(): Promise<BlogTerm[]> {
  "use cache";
  cacheLife(PUBLIC_CACHE_LIFE);
  cacheTag(CACHE_TAGS.blog);
  const page = await unwrap(
    apiClient().GET("/blog/tags", { params: { query: { size: ALL } } }),
  );
  return page.items;
}
