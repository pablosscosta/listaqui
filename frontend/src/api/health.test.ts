import { describe, expect, it, vi } from "vitest";

import { fetchServerStatus } from "./health";

describe("fetchServerStatus", () => {
  it("rethrows aborts so unmounted components are not updated", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError")));

    await expect(fetchServerStatus()).rejects.toThrow("aborted");
  });
});
