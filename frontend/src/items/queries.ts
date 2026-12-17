import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addItem,
  claimItem,
  clearPurchased,
  fetchItems,
  purchaseItem,
  removeItem,
  unclaimItem,
  updateItem,
  type ItemChanges,
} from "../api/items";

export const ITEMS_KEY = ["items"] as const;

/** How often an open, visible app reads the list again (ADR 0006). */
export const REFRESH_INTERVAL_MS = 10_000;

/**
 * The list of the household, read again every 10 s while the app is visible and when the person
 * comes back to it. TanStack Query pauses the interval while the page is in the background.
 */
export function useItems() {
  return useQuery({
    queryKey: ITEMS_KEY,
    queryFn: fetchItems,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchOnWindowFocus: true,
  });
}

/** After any change the list is read again; the mutation stays pending until it arrives. */
function useItemsMutation<TInput, TOutput>(mutationFn: (input: TInput) => Promise<TOutput>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}

export function useAddItem() {
  return useItemsMutation(addItem);
}

export function useUpdateItem() {
  return useItemsMutation(({ id, changes }: { id: number; changes: ItemChanges }) =>
    updateItem(id, changes),
  );
}

export function useRemoveItem() {
  return useItemsMutation(removeItem);
}

export function useClaimItem() {
  return useItemsMutation(claimItem);
}

export function useUnclaimItem() {
  return useItemsMutation(unclaimItem);
}

export function usePurchaseItem() {
  return useItemsMutation(purchaseItem);
}

export function useClearPurchased() {
  return useItemsMutation(clearPurchased);
}
