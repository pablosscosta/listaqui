import type { Item } from "../api/items";

/** Who will buy or bought the item, as the screen writes it: "Ana", or "Você" for oneself. */
function buyer(item: Item, myId: number): string {
  if (item.claimed_by === null) {
    return "Outra pessoa"; // The buyer's account was deleted.
  }
  return item.claimed_by.id === myId ? "Você" : item.claimed_by.display_name;
}

/** The state in words, so it never depends on color alone (docs/marca.md). */
export function statusText(item: Item, myId: number): string | null {
  if (item.status === "claimed") {
    return `${buyer(item, myId)} vai comprar`;
  }
  if (item.status === "purchased") {
    return `${buyer(item, myId)} comprou`;
  }
  return null;
}

export function isClaimedBy(item: Item, myId: number): boolean {
  return item.status === "claimed" && item.claimed_by?.id === myId;
}

/** Still to buy first, newest first as the API sends them; purchased items at the end. */
export function inBuyingOrder(items: Item[]): Item[] {
  return [
    ...items.filter((item) => item.status !== "purchased"),
    ...items.filter((item) => item.status === "purchased"),
  ];
}

export function purchasedCount(items: Item[]): number {
  return items.filter((item) => item.status === "purchased").length;
}

export function clearedText(removed: number): string {
  return removed === 1
    ? "1 item comprado saiu da lista."
    : `${removed} itens comprados saíram da lista.`;
}
