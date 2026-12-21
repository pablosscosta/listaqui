import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useNavigate, useOutletContext } from "react-router";

import { ApiError } from "../api/client";
import type { HouseholdSummary } from "../api/households";
import { deleteAccount, fetchSession, logIn, logOut, signUp, type User } from "../api/session";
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
    // Only after the server ended the session: offline, "Sair" fails and the copy stays.
    onSuccess: () => forgetSession(queryClient),
  });
}

/** Router state that marks the arrival at "/conta-excluida" right after the deletion. */
export type AccountDeletedState = { accountDeleted?: boolean } | null;

/**
 * Deleting goes to "/conta-excluida", which has no guard, and that page clears the session once
 * it is on screen. Clearing it here would race the route change: the router updates in a
 * transition and the session at sync priority, so RequireAuth could still see "/conta" with no
 * session and send the person to "Entrar".
 */
export function useDeleteAccount() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      const state: AccountDeletedState = { accountDeleted: true };
      navigate("/conta-excluida", { replace: true, state });
    },
  });
}

/** Forgets the session that ended on the server, as "Sair" does. */
export function useForgetSession() {
  const queryClient = useQueryClient();
  return useCallback(() => forgetSession(queryClient), [queryClient]);
}

/** Removes the household data of whoever was logged in from memory and from the offline copy. */
export async function forgetHouseholdData(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: ["household"] });
  queryClient.removeQueries({ queryKey: ["items"] });
  // A list read still on its way may store it again; logging in clears it once more.
  await clearApiCache();
}

async function forgetSession(queryClient: QueryClient) {
  queryClient.setQueryData(SESSION_KEY, null);
  await forgetHouseholdData(queryClient);
}
