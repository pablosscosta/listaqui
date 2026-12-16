import { Navigate, Outlet, useLocation } from "react-router";

import { useSession } from "./session";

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
