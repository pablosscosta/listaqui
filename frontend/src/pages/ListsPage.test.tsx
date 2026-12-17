import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Item } from "../api/items";
import {
  ANA_AT_HOME,
  apiError,
  HOUSEHOLD,
  json,
  mockApi,
  NOT_LOGGED_IN,
  renderApp,
} from "../test/renderApp";

const ANA = { id: 1, display_name: "Ana" };

function item(id: number, name: string, list: Item["list"], note = ""): Item {
  return {
    id,
    list,
    name,
    note,
    status: "pending",
    claimed_by: null,
    created_by: ANA,
    created_at: "2026-12-17T10:00:00Z",
    updated_at: "2026-12-17T10:00:00Z",
  };
}

const CAFE = item(3, "Café", "urgent", "a de 500 g");
const PAO = item(2, "Pão", "urgent");
const ARROZ = item(1, "Arroz", "monthly");

const page = (results: Item[], next: string | null = null) =>
  json({ count: results.length, next, previous: null, results });

type Routes = Record<string, () => Response | Promise<Response>>;

/** A household whose list the test can change between requests. */
function mockLists(initial: Item[], extra: Routes = {}) {
  const state = { items: initial };
  const fetchMock = mockApi({
    "GET /api/session/": () => json(ANA_AT_HOME),
    "GET /api/items/": () => page(state.items),
    ...extra,
  });
  return { state, fetchMock };
}

function bodyOf(fetchMock: ReturnType<typeof mockApi>, key: string): unknown {
  const call = fetchMock.mock.calls.find(
    ([input, init]) => `${init?.method ?? "GET"} ${String(input)}` === key,
  );
  return call?.[1]?.body ? JSON.parse(String(call[1].body)) : undefined;
}

function tab(name: string) {
  return screen.getByRole("tab", { name: new RegExp(`^${name}`) });
}

function shownNames() {
  return within(screen.getByRole("tabpanel"))
    .queryAllByRole("listitem")
    .map((row) => row.textContent);
}

async function openItem(name: string) {
  await userEvent.click(await screen.findByRole("button", { name: new RegExp(`^${name}`) }));
  return screen.getByRole("dialog", { name });
}

describe("ListsPage: lists", () => {
  it("starts a new household with both lists empty", async () => {
    mockLists([]);
    renderApp("/");

    expect(await screen.findByText("Nada urgente por aqui.")).toBeInTheDocument();
    expect(tab("Urgentes")).toHaveAccessibleName("Urgentes, 0 itens");
    expect(tab("Urgentes")).toHaveAttribute("aria-selected", "true");
    expect(tab("Mensal")).toHaveAccessibleName("Mensal, 0 itens");

    await userEvent.click(tab("Mensal"));

    expect(screen.getByText("A lista mensal está vazia.")).toBeInTheDocument();
    expect(screen.getByLabelText("Adicionar em Mensal")).toBeInTheDocument();
  });

  it("splits the items by list, with counters and notes", async () => {
    mockLists([CAFE, PAO, ARROZ]);
    renderApp("/");

    await screen.findByText("Pão");
    expect(tab("Urgentes")).toHaveAccessibleName("Urgentes, 2 itens");
    expect(tab("Mensal")).toHaveAccessibleName("Mensal, 1 item");
    expect(shownNames()).toEqual(["Caféa de 500 g", "Pão"]);

    await userEvent.click(tab("Mensal"));

    expect(shownNames()).toEqual(["Arroz"]);
  });

  it("switches tabs with the arrow keys", async () => {
    mockLists([ARROZ]);
    renderApp("/");
    await screen.findByText("Nada urgente por aqui.");

    tab("Urgentes").focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(tab("Mensal")).toHaveFocus();
    expect(tab("Mensal")).toHaveAttribute("aria-selected", "true");
  });

  it("reads every page of a long list", async () => {
    mockApi({
      "GET /api/session/": () => json(ANA_AT_HOME),
      "GET /api/items/": () => page([CAFE], "http://localhost:8000/api/items/?page=2"),
      "GET /api/items/?page=2": () => page([CAFE, PAO]), // Café pushed down by a new item.
    });
    renderApp("/");

    await screen.findByText("Pão");
    expect(shownNames()).toEqual(["Caféa de 500 g", "Pão"]);
  });

  it("says it is loading", async () => {
    mockLists([], { "GET /api/items/": () => new Promise<Response>(() => undefined) });
    renderApp("/");

    expect(await screen.findByText("Carregando as listas…")).toBeInTheDocument();
  });

  it("explains a failure and tries again", async () => {
    let fail = true;
    mockLists([], {
      "GET /api/items/": () => {
        if (fail) {
          fail = false;
          throw new TypeError("Failed to fetch");
        }
        return page([CAFE]);
      },
    });
    renderApp("/");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não deu para carregar as listas. Sem conexão com o servidor.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByText("Café")).toBeInTheDocument();
  });

  it("leads to the household members and invite", async () => {
    mockLists([], { "GET /api/households/7/": () => json(HOUSEHOLD) });
    renderApp("/");

    await userEvent.click(await screen.findByRole("link", { name: "Casa" }));

    expect(await screen.findByRole("heading", { name: "Membros" })).toBeInTheDocument();
  });
});

