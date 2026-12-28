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
  /**
   * Path the address bar returns to after an OAuth callback; defaults to
   * `basePath` (or `/`).
   */
  appPath?: string;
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
  /** Server directory the header links to, in Active Sessions' place. */
  serversLink?: string;
  /**
   * Absolute URL of a page that opens server links (this Inspector's own
   * public address). Server cards then offer a link to share, `<shareLink>?
   * serverUrl=…`. Omitted, no share button.
   */
  shareLink?: string;
  /**
   * The host's brand in the header, in place of the MCP logo and its link to
   * modelcontextprotocol.io. All three are needed; otherwise upstream's stays.
   */
  brandLogo?: string;
  /** Logo for the dark color scheme; `brandLogo` is used when omitted. */
  brandLogoDark?: string;
  brandLink?: string;
  brandName?: string;
}

const browserFetch: typeof fetch = (...args) => globalThis.fetch(...args);

let current: Required<
  Omit<
    EmbedRuntimeOptions,
    | "fetch"
    | "appPath"
    | "oauthCallbackPath"
    | "oauthRedirectUrl"
    | "sandboxUrl"
    | "serversLink"
    | "shareLink"
    | "brandLogo"
    | "brandLogoDark"
    | "brandLink"
    | "brandName"
  >
> & {
  serversLink: string | undefined;
  shareLink: string | undefined;
  brandLogo: string | undefined;
  brandLogoDark: string | undefined;
  brandLink: string | undefined;
  brandName: string | undefined;
  appPath: string | undefined;
  fetch: typeof fetch | undefined;
  oauthCallbackPath: string | undefined;
  oauthRedirectUrl: string | undefined;
  sandboxUrl: string | undefined;
} = {
  fetch: undefined,
  appPath: undefined,
  oauthCallbackPath: undefined,
  oauthRedirectUrl: undefined,
  sandboxUrl: undefined,
  serversLink: undefined,
  shareLink: undefined,
  brandLogo: undefined,
  brandLogoDark: undefined,
  brandLink: undefined,
  brandName: undefined,
  basePath: "",
  storagePrefix: "mcp-inspector-embed",
  version: "",
};

export function configureEmbedRuntime(options: EmbedRuntimeOptions): void {
  current = {
    fetch: options.fetch,
    basePath: normalizeBasePath(options.basePath ?? current.basePath),
    appPath: options.appPath,
    oauthCallbackPath: options.oauthCallbackPath,
    oauthRedirectUrl: options.oauthRedirectUrl,
    storagePrefix: options.storagePrefix ?? current.storagePrefix,
    version: options.version ?? current.version,
    sandboxUrl: options.sandboxUrl,
    serversLink: options.serversLink,
    shareLink: options.shareLink,
    brandLogo: options.brandLogo,
    brandLogoDark: options.brandLogoDark,
    brandLink: options.brandLink,
    brandName: options.brandName,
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

export function getServersLink(): string | undefined {
  return current.serversLink;
}

/** The host's header brand, when it set all of logo, link and name. */
export function getBrand():
  | { logo: string; logoDark: string; link: string; name: string }
  | undefined {
  const { brandLogo, brandLogoDark, brandLink, brandName } = current;
  if (!brandLogo || !brandLink || !brandName) return undefined;
  return {
    logo: brandLogo,
    logoDark: brandLogoDark ?? brandLogo,
    link: brandLink,
    name: brandName,
  };
}

export function getShareLink(): string | undefined {
  return current.shareLink;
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

/** Where the address bar goes once an OAuth callback is read (./overrides/appHomePath). */
export function getAppPath(): string {
  return current.appPath ?? (current.basePath || "/");
}

export function getOAuthCallbackPathForBase(): string {
  return current.oauthCallbackPath ?? `${current.basePath}/oauth/callback`;
}

function normalizeBasePath(path: string): string {
  if (!path || path === "/") return "";
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  return withSlash.replace(/\/+$/, "");
}
