import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ANA, ANA_AT_HOME, json, mockApi, NOT_LOGGED_IN, renderApp } from "./test/renderApp";

describe("App", () => {
  it("sends whoever is not logged in to Entrar", async () => {
    mockApi({ "GET /api/session/": NOT_LOGGED_IN });

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });

  it("keeps the session after a reload: a logged-in person goes straight home", async () => {
    mockApi({ "GET /api/session/": () => json(ANA) });

    renderApp("/entrar");

    expect(await screen.findByRole("heading", { name: "Olá, Ana." })).toBeInTheDocument();
  });

  it("sends unknown addresses home", async () => {
    mockApi({ "GET /api/session/": () => json(ANA_AT_HOME) });

    renderApp("/nao-existe");

    expect(await screen.findByRole("heading", { name: "Casa das Flores" })).toBeInTheDocument();
  });

  it.each(["/", "/casa"])("sends whoever has no household from %s to Boas-vindas", async (path) => {
    mockApi({ "GET /api/session/": () => json(ANA) });

    renderApp(path);

    expect(await screen.findByRole("heading", { name: "Criar casa" })).toBeInTheDocument();
  });

  it("sends whoever already has a household from Boas-vindas home", async () => {
    mockApi({ "GET /api/session/": () => json(ANA_AT_HOME) });

    renderApp("/boas-vindas");

    expect(await screen.findByRole("heading", { name: "Casa das Flores" })).toBeInTheDocument();
  });

  it("shows that it is checking the session before the answer arrives", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => undefined)));

    renderApp("/");

    expect(screen.getByRole("status")).toHaveTextContent("Conferindo sua sessão…");
    expect(screen.queryByRole("heading", { name: "Entrar" })).not.toBeInTheDocument();
  });

  it("explains when the server cannot be reached and tries again on request", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fetchMock.mockResolvedValueOnce(json(ANA));
    vi.stubGlobal("fetch", fetchMock);
    renderApp("/");

    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("heading", { name: "Olá, Ana." })).toBeInTheDocument();
  });

  it("shows the checking state again while retrying", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fetchMock.mockReturnValueOnce(new Promise(() => undefined));
    vi.stubGlobal("fetch", fetchMock);
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Conferindo sua sessão…");
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).not.toBeInTheDocument();
  });
});
