import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { Item } from "../api/items";
import { ANA_AT_HOME, json, mockApi } from "./renderApp";

/** Shared by the tests of the Listas screen. */

export const ANA = { id: 1, display_name: "Ana" };

export function item(id: number, name: string, list: Item["list"], note = ""): Item {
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

export const CAFE = item(3, "Café", "urgent", "a de 500 g");
export const PAO = item(2, "Pão", "urgent");
export const ARROZ = item(1, "Arroz", "monthly");

export const page = (results: Item[], next: string | null = null) =>
  json({ count: results.length, next, previous: null, results });

type Routes = Record<string, () => Response | Promise<Response>>;

/** A household whose list the test can change between requests. */
export function mockLists(initial: Item[], extra: Routes = {}) {
  const state = { items: initial };
  const fetchMock = mockApi({
    "GET /api/session/": () => json(ANA_AT_HOME),
    "GET /api/items/": () => page(state.items),
    ...extra,
  });
  return { state, fetchMock };
}

export function bodyOf(fetchMock: ReturnType<typeof mockApi>, key: string): unknown {
  const call = fetchMock.mock.calls.find(
    ([input, init]) => `${init?.method ?? "GET"} ${String(input)}` === key,
  );
  return call?.[1]?.body ? JSON.parse(String(call[1].body)) : undefined;
}

export function tab(name: string) {
  return screen.getByRole("tab", { name: new RegExp(`^${name}`) });
}

/** What each row shows on its main button (the action button next to it is left out). */
export function shownNames() {
  return within(screen.getByRole("tabpanel"))
    .queryAllByRole("listitem")
    .map((row) => within(row).getAllByRole("button")[0]?.textContent);
}

export async function openItem(name: string) {
  await userEvent.click(await screen.findByRole("button", { name: new RegExp(`^${name}`) }));
  return screen.getByRole("dialog", { name });
}
