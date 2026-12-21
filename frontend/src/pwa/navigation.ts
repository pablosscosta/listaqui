/**
 * Which page navigations the service worker answers with the app's index.html (ADR 0007). sw.ts
 * calls opensTheApp; it lives here because sw.ts is left out of the tests.
 */

/**
 * The routes of the React app (App.tsx), with or without a trailing slash. Only these open with no
 * signal; any other path goes to the server. A list of the server's paths would not work: the
 * admin path comes from DJANGO_ADMIN_PATH and must not be written in the public sw.js (issue #28).
 */
const APP_ROUTES: RegExp[] = [
  /^\/$/,
  /^\/(entrar|criar-conta|boas-vindas|casa|conta|conta-excluida)\/?$/,
  /^\/convite\/[^/]+\/?$/,
];

/** True when a navigation to this path should open the app, even with no signal. */
export function opensTheApp(pathname: string): boolean {
  return APP_ROUTES.some((pattern) => pattern.test(pathname));
}
