import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_CACHE, FROM_CACHE_HEADER } from "../pwa/apiCache";
import { CAFE, mockLists, openItem, PAO, page } from "../test/lists";
import { ANA_AT_HOME, json, NOT_LOGGED_IN, renderApp } from "../test/renderApp";

const OFFLINE_NOTICE = "Sem conexão: mostrando a última versão.";
const NOT_SAVED = "Sem conexão: a mudança não foi salva.";

const noSignal = () => Promise.reject(new TypeError("Failed to fetch"));

/** What the service worker answers when the network failed: the stored copy, marked. */
function fromCache(response: Response): Response {
  response.headers.set(FROM_CACHE_HEADER, "1");
  return response;
}

function offlineNotice() {
  return screen.queryByText(OFFLINE_NOTICE);
}

/** Comes back to the app, which reads the list again (ADR 0006). */
function comeBack() {
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
}

afterEach(() => {
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

describe("ListsPage: reading with no signal", () => {
  it("shows the last copy of the list with the notice", async () => {
    mockLists([], {
      "GET /api/session/": () => fromCache(json(ANA_AT_HOME)),
      "GET /api/items/": () => fromCache(page([CAFE, PAO])),
    });
    renderApp("/");

    expect(await screen.findByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(screen.getByText("Café")).toBeInTheDocument();
    expect(screen.getByText("Pão")).toBeInTheDocument();
  });

  it("shows no notice when the list came from the network", async () => {
    mockLists([CAFE]);
    renderApp("/");

    await screen.findByText("Café");
    expect(offlineNotice()).not.toBeInTheDocument();
  });

  it("keeps the list on screen when a later read fails, with the notice instead of an error", async () => {
    let signal = true;
    mockLists([], {
      "GET /api/items/": () => (signal ? page([CAFE]) : noSignal()),
    });
    renderApp("/");
    await screen.findByText("Café");

    signal = false;
    comeBack();

    expect(await screen.findByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(screen.getByText("Café")).toBeInTheDocument();
    expect(screen.queryByText(/Não deu para carregar as listas/)).not.toBeInTheDocument();
  });

  it("hides the notice when the signal comes back", async () => {
    let signal = false;
    mockLists([], {
      "GET /api/items/": () => (signal ? page([CAFE, PAO]) : fromCache(page([CAFE]))),
    });
    renderApp("/");
    await screen.findByText(OFFLINE_NOTICE);

    signal = true;
    comeBack();

    expect(await screen.findByText("Pão")).toBeInTheDocument();
    expect(offlineNotice()).not.toBeInTheDocument();
  });

  it("reads the list even while the browser says it is offline", async () => {
    onlineManager.setOnline(false);
    mockLists([], {
      "GET /api/session/": () => fromCache(json(ANA_AT_HOME)),
      "GET /api/items/": () => fromCache(page([CAFE])),
    });
    renderApp("/");

    expect(await screen.findByText("Café")).toBeInTheDocument();
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
  });

  it("explains when there is no copy of the list yet", async () => {
    mockLists([], { "GET /api/items/": noSignal });
    renderApp("/");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não deu para carregar as listas. Sem conexão com o servidor.",
    );
    expect(offlineNotice()).not.toBeInTheDocument();
  });
});

describe("ListsPage: changes with no signal", () => {
  beforeEach(() => {
    // The browser knows it is offline: by default TanStack Query would pause the change.
    onlineManager.setOnline(false);
  });

  it("says the item was not added and keeps what was typed", async () => {
    mockLists([CAFE], { "POST /api/items/": noSignal });
    renderApp("/");

    const field = await screen.findByLabelText("Adicionar em Urgentes");
    await userEvent.type(field, "Leite{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(NOT_SAVED);
    expect(field).toHaveValue("Leite");
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled();
  });

  it("says Eu compro was not saved and lets the person try again", async () => {
    mockLists([CAFE], { "PUT /api/items/3/claim/": noSignal });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Eu compro Café" }));

    expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eu compro Café" })).toBeEnabled();
  });

  it("says a change in the panel was not saved", async () => {
    mockLists([CAFE], { "PATCH /api/items/3/": noSignal });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Mover para Mensal" }));

    expect(await within(panel).findByText(NOT_SAVED)).toBeInTheDocument();
  });
});

describe("ListsPage: logging out and the stored copy", () => {
  it("deletes the stored copy after logging out", async () => {
    const deleteCache = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: deleteCache });
    mockLists([], { "DELETE /api/session/": () => new Response(null, { status: 204 }) });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(deleteCache).toHaveBeenCalledWith(API_CACHE);
  });

  it("keeps the copy and the session when logging out fails with no signal", async () => {
    const deleteCache = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: deleteCache });
    mockLists([], { "DELETE /api/session/": noSignal });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
    await waitFor(() => expect(screen.getByRole("button", { name: "Sair" })).toBeEnabled());
    expect(deleteCache).not.toHaveBeenCalled();
  });

  it("deletes the copy when the server says the session has ended", async () => {
    const deleteCache = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: deleteCache });
    mockLists([], { "GET /api/session/": NOT_LOGGED_IN });
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(deleteCache).toHaveBeenCalledWith(API_CACHE);
  });

  it("starts a login with no copy of a previous session", async () => {
    const deleteCache = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: deleteCache });
    let loggedIn = false;
    mockLists([CAFE], {
      "GET /api/session/": () => (loggedIn ? json(ANA_AT_HOME) : NOT_LOGGED_IN()),
      "POST /api/session/": () => {
        loggedIn = true;
        return json(ANA_AT_HOME);
      },
    });
    renderApp("/entrar");
    await screen.findByRole("heading", { name: "Entrar" });
    deleteCache.mockClear();

    await userEvent.type(screen.getByLabelText("E-mail"), "ana@exemplo.com");
    await userEvent.type(screen.getByLabelText("Senha"), "senha-de-teste");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Café")).toBeInTheDocument();
    expect(deleteCache).toHaveBeenCalledWith(API_CACHE);
  });
});
