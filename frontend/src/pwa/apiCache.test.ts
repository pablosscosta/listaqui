import { afterEach, describe, expect, it, vi } from "vitest";

import {
  API_CACHE,
  cameFromCache,
  clearApiCache,
  FROM_CACHE_HEADER,
  isCachedApiRead,
  markFromCache,
} from "./apiCache";

const ORIGIN = "https://listaqui.exemplo.com";
const at = (path: string) => new URL(path, ORIGIN);

describe("isCachedApiRead", () => {
  it.each(["/api/session/", "/api/items/", "/api/items/?page=2"])("keeps GET %s", (path) => {
    expect(isCachedApiRead(at(path), "GET", ORIGIN)).toBe(true);
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])("never keeps a %s", (method) => {
    expect(isCachedApiRead(at("/api/items/"), method, ORIGIN)).toBe(false);
  });

  it.each(["/api/households/7/", "/api/items/3/", "/api/health/", "/"])(
    "does not keep GET %s",
    (path) => {
      expect(isCachedApiRead(at(path), "GET", ORIGIN)).toBe(false);
    },
  );

  it("does not keep a read of another origin", () => {
    expect(isCachedApiRead(new URL("https://outro.exemplo.com/api/items/"), "GET", ORIGIN)).toBe(
      false,
    );
  });
});

describe("markFromCache", () => {
  it("keeps the stored answer and says it came from the cache", async () => {
    const stored = new Response(JSON.stringify({ results: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

    const marked = markFromCache(stored);

    expect(marked.status).toBe(200);
    expect(marked.headers.get("Content-Type")).toBe("application/json");
    expect(marked.headers.get(FROM_CACHE_HEADER)).toBe("1");
    expect(cameFromCache(marked)).toBe(true);
    expect(await marked.json()).toEqual({ results: [] });
  });

  it("does not take a plain answer for a copy", () => {
    expect(cameFromCache(new Response("{}"))).toBe(false);
  });
});

describe("clearApiCache", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("deletes the stored copy of the API reads", async () => {
    const deleteCache = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: deleteCache });

    await clearApiCache();

    expect(deleteCache).toHaveBeenCalledWith(API_CACHE);
  });

  it("logs a storage failure instead of stopping the caller", async () => {
    const failure = new DOMException("Sem acesso.", "SecurityError");
    vi.stubGlobal("caches", { delete: vi.fn().mockRejectedValue(failure) });
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(clearApiCache()).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledWith("Não deu para apagar a cópia guardada da lista.", failure);
  });

  it("does nothing where the browser has no Cache Storage", async () => {
    await expect(clearApiCache()).resolves.toBeUndefined();
  });
});
