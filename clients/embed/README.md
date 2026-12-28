# @mcp/inspector — the embeddable web client

The web client (`clients/web`) as a React component that runs **without its
Node backend**: every MCP request goes straight from the browser to the server.
This is a fork-only client, used by the online Inspector website and the Web MCP
browser extension.

```tsx
import { InspectorApp } from "@mcp/inspector";
import "@mcp/inspector/style.css";

<InspectorApp basePath="/inspector" fetch={myFetch} />;
```

| Prop                 | Default                    | Purpose                                                                 |
| -------------------- | -------------------------- | ----------------------------------------------------------------------- |
| `fetch`              | `globalThis.fetch`         | Outbound fetch for MCP and OAuth traffic (e.g. a CORS-relaying fetch).  |
| `basePath`           | `""`                       | Path the app is mounted at; the OAuth callback defaults under it.       |
| `appPath`            | `basePath`, or `/`         | Where the address bar returns after an OAuth callback; must mount the app. |
| `oauthCallbackPath`  | `${basePath}/oauth/callback` | Path the authorization server redirects back to. It must mount the app. |
| `oauthRedirectUrl`   | this origin + `oauthCallbackPath` | Redirect URI sent to authorization servers, for a host they would refuse (an extension page): an https relay that returns `code`/`state` to `oauthCallbackPath` in the same tab. |
| `storagePrefix`      | `mcp-inspector-embed`      | `localStorage` key prefix for servers and settings.                     |
| `version`            | —                          | Shown in the UI.                                                        |
| `serverLinks`        | `true`                     | Accept `?serverUrl=&transport=` links (see below).                      |
| `serversLink`        | —                          | Server directory the header links to (new tab), replacing Active Sessions; unset hides it. |
| `sandboxUrl`         | —                          | Cross-origin MCP Apps sandbox page (see below). Unset, Apps are off.    |
| `forceColorScheme` / `defaultColorScheme` | —     | Passed to `MantineProvider`.                                            |

## How it works

No upstream source is edited. `vite.config.ts` swaps whole modules at build time:

- **`src/overrides/`** replaces the four `clients/web/src/lib` modules that talk
  to the Node backend (`environmentFactory`, `webProxiedFetch`,
  `remoteOAuthStorage`, `tabEventChannel`), plus `core/mcp/linearPatternValidator`,
  which falls back to the SDK's interpreting validator where the page's CSP
  forbids `eval` (every Manifest V3 extension page does).
- **`src/overrides/ServerConfigModal.tsx`** wraps the upstream Add server
  dialog: stdio is greyed out (via the dialog's `disabledTransports` prop, a
  fork addition) and a new server starts on Streamable HTTP.
- **`src/overrides/deepLink.ts`** re-keys a server link to its own entry (an
  existing one with the same URL, or an id from the host) instead of
  upstream's single `deep-link` entry.
- **`src/backend/`** answers the web client's own `/api/*` calls in the page
  (servers in `localStorage`, config, storage) through a scoped `fetch`
  interceptor that only matches the page's own origin.
- **`src/transport.ts`** builds the browser-direct transports with the same
  fetch-wrapper stack as the Node backend. stdio is unavailable in a browser.
  One layer is browser-only: **`src/standaloneStreamFallback.ts`** keeps a
  connection up when the browser refuses the optional notification-stream
  `GET` (typically a 405 sent without CORS headers). The Network log still
  shows the failed request and Connection Info shows the stream as refused.

A few changes are edits to upstream source, kept small and marked
`web-mcp:` so a rebase finds them:

- **`InspectorView.tsx`** keeps the monitoring column in place while no server
  is connected, showing `MonitorPlaceholder` (a fork file; the embed swaps in
  **`src/overrides/MonitorPlaceholder.tsx`**, which adds the `serversLink`
  button). Connecting fills the column instead of opening it, so the Servers
  grid does not reflow from two columns to one.
- **`ServerCard.tsx`** shows the command/URL as one line with a copy button
  instead of a bordered block, and narrows the action buttons' padding, so
  cards fit two columns (`ServerListScreen.tsx` switches at 800px instead of
  1040px). After the copy button sits `ShareLinkButton` (a fork file that
  renders nothing; **`src/overrides/ShareLinkButton.tsx`** copies a server
  link when the host passes `shareLink`). The URL fills the row, so both
  buttons sit at the card's right edge.
- **`ViewHeader.tsx`** takes its logo, link and label from `headerBrand.ts`
  (a fork file with upstream's values; **`src/overrides/headerBrand.ts`** uses
  the host's `brandLogo` / `brandLogoDark` / `brandLink` / `brandName`).
- **`utils/deepLink.ts`** has an `openTool` field upstream never sets, and
  **`InspectorView.tsx`** acts on it like on `openApp`: once connected, the
  Tools tab opens with that tool selected and its form seeded. It never
  calls the tool.

Not supported: stdio servers, config import from disk, the web client's own token-gated deep links,
and the dedicated app origin for `_meta.ui.domain` (such apps render under the
opaque origin, with upstream's warning).

## Server links

`?serverUrl=<url>&transport=<streamable-http|sse>[&name=<id>][&tool=<name>]`
opens the Inspector connected to that server. `name` becomes the entry's id
(sanitized, suffixed if taken); without it the id comes from the host. `tool`
opens that tool on the Tools tab (selected, not called). `src/serverLink.ts` rewrites the link into the web
client's own deep-link form with a per-page token, so upstream's flow adds the
server and connects (each server gets its own entry, see
`src/overrides/deepLink.ts`). Its token gate guards stdio spawning and the
Node backend, neither of which exists here; only `serverUrl` and `transport`
are carried over, so a link cannot reach `openApp`/`autoOpen`.

## MCP Apps sandbox

Apps render exactly as upstream: the web client frames `sandboxUrl`, the
unmodified `clients/web/static/sandbox_proxy.html`, which must be served from an
origin other than the host page's. `scripts/build-sandbox.mjs` renders it the
way `server/sandbox-controller.ts` does (embedder allow-list in the page, the
same `frame-ancestors` header) as a static site:

```sh
# Cloudflare Pages site in dist-sandbox/ (sandbox/index.html + _headers)
SANDBOX_EMBEDDER_ORIGINS=https://mcp.ziziyi.com,chrome-extension:,moz-extension: \
  pnpm --filter @mcp/inspector build:sandbox

# Local: serve on http://127.0.0.1:6275/sandbox/ (loopback embedders by default)
pnpm --filter @mcp/inspector dev:sandbox
```

Entries are exact origins, or a bare `chrome-extension:` / `moz-extension:`
admitting every extension of that browser (a Firefox extension's origin is a
random per-install UUID; an unpacked build's ID differs from the store's).
Admitting an embedder grants it nothing, so this only widens who may frame the
sandbox; web origins are always listed exactly.

Pass the deployed `https://<sandbox-host>/sandbox/` as `sandboxUrl`. Use a host
on a different site from the Inspector where possible: a sibling subdomain is
cross-origin but same-site, so it shares parent-domain cookies with the
Inspector's site.

## Develop

Installed and built by the Web MCP monorepo (pnpm workspace member):

```sh
pnpm --filter @mcp/inspector build      # dist/
pnpm --filter @mcp/inspector typecheck
```

Upgrading upstream: merge the new upstream tag, rebuild, and check that each
override still matches the signature of the module it replaces (each one is
typed `typeof Original`, so `typecheck` catches drift).
