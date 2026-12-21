import { clearApiCache } from "../pwa/apiCache";
import { ApiError, apiRequest } from "./client";
import type { HouseholdSummary } from "./households";

export type User = {
  id: number;
  email: string;
  display_name: string;
  /** null until the person creates or joins a household. */
  household: HouseholdSummary | null;
};

export type Credentials = {
  email: string;
  password: string;
};

export type SignUpData = Credentials & {
  display_name: string;
};

const SESSION_URL = "/api/session/";

/** Who is logged in; null when nobody is. Also makes Django set the CSRF cookie. */
export async function fetchSession(): Promise<User | null> {
  try {
    return await apiRequest<User>(SESSION_URL);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      // The session ended on the server (expired, or "Sair" on another tab): its copy goes too,
      // or the app would open logged in with no signal.
      await clearApiCache();
      return null;
    }
    throw error;
  }
}

export function logIn(credentials: Credentials): Promise<User> {
  return apiRequest<User>(SESSION_URL, { method: "POST", body: credentials });
}

export function logOut(): Promise<void> {
  return apiRequest<void>(SESSION_URL, { method: "DELETE" });
}

/** Deletes the logged-in account for good; the password confirms it (spec 0008). */
export function deleteAccount(password: string): Promise<void> {
  return apiRequest<void>("/api/users/me/", { method: "DELETE", body: { password } });
}

export function signUp(data: SignUpData): Promise<User> {
  return apiRequest<User>("/api/users/", { method: "POST", body: data });
}
