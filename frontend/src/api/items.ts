import { apiRequest } from "./client";
import type { Member } from "./households";

export type ListName = "urgent" | "monthly";

export type Item = {
  id: number;
  list: ListName;
  name: string;
  note: string;
  status: "pending" | "claimed" | "purchased";
  claimed_by: Member | null;
  created_by: Member | null;
  created_at: string;
  updated_at: string;
};

export type NewItem = Pick<Item, "list" | "name"> & { note?: string };

export type ItemChanges = Partial<Pick<Item, "list" | "name" | "note">>;

type Page<T> = {
  count: number;
  next: string | null;
  results: T[];
};

const ITEMS_PATH = "/api/items/";

/**
 * Every item of the household: follows the pages until the last one. An item added between two
 * page reads pushes the others down and one may come twice, so repeated ids are dropped.
 */
export async function fetchItems(): Promise<Item[]> {
  const items = new Map<number, Item>();
  let path: string | null = ITEMS_PATH;
  while (path) {
    const page: Page<Item> = await apiRequest<Page<Item>>(path);
    for (const item of page.results) {
      if (!items.has(item.id)) {
        items.set(item.id, item);
      }
    }
    path = page.next && toPath(page.next);
  }
  return [...items.values()];
}

/** DRF answers `next` as an absolute URL; the request stays on the app's own origin. */
function toPath(url: string): string {
  const { pathname, search } = new URL(url, window.location.origin);
  return pathname + search;
}

export function addItem(item: NewItem): Promise<Item> {
  return apiRequest<Item>(ITEMS_PATH, { method: "POST", body: item });
}

export function updateItem(id: number, changes: ItemChanges): Promise<Item> {
  return apiRequest<Item>(`${ITEMS_PATH}${id}/`, { method: "PATCH", body: changes });
}

export function removeItem(id: number): Promise<void> {
  return apiRequest<void>(`${ITEMS_PATH}${id}/`, { method: "DELETE" });
}

/** "Eu compro": answers 409 with who already has the item (ADR 0005). */
export function claimItem(id: number): Promise<Item> {
  return apiRequest<Item>(`${ITEMS_PATH}${id}/claim/`, { method: "PUT" });
}

/** "Desistir": only whoever claimed the item; it goes back to pending. */
export function unclaimItem(id: number): Promise<Item> {
  return apiRequest<Item>(`${ITEMS_PATH}${id}/claim/`, { method: "DELETE" });
}

/** "Comprei": only whoever claimed the item. */
export function purchaseItem(id: number): Promise<Item> {
  return apiRequest<Item>(`${ITEMS_PATH}${id}/purchase/`, { method: "PUT" });
}

/** "Limpar comprados" of one list; answers how many items left it. */
export async function clearPurchased(list: ListName): Promise<number> {
  const { removed } = await apiRequest<{ removed: number }>(
    `${ITEMS_PATH}purchased/?list=${list}`,
    { method: "DELETE" },
  );
  return removed;
}
