/// <reference lib="webworker" />
// Service worker (ADR 0007, spec 0005): the app shell is precached, and the reads of the list use
// "network first, cache if it fails", marked so the screen can say the list may be old.
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { clientsClaim } from "workbox-core";
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { NetworkFirst } from "workbox-strategies";

import { API_CACHE, isCachedApiRead, markFromCache } from "./pwa/apiCache";
import { opensTheApp } from "./pwa/navigation";

declare let self: ServiceWorkerGlobalScope;

// A new version takes over at once: a shopping list has no state that this could lose.
void self.skipWaiting();
clientsClaim();

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Any page of the React app opens with no signal; the server keeps its own paths, /sobre/ included.
// Same check a NavigationRoute does (a page navigation), with the paths from one tested place.
registerRoute(
  ({ request, url }) => request.mode === "navigate" && opensTheApp(url.pathname),
  createHandlerBoundToURL("index.html"),
);

// Only GETs reach this route: writes always go to the network (or fail there).
registerRoute(
  ({ url, request }) => isCachedApiRead(url, request.method, self.location.origin),
  new NetworkFirst({
    cacheName: API_CACHE,
    // A signal that connects but carries no data would hang the read; the copy answers instead.
    networkTimeoutSeconds: 5,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      // Called only when the copy is used, that is, when the network failed or took too long.
      {
        cachedResponseWillBeUsed: async ({ cachedResponse }) =>
          cachedResponse ? markFromCache(cachedResponse) : null,
      },
    ],
    // Django answers "Vary: Cookie"; the request made here carries no cookie header to compare.
    matchOptions: { ignoreVary: true },
  }),
);
