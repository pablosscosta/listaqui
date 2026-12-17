import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Item } from "../api/items";
import { REFRESH_INTERVAL_MS } from "../items/queries";
import { ANA, CAFE, mockLists, openItem, PAO, shownNames, tab } from "../test/lists";
import { apiError, json, renderApp } from "../test/renderApp";

const BIA = { id: 2, display_name: "Bia" };

const claimedBy = (base: Item, who: typeof ANA): Item => ({
  ...base,
  status: "claimed",
  claimed_by: who,
});

const purchasedBy = (base: Item, who: typeof ANA): Item => ({
  ...base,
  status: "purchased",
  claimed_by: who,
});

function row(name: string) {
  const rows = within(screen.getByRole("tabpanel")).getAllByRole("listitem");
  const found = rows.find((candidate) => within(candidate).queryByText(name));
  if (!found) {
    throw new Error(`Linha não encontrada: ${name}`);
  }
  return found;
}

function itemReads(fetchMock: ReturnType<typeof mockLists>["fetchMock"]) {
  return fetchMock.mock.calls.filter(([input, init]) => {
    return `${init?.method ?? "GET"} ${String(input)}` === "GET /api/items/";
  }).length;
}

describe("ListsPage: Eu compro", () => {
  it("claims a pending item and offers Comprei", async () => {
    const { state, fetchMock } = mockLists([CAFE], {
      "PUT /api/items/3/claim/": () => {
        state.items = [claimedBy(CAFE, ANA)];
        return json(state.items[0]);
      },
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Eu compro Café" }));

    expect(await screen.findByText("Você vai comprar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comprei Café" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Eu compro Café" })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/items/3/claim/", expect.anything());
    // The tapped button is gone; focus stays on the row, which now reads the new state.
    const cafe = screen.getByRole("button", { name: /^Café/ });
    await waitFor(() => expect(cafe).toHaveFocus());
    expect(cafe).toHaveAccessibleName(/Você vai comprar/);
  });

  it("explains a failure that brings no general message", async () => {
    mockLists([CAFE], {
      "PUT /api/items/3/claim/": () =>
        apiError(400, "VALIDATION_ERROR", "Confira os dados enviados.", { id: ["Inválido."] }),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Eu compro Café" }));

    expect(
      await screen.findByText("Não deu para concluir. Confira a lista e tente de novo."),
    ).toBeInTheDocument();
  });

  it("shows who will buy an item claimed by someone else, with no action", async () => {
    mockLists([claimedBy(CAFE, BIA)]);
    renderApp("/");

    const cafe = await screen.findByRole("button", { name: /^Café/ });
    expect(cafe).toHaveTextContent("Bia vai comprar");
    expect(within(row("Café")).getAllByRole("button")).toHaveLength(1);
  });

  it("explains who got the item first and shows it", async () => {
    const { state } = mockLists([CAFE], {
      "PUT /api/items/3/claim/": () => {
        state.items = [claimedBy(CAFE, BIA)]; // Bia tapped first on her phone.
        return apiError(409, "CONFLICT", "Bia já ficou com esse item.");
      },
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Eu compro Café" }));

    expect(await screen.findByText("Bia já ficou com esse item.")).toBeInTheDocument();
    expect(await screen.findByText("Bia vai comprar")).toBeInTheDocument();
  });

  it("explains when claiming fails without connection", async () => {
    mockLists([CAFE], {
      "PUT /api/items/3/claim/": () => Promise.reject(new TypeError("Failed to fetch")),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Eu compro Café" }));

    expect(await screen.findByText("Sem conexão: a mudança não foi salva.")).toBeInTheDocument();
  });
});

describe("ListsPage: Comprei", () => {
  it("strikes the purchased item, moves it to the end and stops counting it", async () => {
    const { state } = mockLists([claimedBy(CAFE, ANA), PAO], {
      "PUT /api/items/3/purchase/": () => {
        state.items = [purchasedBy(CAFE, ANA), PAO];
        return json(state.items[0]);
      },
    });
    renderApp("/");
    await screen.findByText("Você vai comprar");
    expect(tab("Urgentes")).toHaveAccessibleName("Urgentes, 2 itens");

    await userEvent.click(screen.getByRole("button", { name: "Comprei Café" }));

    expect(await screen.findByText("Você comprou")).toBeInTheDocument();
    expect(shownNames()).toEqual(["Pão", "Caféa de 500 g✓Você comprou"]);
    expect(tab("Urgentes")).toHaveAccessibleName("Urgentes, 1 item");
    expect(within(row("Café")).getAllByRole("button")).toHaveLength(1);
  });

  it("shows who bought an item", async () => {
    mockLists([purchasedBy(CAFE, BIA)]);
    renderApp("/");

    expect(await screen.findByText("Bia comprou")).toBeInTheDocument();
  });

  it("names someone else when the buyer's account is gone", async () => {
    mockLists([{ ...CAFE, status: "purchased", claimed_by: null }]);
    renderApp("/");

    expect(await screen.findByText("Outra pessoa comprou")).toBeInTheDocument();
  });
});

describe("ListsPage: item panel with Desistir and Comprei", () => {
  it("gives up from the panel and the item is pending again", async () => {
    const { state } = mockLists([claimedBy(CAFE, ANA)], {
      "DELETE /api/items/3/claim/": () => {
        state.items = [CAFE];
        return json(CAFE);
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    expect(within(panel).getByText("Você vai comprar")).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("button", { name: "Desistir" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "Eu compro Café" })).toBeInTheDocument();
  });

  it("marks it purchased from the panel", async () => {
    const { state } = mockLists([claimedBy(CAFE, ANA)], {
      "PUT /api/items/3/purchase/": () => {
        state.items = [purchasedBy(CAFE, ANA)];
        return json(state.items[0]);
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Comprei" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Você comprou")).toBeInTheDocument();
  });

  it("explains a conflict inside the panel", async () => {
    mockLists([claimedBy(CAFE, ANA)], {
      "PUT /api/items/3/purchase/": () =>
        apiError(409, "CONFLICT", "Esse item acabou de mudar. Confira a lista."),
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Comprei" }));

    expect(await within(panel).findByRole("alert")).toHaveTextContent(
      "Esse item acabou de mudar. Confira a lista.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("closes when someone else already removed the item", async () => {
    const { state } = mockLists([claimedBy(CAFE, ANA)], {
      "DELETE /api/items/3/claim/": () => {
        state.items = [];
        return apiError(404, "NOT_FOUND", "Este item não está mais na lista.");
      },
    });
    renderApp("/");

    const panel = await openItem("Café");
    await userEvent.click(within(panel).getByRole("button", { name: "Desistir" }));

    expect(await screen.findByText("Este item não está mais na lista.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows only the state for an item someone else claimed", async () => {
    mockLists([claimedBy(CAFE, BIA)]);
    renderApp("/");

    const panel = await openItem("Café");

    expect(within(panel).getByText("Bia vai comprar")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Desistir" })).not.toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Comprei" })).not.toBeInTheDocument();
  });
});

describe("ListsPage: Limpar comprados", () => {
  it("clears the purchased items of the open list", async () => {
    const { state, fetchMock } = mockLists([purchasedBy(CAFE, BIA), PAO], {
      "DELETE /api/items/purchased/?list=urgent": () => {
        state.items = [PAO];
        return json({ removed: 1 });
      },
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Limpar comprados (1)" }));

    expect(await screen.findByText("1 item comprado saiu da lista.")).toBeInTheDocument();
    await waitFor(() => expect(shownNames()).toEqual(["Pão"]));
    expect(screen.queryByRole("button", { name: /Limpar comprados/ })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/items/purchased/?list=urgent",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("counts in the plural when several items leave", async () => {
    const { state } = mockLists([purchasedBy(CAFE, BIA), purchasedBy(PAO, ANA)], {
      "DELETE /api/items/purchased/?list=urgent": () => {
        state.items = [];
        return json({ removed: 2 });
      },
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Limpar comprados (2)" }));

    expect(await screen.findByText("2 itens comprados saíram da lista.")).toBeInTheDocument();
  });

  it("is not offered when nothing was purchased", async () => {
    mockLists([CAFE]);
    renderApp("/");

    await screen.findByText("Café");
    expect(screen.queryByRole("button", { name: /Limpar comprados/ })).not.toBeInTheDocument();
  });

  it("explains when clearing fails", async () => {
    mockLists([purchasedBy(CAFE, BIA)], {
      "DELETE /api/items/purchased/?list=urgent": () =>
        Promise.reject(new TypeError("Failed to fetch")),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("button", { name: "Limpar comprados (1)" }));

    expect(await screen.findByText("Sem conexão: a mudança não foi salva.")).toBeInTheDocument();
  });
});

describe("ListsPage: staying in sync", () => {
  afterEach(() => {
    vi.useRealTimers();
    focusManager.setFocused(undefined);
  });

  it("reads the list again every 10 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { state, fetchMock } = mockLists([CAFE]);
    renderApp("/");
    await screen.findByRole("button", { name: "Eu compro Café" });
    expect(itemReads(fetchMock)).toBe(1);

    state.items = [claimedBy(CAFE, BIA)]; // Bia tapped "Eu compro" on her phone.
    await act(() => vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS));

    expect(await screen.findByText("Bia vai comprar")).toBeInTheDocument();
    expect(itemReads(fetchMock)).toBe(2);
  });

  it("reads the list again when the person comes back to the app", async () => {
    const { state, fetchMock } = mockLists([CAFE]);
    renderApp("/");
    await screen.findByRole("button", { name: "Eu compro Café" });

    state.items = [claimedBy(CAFE, BIA)];
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    expect(await screen.findByText("Bia vai comprar")).toBeInTheDocument();
    expect(itemReads(fetchMock)).toBe(2);
  });

  it("updates an open panel without losing what was typed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { state } = mockLists([CAFE]);
    renderApp("/");
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: /^Café/ }));
    const panel = screen.getByRole("dialog", { name: "Café" });
    const name = within(panel).getByLabelText("Nome");
    await user.clear(name);
    await user.type(name, "Café em pó");

    state.items = [claimedBy(CAFE, BIA)];
    await act(() => vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS));

    expect(await within(panel).findByText("Bia vai comprar")).toBeInTheDocument();
    expect(name).toHaveValue("Café em pó");
  });
});
