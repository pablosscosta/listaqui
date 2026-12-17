import { describe, expect, it } from "vitest";

import indexHtml from "../index.html?raw";

// The image Django serves at /static/og-image.png, read as a data URL to check it exists and its size.
const publicImages = import.meta.glob<string>("../public/static/*.png", {
  eager: true,
  query: "?inline",
  import: "default",
});

const SITE = "https://pablosscosta.pythonanywhere.com";
const page = new DOMParser().parseFromString(indexHtml, "text/html");

function meta(attribute: "name" | "property", key: string): string | null {
  return page.querySelector(`meta[${attribute}="${key}"]`)?.getAttribute("content") ?? null;
}

/** Width and height from the PNG header (IHDR, right after the 8-byte signature). */
function pngSize(dataUrl: string): { width: number; height: number } {
  const bytes = Uint8Array.from(atob(dataUrl.split(",")[1] ?? ""), (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

describe("link preview", () => {
  it("says the same as the page description", () => {
    expect(meta("property", "og:title")).toBe("Listaqui");
    expect(meta("property", "og:description")).toBe(meta("name", "description"));
    expect(meta("name", "twitter:card")).toBe("summary_large_image");
  });

  it("points crawlers at absolute URLs of the published site", () => {
    expect(meta("property", "og:url")).toBe(`${SITE}/`);
    expect(meta("property", "og:image")).toBe(`${SITE}/static/og-image.png`);
    expect(meta("property", "og:image:alt")).not.toBe("");
  });

  it("uses an image that exists, with the size it declares", () => {
    const image = publicImages["../public/static/og-image.png"];
    expect(image).toBeDefined();
    expect(pngSize(image ?? "")).toEqual({
      width: Number(meta("property", "og:image:width")),
      height: Number(meta("property", "og:image:height")),
    });
  });
});
