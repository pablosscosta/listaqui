import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";

import App from "../App";

export const ANA = { id: 1, email: "ana@exemplo.com", display_name: "Ana" };

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details: Record<string, string[]> = {},
): Response {
  return json({ error: { code, message, details } }, status);
}

export const NOT_LOGGED_IN = () =>
  apiError(401, "NOT_AUTHENTICATED", "Entre na sua conta para continuar.");

type Handler = () => Response | Promise<Response>;

/** Fake API: answers by "METHOD /path"; unknown routes fail the test loudly. */
export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    const handler = routes[key];
    if (!handler) {
      throw new Error(`Rota não simulada no teste: ${key}`);
    }
    return handler();
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function renderWithProviders(ui: ReactElement, path = "/") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export function renderApp(path = "/") {
  return renderWithProviders(<App />, path);
}
