import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANA_AT_HOME, HOUSEHOLD, json, mockApi, renderApp } from "../test/renderApp";

const LINK = `${window.location.origin}/convite/convite-123`;

function mockHousehold(extra: Record<string, () => Response | Promise<Response>> = {}) {
  return mockApi({
    "GET /api/session/": () => json(ANA_AT_HOME),
    "GET /api/households/7/": () => json(HOUSEHOLD),
    ...extra,
  });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "share");
});

describe("HouseholdPage", () => {
  it("lists the members and marks the person using the app", async () => {
    mockHousehold();
    renderApp("/casa");

    const members = await screen.findByRole("list");
    expect(
      within(members)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Ana (você)", "Bia"]);
  });

  it("shows the invite link and copies it", async () => {
    const user = userEvent.setup();
    mockHousehold();
    renderApp("/casa");

    const field = await screen.findByLabelText("Link de convite");
    expect(field).toHaveValue(LINK);
    expect(field).toHaveAccessibleDescription("Quem abrir este link entra na casa.");
    await user.click(screen.getByRole("button", { name: "Copiar link" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Link copiado.");
    expect(await navigator.clipboard.readText()).toBe(LINK);
  });

  it("explains when the link cannot be copied", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("not allowed"));
    mockHousehold();
    renderApp("/casa");

    await user.click(await screen.findByRole("button", { name: "Copiar link" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Não deu para copiar. Toque no link, selecione e copie.",
    );
  });

  it("hides Compartilhar where the browser cannot share", async () => {
    mockHousehold();
    renderApp("/casa");

    await screen.findByRole("button", { name: "Copiar link" });

    expect(screen.queryByRole("button", { name: "Compartilhar" })).not.toBeInTheDocument();
  });

  it("shares the link where the browser can", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    mockHousehold();
    renderApp("/casa");

    await userEvent.click(await screen.findByRole("button", { name: "Compartilhar" }));

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: LINK }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("stays quiet when the person closes the share sheet", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("cancelado", "AbortError"));
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    mockHousehold();
    renderApp("/casa");

    await userEvent.click(await screen.findByRole("button", { name: "Compartilhar" }));

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("explains when sharing fails", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("falhou", "NotAllowedError"));
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    mockHousehold();
    renderApp("/casa");

    await userEvent.click(await screen.findByRole("button", { name: "Compartilhar" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Não deu para compartilhar. Use Copiar link.",
    );
  });

  it("generates a new invite and says the old link stopped working", async () => {
    const fetchMock = mockHousehold({
      "POST /api/households/7/invite/": () =>
        json({ ...HOUSEHOLD, invite_token: "convite-novo" }, 201),
    });
    renderApp("/casa");

    await userEvent.click(await screen.findByRole("button", { name: "Gerar novo convite" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Link novo gerado. O anterior não funciona mais.",
    );
    expect(screen.getByLabelText("Link de convite")).toHaveValue(
      `${window.location.origin}/convite/convite-novo`,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/households/7/invite/",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("explains when a new invite cannot be generated", async () => {
    mockHousehold({
      "POST /api/households/7/invite/": () => Promise.reject(new TypeError("Failed to fetch")),
    });
    renderApp("/casa");

    await userEvent.click(await screen.findByRole("button", { name: "Gerar novo convite" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
  });

  it("shows that it is loading, then explains a failure and tries again", async () => {
    let calls = 0;
    mockApi({
      "GET /api/session/": () => json(ANA_AT_HOME),
      "GET /api/households/7/": () =>
        calls++ === 0 ? Promise.reject(new TypeError("Failed to fetch")) : json(HOUSEHOLD),
    });
    renderApp("/casa");

    expect(await screen.findByText("Carregando a casa…")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("heading", { name: "Membros" })).toBeInTheDocument();
  });

  it("goes back home", async () => {
    mockHousehold();
    renderApp("/casa");

    await userEvent.click(await screen.findByRole("link", { name: "Voltar" }));

    expect(await screen.findByRole("link", { name: "Membros e convite" })).toBeInTheDocument();
  });
});
