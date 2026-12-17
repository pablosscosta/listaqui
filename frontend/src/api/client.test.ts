import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiRead, apiRequest, describeError, NetworkError, readCookie } from "./client";

describe("readCookie", () => {
  afterEach(() => {
    document.cookie = "csrftoken=; max-age=0";
  });

  it("finds a cookie among others and decodes it", () => {
    document.cookie = "outro=1";
    document.cookie = "csrftoken=a%20b";

    expect(readCookie("csrftoken")).toBe("a b");
    expect(readCookie("nao-existe")).toBeNull();
  });
});

describe("apiRequest", () => {
  it("does not send the CSRF header on reads", async () => {
    document.cookie = "csrftoken=token";
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/api/session/");

    expect(fetchMock.mock.calls[0]?.[1]?.headers).not.toHaveProperty("X-CSRFToken");
    document.cookie = "csrftoken=; max-age=0";
  });

  it("sends writes without a token when there is no cookie, leaving the 403 to the server", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/api/session/", { method: "DELETE" })).resolves.toBeNull();
    expect(fetchMock.mock.calls[0]?.[1]?.headers).not.toHaveProperty("X-CSRFToken");
  });

  it("turns the standard error format into an ApiError", async () => {
    const body = {
      error: { code: "CONFLICT", message: "A Ana já ficou com esse item.", details: {} },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 409 })),
    );

    const error = await apiRequest("/api/x/").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: "CONFLICT",
      message: "A Ana já ficou com esse item.",
    });
  });

  it("rejects a successful answer that is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>Wi-Fi do mercado</html>", { status: 200 })),
    );

    await expect(apiRequest("/api/session/")).rejects.toMatchObject({
      message: "O servidor não respondeu como esperado. Tente de novo.",
    });
  });

  it("turns a network failure into a NetworkError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(apiRequest("/api/x/")).rejects.toBeInstanceOf(NetworkError);
  });
});

describe("apiRead", () => {
  const answer = (headers: Record<string, string> = {}) =>
    new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...headers },
    });

  it("says when the answer is the service worker's copy", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer({ "X-Listaqui-From-Cache": "1" })));

    await expect(apiRead("/api/items/")).resolves.toEqual({ data: { ok: true }, fromCache: true });
  });

  it("says when the answer came from the network", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer()));

    await expect(apiRead("/api/items/")).resolves.toEqual({ data: { ok: true }, fromCache: false });
  });
});

describe("describeError", () => {
  it("has nothing to show without an error", () => {
    expect(describeError(null)).toEqual({ general: null, fields: {} });
  });

  it("has a generic message for errors it does not know", () => {
    expect(describeError(new Error("boom")).general).toBe(
      "O servidor não respondeu como esperado. Tente de novo.",
    );
  });
});
