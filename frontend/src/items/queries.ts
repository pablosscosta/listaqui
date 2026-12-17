import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { addItem, fetchItems, removeItem, updateItem, type ItemChanges } from "../api/items";

export const ITEMS_KEY = ["items"] as const;

export function useItems() {
  return useQuery({ queryKey: ITEMS_KEY, queryFn: fetchItems });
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
