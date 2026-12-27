/**
 * Page-wide runtime settings for the embedded Inspector.
 *
 * The web client reads its environment from module-level factories
 * (`createWebEnvironment`, `getWebProxiedFetch`, …), not from React props, so
 * the host's choices are kept here and read by the overrides in
 * `./overrides/*` at call time. Reading late matters for `fetch`: a host can
 * swap in a CORS proxy after mount (e.g. once a browser extension answers).
 */

export interface EmbedRuntimeOptions {
  /**
   * Base fetch for every request that leaves the page for an MCP server or an
   * authorization server. Defaults to the browser's own fetch (subject to
   * CORS). Hosts pass a proxying fetch here to reach servers without CORS
   * headers.
   */
  fetch?: typeof fetch;
  /**
   * Path the Inspector is served at, e.g. `/inspector`. The OAuth callback
   * route is derived from it (`<basePath>/oauth/callback`).
   */
  basePath?: string;
  /** Explicit OAuth callback route; overrides the `basePath` default. */
  oauthCallbackPath?: string;
  /** Absolute redirect URI for authorization servers, when not this origin's. */
  oauthRedirectUrl?: string;
  /** Prefix for the `localStorage` keys the in-page backend writes. */
  storagePrefix?: string;
  /** Shown in the version badge. */
  version?: string;
  /** Cross-origin MCP Apps sandbox proxy URL; omitted disables Apps. */
  sandboxUrl?: string;
}

const browserFetch: typeof fetch = (...args) => globalThis.fetch(...args);

let current: Required<
  Omit<
    EmbedRuntimeOptions,
    "fetch" | "oauthCallbackPath" | "oauthRedirectUrl" | "sandboxUrl"
  >
> & {
  fetch: typeof fetch | undefined;
  oauthCallbackPath: string | undefined;
  oauthRedirectUrl: string | undefined;
  sandboxUrl: string | undefined;
} = {
  fetch: undefined,
  oauthCallbackPath: undefined,
  oauthRedirectUrl: undefined,
  sandboxUrl: undefined,
  basePath: "",
  storagePrefix: "mcp-inspector-embed",
  version: "",
};

export function configureEmbedRuntime(options: EmbedRuntimeOptions): void {
  current = {
    fetch: options.fetch,
    basePath: normalizeBasePath(options.basePath ?? current.basePath),
    oauthCallbackPath: options.oauthCallbackPath,
    oauthRedirectUrl: options.oauthRedirectUrl,
    storagePrefix: options.storagePrefix ?? current.storagePrefix,
    version: options.version ?? current.version,
    sandboxUrl: options.sandboxUrl,
  };
}

/** Replace only the outbound fetch, keeping the other settings. */
export function setEmbedFetch(fetchFn: typeof fetch | undefined): void {
  current = { ...current, fetch: fetchFn };
}

/**
 * The fetch outbound requests use. Resolved per call, never captured, so a
 * fetch set after a client was built still applies to its next request.
 */
export const outboundFetch: typeof fetch = (...args) =>
  (current.fetch ?? browserFetch)(...args);

export function getBasePath(): string {
  return current.basePath;
}

export function getStoragePrefix(): string {
  return current.storagePrefix;
}

export function getEmbedVersion(): string {
  return current.version;
}

export function getSandboxUrl(): string | undefined {
  return current.sandboxUrl;
}

/** The redirect URI the host passed, if any (see `./overrides/authToken`). */
export function getHostOAuthRedirectUrl(): string | undefined {
  return current.oauthRedirectUrl;
}

/** The callback path the host passed, if any; it wins over `client.json`. */
export function getHostOAuthCallbackPath(): string | undefined {
  return current.oauthCallbackPath;
}

export function getOAuthCallbackPathForBase(): string {
  return current.oauthCallbackPath ?? `${current.basePath}/oauth/callback`;
}

function normalizeBasePath(path: string): string {
  if (!path || path === "/") return "";
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  return withSlash.replace(/\/+$/, "");
}
