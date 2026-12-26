import { describe, expect, it } from "vitest";
import { aboutStructuredData, homeStructuredData, person, postStructuredData } from "@/lib/structured-data";

const PROFILE = {
  full_name: "Devin Proceso Bendaño",
  headline: "Full-stack developer",
  biography: null,
  location: null,
  email: "private@example.com",
  phone: "0900",
  avatar_media_id: null,
  avatar: null,
  resume_media_id: null,
  resume: null,
  social_links: [{ id: 1, platform: "github", url: "https://github.com/someone", display_order: 0 }],
  updated_at: "2026-12-01T08:00:00",
};

describe("person", () => {
  it("is only the name and address without a profile", () => {
    expect(person({ profile: null })).toEqual({
      "@type": "Person",
      "@id": "https://bendanodevinp.online/#person",
      name: "Devin Bendaño",
      url: "https://bendanodevinp.online",
    });
  });

  it("names the current employers and finished schools once each", () => {
    const node = person({
      profile: PROFILE,
      experiences: [
        { company: "Now Inc", is_current: true },
        { company: "Now Inc", is_current: true },
        { company: "Before Inc", is_current: false },
      ],
      education: [
        { institution: "University", end_date: "2026-06-01" },
        { institution: "Still There", end_date: null },
      ],
      skills: [{ name: "Python" }],
    });

    expect(node).toMatchObject({
      alternateName: "Devin Proceso Bendaño",
      jobTitle: "Full-stack developer",
      sameAs: ["https://github.com/someone"],
      worksFor: [{ "@type": "Organization", name: "Now Inc" }],
      alumniOf: [{ "@type": "EducationalOrganization", name: "University" }],
      knowsAbout: ["Python"],
    });
  });

  it("never publishes the email address or phone number", () => {
    const json = JSON.stringify(person({ profile: PROFILE }));

    expect(json).not.toContain(PROFILE.email);
    expect(json).not.toContain(PROFILE.phone);
  });
});

describe("pages", () => {
  it("describes the same person on every page", () => {
    const [site, home] = homeStructuredData({ profile: PROFILE });
    const [about] = aboutStructuredData({ profile: PROFILE });

    expect(site?.publisher).toEqual({ "@id": home?.["@id"] });
    expect(about).toMatchObject({
      "@type": "ProfilePage",
      dateModified: "2026-12-01T08:00:00.000Z",
      mainEntity: { "@id": home?.["@id"] },
    });
  });

  it("describes a post with its UTC dates and its place on the site", () => {
    const [post, trail] = postStructuredData({
      title: "A post",
      slug: "a-post",
      excerpt: null,
      cover: null,
      published_at: "2026-11-21T10:00:00",
      updated_at: "2026-11-22T10:00:00",
    });

    expect(post).toMatchObject({
      "@type": "BlogPosting",
      headline: "A post",
      url: "https://bendanodevinp.online/blog/a-post",
      datePublished: "2026-11-21T10:00:00.000Z",
      dateModified: "2026-11-22T10:00:00.000Z",
    });
    expect(post).not.toHaveProperty("image");
    expect(trail?.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Writing", item: "https://bendanodevinp.online/blog" },
      { "@type": "ListItem", position: 2, name: "A post", item: "https://bendanodevinp.online/blog/a-post" },
    ]);
  });
});
