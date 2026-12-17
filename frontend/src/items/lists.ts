import type { ListName } from "../api/items";

type ListText = {
  title: string;
  empty: string;
};

/** Order of the tabs and the words each list uses on screen (docs/marca.md). */
export const LISTS: Record<ListName, ListText> = {
  urgent: { title: "Urgentes", empty: "Nada urgente por aqui." },
  monthly: { title: "Mensal", empty: "A lista mensal está vazia." },
};

export const LIST_ORDER: ListName[] = ["urgent", "monthly"];

export function otherList(list: ListName): ListName {
  return list === "urgent" ? "monthly" : "urgent";
}

export function countLabel(count: number): string {
  return count === 1 ? "1 item" : `${count} itens`;
}
