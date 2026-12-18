/**
 * Which page navigations the service worker answers with the app's index.html (ADR 0007). sw.ts
 * calls opensTheApp; it lives here because sw.ts is left out of the tests.
 */

/**
 * Paths the server keeps for itself: the API, the admin, static files, the PWA files at the root
 * and the presentation page at /sobre/ (spec 0006), which must never become the app.
 */
const SERVER_PATHS: RegExp[] = [
  /^\/(api|admin|static)\//,
  /^\/(sw\.js|manifest\.webmanifest)$/,
  /^\/sobre\/?$/,
];

/** True when a navigation to this path should open the app, even with no signal. */
export function opensTheApp(pathname: string): boolean {
  return !SERVER_PATHS.some((pattern) => pattern.test(pathname));
}
