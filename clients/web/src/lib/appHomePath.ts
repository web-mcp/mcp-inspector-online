/**
 * The path the address bar returns to once the OAuth callback has been read.
 *
 * `useOAuthRecovery` strips `code` / `state` off the URL right away, so a
 * reload cannot replay the single-use code, by replacing the callback URL with
 * the app's home. The web client is served at the origin root, so that is
 * `/`; a host that serves the app under a path (or as a file, like an
 * extension page) substitutes this module, since `/` there is not the app and
 * a reload would leave it.
 */

export function getAppHomePath(): string {
  return "/";
}
