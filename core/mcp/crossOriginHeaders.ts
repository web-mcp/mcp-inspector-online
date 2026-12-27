/**
 * Environment-neutral home of the cross-origin header allowlist, so browser
 * code (originScopedHeadersFetch) can use it without pulling in the Node-only
 * destination guard.
 */

/**
 * The only headers a hop to another origin keeps: content negotiation and
 * protocol identification, none of which says anything about the user.
 *
 * An allowlist rather than a list of credential names, because a credential
 * has no fixed name. `Authorization` and `Cookie` are the standard ones, but
 * a server's custom headers ride OAuth requests to that server's own origin
 * (#2985) and routinely hold one under a name of the user's choosing
 * (`X-API-Key`). A redirect off that origin is a destination the server
 * chose, so everything not on this list stays behind.
 */
export const CROSS_ORIGIN_HEADERS: ReadonlySet<string> = new Set([
  "accept",
  "accept-encoding",
  "accept-language",
  "mcp-protocol-version",
  "user-agent",
]);
