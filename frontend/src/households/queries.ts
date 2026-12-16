import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { ApiError } from "../api/client";
import {
  createHousehold,
  fetchHousehold,
  fetchInvite,
  joinHousehold,
  renewInvite,
  type Household,
} from "../api/households";
import type { User } from "../api/session";
import { SESSION_KEY } from "../auth/session";

export const householdKey = (id: number) => ["household", id] as const;

/** Stores the household and tells the session the person now belongs to it. */
function enterHousehold(queryClient: QueryClient, household: Household) {
  queryClient.setQueryData(householdKey(household.id), household);
  queryClient.setQueryData<User | null>(SESSION_KEY, (user) =>
    user ? { ...user, household: { id: household.id, name: household.name } } : user,
  );
}

/** A 409 means the session on screen is outdated (joined elsewhere in another tab). */
function refreshSessionOnConflict(queryClient: QueryClient, error: Error) {
  if (error instanceof ApiError && error.status === 409) {
    void queryClient.invalidateQueries({ queryKey: SESSION_KEY });
  }
}

export function useHousehold(id: number) {
  return useQuery({ queryKey: householdKey(id), queryFn: () => fetchHousehold(id) });
}

export function useCreateHousehold() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createHousehold,
    onSuccess: (household) => enterHousehold(queryClient, household),
    onError: (error) => refreshSessionOnConflict(queryClient, error),
  });
}

export function useRenewInvite(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => renewInvite(id),
    onSuccess: (household) => queryClient.setQueryData(householdKey(id), household),
  });
}

export function useInvite(token: string) {
  return useQuery({
    queryKey: ["invite", token],
    queryFn: () => fetchInvite(token),
    retry: false,
  });
}

export function useJoinHousehold(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => joinHousehold(token),
    onSuccess: (household) => enterHousehold(queryClient, household),
    onError: (error) => refreshSessionOnConflict(queryClient, error),
  });
}
