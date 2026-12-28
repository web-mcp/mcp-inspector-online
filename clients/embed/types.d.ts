/**
 * Public type surface of the embeddable Inspector.
 *
 * Hand-written rather than emitted: the implementation reaches the whole web
 * client, whose declarations a consumer has no use for. It stays honest
 * because `src/InspectorApp.tsx` imports its props from here and is
 * type-checked against this declaration.
 */

import type { ReactElement, ReactNode } from "react";

export interface InspectorAppProps {
  /**
   * Base fetch for every request that leaves the page for an MCP server or an
   * authorization server. Defaults to the browser's own fetch, which is
   * subject to CORS. Pass a proxying fetch to reach servers that send no CORS
   * headers. May change after mount; the next request uses the new one.
   */
  fetch?: typeof fetch;
  /**
   * Path the Inspector is served at, e.g. `/inspector`. The default OAuth
   * redirect URI is `<origin><basePath>/oauth/callback`, which the host must
   * route to the same page.
   */
  basePath?: string;
  /**
   * Path the address bar returns to once an OAuth callback has been read
   * (the callback URL is replaced so a reload cannot replay the code).
   * Defaults to `basePath`, or `/`. Set it when the app's page is not
   * `basePath` itself, e.g. an extension's `/inspector.html`.
   */
  appPath?: string;
  /**
   * OAuth callback route, when it cannot be derived from `basePath` (e.g. a
   * browser extension page, where it must be a real file such as
   * `/oauth-callback.html`). The host must serve the Inspector there too.
   */
  oauthCallbackPath?: string;
  /**
   * Absolute redirect URI sent to authorization servers, when it is not this
   * page's own origin plus `oauthCallbackPath`. For a host whose own URLs an
   * authorization server may refuse (a `chrome-extension://` page): point it
   * at an https page that hands `code` / `state` back to `oauthCallbackPath`
   * in the same tab, which still mounts the app and finishes the flow.
   */
  oauthRedirectUrl?: string;
  /** Prefix for the `localStorage` keys the Inspector writes. */
  storagePrefix?: string;
  /** Version shown in the Inspector footer. */
  version?: string;
  /**
   * Absolute URL of the upstream `sandbox_proxy.html`, served from an origin
   * other than the host page's. Enables MCP Apps; omitted, Apps stay off.
   */
  sandboxUrl?: string;
  /**
   * URL of a server directory, linked from the header (in a new tab) where
   * the web client shows Active Sessions, which has no backend to list here.
   * Omitted, that header button is hidden.
   */
  serversLink?: string;
  /**
   * Absolute URL of the page that opens server links, usually this
   * Inspector's public address. Set, each remote server's card gets a button,
   * after its copy button, that copies `<shareLink>?serverUrl=…&transport=…
   * &name=…`: whoever opens it gets that server added and connected. Headers
   * and credentials never go into the link.
   */
  shareLink?: string;
  /**
   * Extra content for the monitoring column's placeholder, shown before a
   * server is connected, below its explanation and the `serversLink` button.
   * Rendered inside the Inspector's Mantine provider.
   */
  monitorPlaceholder?: ReactNode;
  /**
   * The host's brand in the header: its logo (an image URL), the link it
   * opens (in a new tab) and its name (tooltip and alt text). Set all three
   * to replace the MCP logo and its link to modelcontextprotocol.io.
   */
  brandLogo?: string;
  /** `brandLogo` for the dark color scheme; `brandLogo` itself when omitted. */
  brandLogoDark?: string;
  brandLink?: string;
  brandName?: string;
  /**
   * Accept `?serverUrl=<url>&transport=<streamable-http|sse>[&name=<id>]`
   * links: the server is added and connected on load. Default true.
   */
  serverLinks?: boolean;
  /** Follow the host's theme instead of the Inspector's own toggle. */
  forceColorScheme?: "light" | "dark";
  /** Initial scheme when nothing is forced or remembered. Default `auto`. */
  defaultColorScheme?: "light" | "dark" | "auto";
}

export declare function InspectorApp(
  props: InspectorAppProps,
): ReactElement | null;

/** The error a stdio server reports on connect in the browser. */
export declare const STDIO_UNSUPPORTED_MESSAGE: string;