describe("ListsPage: adding", () => {
  it("adds to the open list and keeps the field ready for the next item", async () => {
    const user = userEvent.setup();
    const { state, fetchMock } = mockLists([ARROZ], {
      "POST /api/items/": () => {
        state.items = [CAFE, ...state.items];
        return json(CAFE, 201);
      },
    });
    renderApp("/");

    const field = await screen.findByLabelText("Adicionar em Urgentes");
    await user.type(field, "Café");
    await user.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(await screen.findByText("Café")).toBeInTheDocument();
    expect(bodyOf(fetchMock, "POST /api/items/")).toEqual({ list: "urgent", name: "Café" });
    expect(field).toHaveValue("");
    expect(field).toHaveFocus();
    expect(tab("Urgentes")).toHaveAccessibleName("Urgentes, 1 item");
  });

  it("warns under the field when the item is already in the list", async () => {
    const user = userEvent.setup();
    mockLists([CAFE], {
      "POST /api/items/": () => apiError(409, "CONFLICT", "Café já está na lista."),
    });
    renderApp("/");

    const field = await screen.findByLabelText("Adicionar em Urgentes");
    await user.type(field, "café{Enter}");

    await waitFor(() => expect(field).toHaveAccessibleDescription("Café já está na lista."));
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveValue("café");

    await user.type(field, "!");
    expect(field).not.toHaveAttribute("aria-invalid");
  });

  it("shows the server's message for an invalid name", async () => {
    mockLists([], {
      "POST /api/items/": () =>
        apiError(400, "VALIDATION_ERROR", "Confira os dados enviados.", {
          name: ["Este campo não pode ser em branco."],
        }),
    });
    renderApp("/");

    const field = await screen.findByLabelText("Adicionar em Urgentes");
    await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));

    await waitFor(() =>
      expect(field).toHaveAccessibleDescription("Este campo não pode ser em branco."),
    );
  });

  it("explains when adding fails without connection", async () => {
    mockLists([], {
      "POST /api/items/": () => {
        throw new TypeError("Failed to fetch");
      },
    });
    renderApp("/");

    await userEvent.type(await screen.findByLabelText("Adicionar em Urgentes"), "Café{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
  });
});

