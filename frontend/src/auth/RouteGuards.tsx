import { Navigate, Outlet, useLocation } from "react-router";

import { useCurrentUser, useSession, type HouseholdMember } from "./session";

export type RedirectState = { from?: string } | null;

/** Screens that need login: without it, go to "Entrar" and come back afterwards. */
export function RequireAuth() {
  const { data: user } = useSession();
  const location = useLocation();
  if (!user) {
    const state: RedirectState = { from: location.pathname + location.search };
    return <Navigate to="/entrar" replace state={state} />;
  }
  return <Outlet context={user} />;
}

/** "Entrar" and "Criar conta": whoever is logged in goes back to where they were headed. */
export function GuestOnly() {
  const { data: user } = useSession();
  const location = useLocation();
  if (user) {
    const from = (location.state as RedirectState)?.from;
    return <Navigate to={from ?? "/"} replace />;
  }
  return <Outlet />;
}

/** Screens of the household: whoever has none yet goes to "Boas-vindas" to create or join one. */
export function RequireHousehold() {
  const user = useCurrentUser();
  if (!user.household) {
    return <Navigate to="/boas-vindas" replace />;
  }
  const member: HouseholdMember = { ...user, household: user.household };
  return <Outlet context={member} />;
}

/** "Boas-vindas": only for whoever has no household yet (one per person in the MVP). */
export function RequireNoHousehold() {
  const user = useCurrentUser();
  if (user.household) {
    return <Navigate to="/" replace />;
  }
  return <Outlet context={user} />;
}
