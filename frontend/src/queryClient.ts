import { QueryClient, type DefaultOptions } from "@tanstack/react-query";

/**
 * Requests always go out, whatever the browser says about the connection (spec 0005). By default
 * TanStack Query pauses them while the browser is offline, and:
 * - a read would never reach the service worker, which answers it with the last copy;
 * - a write would wait in silence ("Adicionando…") and go out whenever the signal returned.
 * With "always", a read is answered by the copy, and a write fails at once and the screen says so.
 */
export const NETWORK_DEFAULTS = {
  queries: { networkMode: "always" },
  mutations: { networkMode: "always" },
} satisfies DefaultOptions;

export function createQueryClient(overrides: DefaultOptions = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { ...NETWORK_DEFAULTS.queries, ...overrides.queries },
      mutations: { ...NETWORK_DEFAULTS.mutations, ...overrides.mutations },
    },
  });
}