describe("ListsPage: item panel", () => {
  it("saves a new name and note", async () => {
    const user = userEvent.setup();
    const { state, fetchMock } = mockLists([CAFE], {
      "PATCH /api/items/3/": () => {
        state.items = [{ ...CAFE, name: "Café em pó", note: "" }];
        return json(state.items[0]);
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    const name = within(panel).getByLabelText("Nome");
    expect(name).toHaveFocus();
    expect(name).toHaveValue("Café");
    expect(within(panel).getByLabelText(/Observação/)).toHaveValue("a de 500 g");
    await user.clear(name);
    await user.type(name, "Café em pó");
    await user.clear(within(panel).getByLabelText(/Observação/));
    await user.click(within(panel).getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(bodyOf(fetchMock, "PATCH /api/items/3/")).toEqual({ name: "Café em pó", note: "" });
    expect(shownNames()).toEqual(["Café em pó"]);
  });

  it("moves the item to the other list", async () => {
    const { state, fetchMock } = mockLists([CAFE, ARROZ], {
      "PATCH /api/items/3/": () => {
        state.items = [{ ...CAFE, list: "monthly" }, ARROZ];
        return json(state.items[0]);
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Mover para Mensal" }));

    const moved = await screen.findByText("Café foi para Mensal.");
    expect(moved).toHaveAttribute("role", "status");
    expect(moved).toHaveFocus();
    expect(bodyOf(fetchMock, "PATCH /api/items/3/")).toEqual({ list: "monthly" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(tab("Urgentes")).toHaveAccessibleName("Urgentes, 0 itens");
    expect(tab("Mensal")).toHaveAccessibleName("Mensal, 2 itens");
  });

  it("keeps the item when the other list already has it", async () => {
    mockLists([CAFE], {
      "PATCH /api/items/3/": () => apiError(409, "CONFLICT", "Café já está na lista."),
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Mover para Mensal" }));

    expect(await within(panel).findByRole("alert")).toHaveTextContent("Café já está na lista.");
    expect(within(panel).getByLabelText("Nome")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("shows field errors from the server", async () => {
    mockLists([CAFE], {
      "PATCH /api/items/3/": () =>
        apiError(400, "VALIDATION_ERROR", "Confira os dados enviados.", {
          note: ["Certifique-se de que este campo não tenha mais de 200 caracteres."],
        }),
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(within(panel).getByLabelText(/Observação/)).toHaveAttribute("aria-invalid", "true"),
    );
  });

  it("explains a network failure inside the panel", async () => {
    mockLists([CAFE], {
      "DELETE /api/items/3/": () => {
        throw new TypeError("Failed to fetch");
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Remover item" }));
    await userEvent.click(within(panel).getByRole("button", { name: "Sim, remover" }));

    expect(await within(panel).findByRole("alert")).toHaveTextContent(
      "Sem conexão com o servidor.",
    );
  });

  it("removes the item", async () => {
    const { state } = mockLists([CAFE, PAO], {
      "DELETE /api/items/3/": () => {
        state.items = [PAO];
        return new Response(null, { status: 204 });
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Remover item" }));
    expect(within(panel).getByText("Remover Café da lista?")).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("button", { name: "Sim, remover" }));

    expect(await screen.findByText("Café foi removido.")).toHaveFocus();
    expect(shownNames()).toEqual(["Pão"]);
  });

  it("closes and reloads when someone else already removed the item", async () => {
    const { state } = mockLists([CAFE], {
      "PATCH /api/items/3/": () => {
        state.items = [];
        return apiError(404, "NOT_FOUND", "Este item não está mais na lista.");
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Este item não está mais na lista.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(shownNames()).toEqual([]));
  });

  it("asks before removing and keeps the item when cancelled", async () => {
    const { fetchMock } = mockLists([CAFE]);
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Remover item" }));

    expect(within(panel).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await userEvent.click(within(panel).getByRole("button", { name: "Cancelar" }));

    expect(within(panel).queryByText("Remover Café da lista?")).not.toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Remover item" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/items/3/",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("closes without saving", async () => {
    const { fetchMock } = mockLists([CAFE]);
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.type(within(panel).getByLabelText("Nome"), " solúvel");
    await userEvent.click(within(panel).getByRole("button", { name: "Fechar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith("/api/items/3/", expect.anything());
  });
});

describe("ListsPage: logging out", () => {
  it("logs out on the server and goes back to Entrar", async () => {
    const { fetchMock } = mockLists([], {
      "DELETE /api/session/": () => new Response(null, { status: 204 }),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/session/",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("stays logged in and explains when logging out fails", async () => {
    mockLists([], {
      "DELETE /api/session/": () =>
        apiError(403, "PERMISSION_DENIED", "Recarregue a página e tente de novo."),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Recarregue a página e tente de novo.",
    );
    expect(screen.getByRole("heading", { name: "Casa das Flores" })).toBeInTheDocument();
  });

  it("goes to Entrar when the session had already ended on the server", async () => {
    mockLists([], { "DELETE /api/session/": NOT_LOGGED_IN });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  });

  it("disables the button while logging out", async () => {
    mockLists([], { "DELETE /api/session/": () => new Promise<Response>(() => undefined) });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(screen.getByRole("button", { name: "Saindo…" })).toBeDisabled();
  });
});
