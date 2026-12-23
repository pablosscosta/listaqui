import { describe, expect, it } from "vitest";

import { FEEDBACK_EMAIL, FEEDBACK_MAILTO } from "./feedback";

describe("feedback channel", () => {
  it("opens an e-mail to the feedback address with the subject filled in", () => {
    const url = new URL(FEEDBACK_MAILTO);

    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe(FEEDBACK_EMAIL);
    expect(url.searchParams.get("subject")).toBe("Listaqui: sugestão ou problema");
  });
});
