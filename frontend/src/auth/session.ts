import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOutletContext } from "react-router";

import { ApiError } from "../api/client";
import type { HouseholdSummary } from "../api/households";
import { fetchSession, logIn, logOut, signUp, type User } from "../api/session";
import { clearApiCache } from "../pwa/apiCache";

export const SESSION_KEY = ["session"] as const;

export function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, retry: false });
}

/** The logged-in user, handed down by RequireAuth: only for screens behind it. */
export function useCurrentUser(): User {
  return useOutletContext<User>();
}

/** A logged-in person who already belongs to a household. */
export type HouseholdMember = User & { household: HouseholdSummary };

/** The logged-in member, handed down by RequireHousehold: only for screens behind it. */
export function useCurrentMember(): HouseholdMember {
  return useOutletContext<HouseholdMember>();
}

/**
 * Whoever logs in starts with no stored copy: a previous session may have ended without "Sair"
 * (expired), and its copy must not show up offline for the new person.
 */
function useEnterSession<TInput>(mutationFn: (input: TInput) => Promise<User>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TInput) => {
      const user = await mutationFn(input);
      await clearApiCache();
      return user;
    },
    onSuccess: (user) => queryClient.setQueryData(SESSION_KEY, user),
  });
}

export function useLogIn() {
  return useEnterSession(logIn);
}

export function useSignUp() {
  return useEnterSession(signUp);
}

export function useLogOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await logOut();
      } catch (error) {
        // 401: the session had already ended (other tab, expired); the goal is reached.
        if (!(error instanceof ApiError && error.status === 401)) {
          throw error;
        }
      }
    },
    onSuccess: async () => {
      queryClient.setQueryData(SESSION_KEY, null);
      // The household data must not stay in memory for whoever logs in next.
      queryClient.removeQueries({ queryKey: ["household"] });
      queryClient.removeQueries({ queryKey: ["items"] });
      // Only after the server ended the session: offline, "Sair" fails and the copy stays. A
      // list read still on its way may store it again; logging in clears it once more.
      await clearApiCache();
    },
  });
}
