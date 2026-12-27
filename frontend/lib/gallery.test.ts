import { describe, expect, it } from "vitest";
import {
  adminGalleryHref,
  describeContents,
  everythingInside,
  folderContents,
  folderOptions,
  folderPath,
  type GalleryFolder,
  type GalleryImage,
  galleryHref,
  pagePictures,
} from "@/lib/gallery";

const media = { url: "https://ik.imagekit.io/x/a.webp", mime_type: "image/webp", width: 800, height: 600, alt_text: null };

function folder(id: number, name: string, parentId: number | null = null): GalleryFolder {
  return { id, name, parent_id: parentId, cover_media_id: 1, cover: media, display_order: 0 };
}

function image(id: number, folderId: number | null): GalleryImage {
  return { id, folder_id: folderId, media_id: id, image: media, display_order: 0, on_box: false };
}

// The gallery: Super admin, Tenant (Staff (Shifts), Manager), Regular users.
const GALLERY_TREE = {
  folders: [
    folder(1, "Super admin"),
    folder(2, "Tenant"),
    folder(3, "Regular users"),
    folder(4, "Staff", 2),
    folder(5, "Manager", 2),
    folder(6, "Shifts", 4),
  ],
  images: [image(10, null), image(11, 2), image(12, 4), image(13, 6)],
};
const ids = (items: readonly { id: number }[]) => items.map((item) => item.id);

describe("folderContents", () => {
  it("gives what is directly in the gallery or a folder", () => {
    const root = folderContents(GALLERY_TREE, null);
    const tenant = folderContents(GALLERY_TREE, 2);

    expect([ids(root.folders), ids(root.images)]).toEqual([[1, 2, 3], [10]]);
    expect([ids(tenant.folders), ids(tenant.images)]).toEqual([[4, 5], [11]]);
  });
});

describe("folderPath", () => {
  it("leads from the gallery down to the folder", () => {
    expect(folderPath(GALLERY_TREE.folders, 6)?.map((item) => item.name)).toEqual(["Tenant", "Staff", "Shifts"]);
    expect(ids(folderPath(GALLERY_TREE.folders, 1) ?? [])).toEqual([1]);
  });

  it("is null for a folder the project doesn't have", () => {
    expect(folderPath(GALLERY_TREE.folders, 99)).toBeNull();
  });
});

describe("everythingInside", () => {
  it("collects folders and pictures at any depth", () => {
    const inside = everythingInside(GALLERY_TREE, 2);

    expect(ids(inside.folders)).toEqual([4, 5, 6]);
    expect(ids(inside.images)).toEqual([11, 12, 13]);
  });
});

describe("describeContents", () => {
  it("counts folders and pictures, leaving out what isn't there", () => {
    expect(describeContents(folderContents(GALLERY_TREE, null))).toBe("3 folders · 1 picture");
    expect(describeContents(folderContents(GALLERY_TREE, 6))).toBe("1 picture");
    expect(describeContents(folderContents(GALLERY_TREE, 1))).toBe("Empty");
  });
});

describe("folderOptions", () => {
  it("names every folder by its path, in tree order", () => {
    expect(folderOptions(GALLERY_TREE.folders).map((option) => option.label)).toEqual([
      "Super admin",
      "Tenant",
      "Tenant / Staff",
      "Tenant / Staff / Shifts",
      "Tenant / Manager",
      "Regular users",
    ]);
  });

  it("leaves out the folder being moved and everything in it", () => {
    expect(folderOptions(GALLERY_TREE.folders, 2).map((option) => option.value)).toEqual(["1", "3"]);
  });
});

describe("pagePictures", () => {
  const picture = (name: string, width = 1600, height = 1000) => ({ ...media, url: `https://ik.imagekit.io/x/${name}.webp`, width, height });
  const at = (id: number, file: typeof media, folderId: number | null = null): GalleryImage => ({ ...image(id, folderId), image: file });
  const names = (files: readonly { url: string }[]) => files.map((file) => file.url.split("/").at(-1)?.replace(".webp", ""));
  const [a, b, c, d] = ["a", "b", "c", "d"].map((name) => picture(name));
  const nothing = { thumbnail: null, box_images: [], folders: [], images: [] };

  it("shows the folders first, then pictures, and a way to all of them", () => {
    const shown = pagePictures({ ...nothing, thumbnail: a, folders: [folder(1, "Web"), folder(2, "App")], images: [at(1, b), at(2, c, 1), at(3, d, 2)] });
    expect([names([shown.lead ?? a]), ids(shown.folders), names(shown.pictures)]).toEqual([["a"], [1, 2], ["b"]]);
    expect([shown.more, shown.total]).toEqual([true, 4]);
  });

  it("leaves the large one out of the small ones", () => {
    const shown = pagePictures({ ...nothing, thumbnail: a, images: [at(1, a), at(2, b), at(3, c), at(4, d)] });
    expect([names(shown.pictures), shown.more, shown.total]).toEqual([["b", "c", "d"], false, 4]);
  });

  it("shows three small ones at most", () => {
    const shown = pagePictures({ ...nothing, thumbnail: picture("e"), images: [at(1, a), at(2, b), at(3, c), at(4, d)] });
    expect([names(shown.pictures), shown.more, shown.total]).toEqual([["a", "b", "c"], true, 5]);
    // Those without room can still be looked at, after the others.
    expect(names(shown.set)).toEqual(["e", "a", "b", "c", "d"]);
  });

  it("leads with a landscape picture when there is no thumbnail, a ticked one first", () => {
    const upright = picture("up", 900, 1900);
    const gallery = { ...nothing, images: [at(1, upright), at(2, b), at(3, c)] };
    expect(names([pagePictures(gallery).lead ?? a])).toEqual(["b"]);
    expect(names([pagePictures({ ...gallery, box_images: [upright, c] }).lead ?? a])).toEqual(["c"]);
    expect(names([pagePictures({ ...nothing, images: [at(1, upright)] }).lead ?? a])).toEqual(["up"]);
  });

  it("counts a file once, however often it is there", () => {
    const shown = pagePictures({ ...nothing, thumbnail: a, images: [at(1, b), at(2, { ...b }), at(3, a)] });
    expect([names(shown.pictures), shown.total]).toEqual([["b"], 2]);
  });

  it("has nothing to show for a project without pictures", () => {
    expect(pagePictures(nothing)).toEqual({ lead: null, folders: [], pictures: [], set: [], total: 0, more: false });
  });
});

describe("gallery addresses", () => {
  it("has one page per folder, the gallery itself without an id", () => {
    expect([galleryHref("dorm", null), galleryHref("dorm", 4)]).toEqual(["/projects/dorm/gallery", "/projects/dorm/gallery/4"]);
    expect([adminGalleryHref(7, null), adminGalleryHref(7, 4)]).toEqual(["/admin/projects/7/gallery", "/admin/projects/7/gallery/4"]);
  });
});
