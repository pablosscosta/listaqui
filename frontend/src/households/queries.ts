import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { ApiError } from "../api/client";
import {
  createHousehold,
  fetchHousehold,
  fetchInvite,
  joinHousehold,
  leaveHousehold,
  renewInvite,
  type Household,
} from "../api/households";
import type { User } from "../api/session";
import { forgetHouseholdData, SESSION_KEY } from "../auth/session";

export const householdKey = (id: number) => ["household", id] as const;

/** Stores the household and tells the session the person now belongs to it. */
function enterHousehold(queryClient: QueryClient, household: Household) {
  queryClient.setQueryData(householdKey(household.id), household);
  queryClient.setQueryData<User | null>(SESSION_KEY, (user) =>
    user ? { ...user, household: { id: household.id, name: household.name } } : user,
  );
}

/** These answers mean the session on screen is outdated (joined or left in another tab). */
function refreshSessionOn(status: number, queryClient: QueryClient, error: Error) {
  if (error instanceof ApiError && error.status === status) {
    void queryClient.invalidateQueries({ queryKey: SESSION_KEY });
  }
}

function refreshSessionOnConflict(queryClient: QueryClient, error: Error) {
  refreshSessionOn(409, queryClient, error);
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

/** Leaving: the person stays logged in, without household, and RequireHousehold sends them on. */
export function useLeaveHousehold(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => leaveHousehold(id),
    onSuccess: async () => {
      queryClient.setQueryData<User | null>(SESSION_KEY, (user) =>
        user ? { ...user, household: null } : user,
      );
      await forgetHouseholdData(queryClient);
    },
    // 404: already out (left in another tab); the fresh session sends the person on.
    onError: (error) => refreshSessionOn(404, queryClient, error),
  });
}
