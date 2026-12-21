import { apiRequest } from "./client";

export type HouseholdSummary = {
  id: number;
  name: string;
};

export type Member = {
  id: number;
  display_name: string;
};

export type Household = HouseholdSummary & {
  invite_token: string;
  members: Member[];
};

export type Invite = {
  household_name: string;
};

export function createHousehold(name: string): Promise<Household> {
  return apiRequest<Household>("/api/households/", { method: "POST", body: { name } });
}

export function fetchHousehold(id: number): Promise<Household> {
  return apiRequest<Household>(`/api/households/${id}/`);
}

export function renewInvite(id: number): Promise<Household> {
  return apiRequest<Household>(`/api/households/${id}/invite/`, { method: "POST" });
}

/** Takes the logged-in person out of the household; the last one out deletes it (spec 0008). */
export function leaveHousehold(id: number): Promise<void> {
  return apiRequest<void>(`/api/households/${id}/members/me/`, { method: "DELETE" });
}

export function fetchInvite(token: string): Promise<Invite> {
  return apiRequest<Invite>(`/api/invites/${encodeURIComponent(token)}/`);
}

export function joinHousehold(token: string): Promise<Household> {
  return apiRequest<Household>(`/api/invites/${encodeURIComponent(token)}/members/`, {
    method: "POST",
  });
}

/** The link someone shares (WhatsApp, for example) to bring a person into the household. */
export function inviteLink(token: string): string {
  return `${window.location.origin}/convite/${encodeURIComponent(token)}`;
}
