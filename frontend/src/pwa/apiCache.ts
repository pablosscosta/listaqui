/**
 * The copy of the API reads kept for when there is no signal (ADR 0007, spec 0005). Shared by the
 * service worker, which fills it, and by the page, which reads the mark and clears it on logout.
 */

/** Name of the Cache Storage entry with the last answers of the API reads. */
export const API_CACHE = "listaqui-api";

/** Added by the service worker when the answer came from the cache because the network failed. */
export const FROM_CACHE_HEADER = "X-Listaqui-From-Cache";

/** Only these reads are kept: what the list screen needs to open with no signal. */
const CACHED_READS = new Set(["/api/session/", "/api/items/"]);

/** True for a GET of the session or of the items (any page), on the app's own origin. */
export function isCachedApiRead(url: URL, method: string, origin: string): boolean {
  return method === "GET" && url.origin === origin && CACHED_READS.has(url.pathname);
}

/** A copy of the stored answer that says it came from the cache. */
export function markFromCache(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set(FROM_CACHE_HEADER, "1");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function cameFromCache(response: Response): boolean {
  return response.headers.get(FROM_CACHE_HEADER) === "1";
}

/**
 * When a session ends or starts: the next person on the same phone must not see the previous
 * session or list. A storage failure does not stop logging in or out; it is logged instead.
 */
export async function clearApiCache(): Promise<void> {
  if (!("caches" in window)) {
    return;
  }
  try {
    await caches.delete(API_CACHE);
  } catch (error) {
    console.error("Não deu para apagar a cópia guardada da lista.", error);
  }
}
