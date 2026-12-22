import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { opensTheApp } from "./navigation";

describe("opensTheApp", () => {
  it.each([
    "/",
    "/entrar",
    "/criar-conta",
    "/boas-vindas",
    "/casa",
    "/conta",
    "/conta-excluida",
    "/convite/abc",
    "/casa/",
  ])("opens the app at %s", (path) => {
    expect(opensTheApp(path)).toBe(true);
  });

  it.each([
    "/sobre/",
    "/sobre",
    "/privacidade/",
    "/privacidade",
    "/api/items/",
    "/admin/",
    "/static/demo/demo.mp4",
    "/sw.js",
    "/manifest.webmanifest",
    // The admin path comes from DJANGO_ADMIN_PATH and is not in the public sw.js (issue #28).
    "/painel-xyz/",
    "/painel-xyz/login/",
    "/sobre/outra",
    "/convite/",
    "/convite/abc/extra",
  ])("leaves %s to the server", (path) => {
    expect(opensTheApp(path)).toBe(false);
  });
});

describe("the app's routes", () => {
  const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf-8");
  const routes = [...app.matchAll(/<Route\s+path="(\/[^"]*)"/g)].map((match) => match[1] ?? "");
  // Every route with a path except "*", which only redirects to "/".
  const routesWithAPath = app.match(/<Route\s[^>]*\bpath=(?!"\*")/g) ?? [];

  it.each(routes)("%s opens with no signal", (route) => {
    expect(opensTheApp(route.replace(/:\w+/g, "abc"))).toBe(true);
  });

  it("are all read from App.tsx", () => {
    // A route written another way (single quotes, a relative path) would escape the check above.
    expect(routes.length).toBeGreaterThan(0);
    expect(routes).toHaveLength(routesWithAPath.length);
  });
});
