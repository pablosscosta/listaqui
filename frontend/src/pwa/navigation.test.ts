import { describe, expect, it } from "vitest";

import { opensTheApp } from "./navigation";

describe("opensTheApp", () => {
  it.each(["/", "/entrar", "/criar-conta", "/casa", "/convite/abc", "/sobre/outra"])(
    "opens the app at %s",
    (path) => {
      expect(opensTheApp(path)).toBe(true);
    },
  );

  it.each([
    "/sobre/",
    "/sobre",
    "/api/items/",
    "/admin/",
    "/static/demo/demo.mp4",
    "/sw.js",
    "/manifest.webmanifest",
  ])("leaves %s to the server", (path) => {
    expect(opensTheApp(path)).toBe(false);
  });
});
