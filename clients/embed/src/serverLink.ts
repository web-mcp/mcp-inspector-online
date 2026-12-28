/**
 * Server links: `?serverUrl=<url>&transport=<streamable-http|http|sse>[&name=<id>][&tool=<name>]`
 * open the Inspector connected to that server, and with `tool`, on the Tools
 * tab with that tool selected (never called; see `./overrides/deepLink`).
 *
 * The web client already has this flow — its deep link adds a `deep-link`
 * server entry and connects (`utils/deepLink.ts`, `useConnectionLifecycle`) —
 * but gates it on `autoConnect=<per-launch API token>`. That token exists to
 * stop a third-party link from making the local Inspector spawn a stdio
 * command or reach loopback services through its Node backend. The embed has
 * neither (no stdio, no backend; a server without CORS goes through the
 * extension, which asks the user per origin), so a link only does what typing
 * the URL and pressing connect does. OAuth still waits for the user's click.
 *
 * So instead of forking the parser, the embed mints a per-page token, exposes
 * it where `getAuthToken()` looks (`window.__INSPECTOR_API_TOKEN__`), and
 * rewrites a plain server link into the gated form before `App` reads the URL.
 * Only `serverUrl`, `transport` and an optional `name` (the entry's id, see
 * `./overrides/deepLink`) are carried over: any `autoConnect`,
 * `openApp`, `appArgs` or `autoOpen` in the incoming URL is dropped, so a link
 * cannot reach the app auto-open path. Once `App` has parsed the link, the
 * parameters are removed from the address bar. `./overrides/deepLink` gives
 * each linked server its own entry rather than upstream's single `deep-link`.
 */

import { INSPECTOR_API_TOKEN_GLOBAL } from "@inspector/core/mcp/remote/constants.js";

const LINK_PARAMS = [
  "serverUrl",
  "transport",
  "name",
  "tool",
  "autoConnect",
  "openApp",
  "appArgs",
  "autoOpen",
] as const;

function mintToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Upstream deep links spell Streamable HTTP as `http`. */
function upstreamTransport(raw: string | null): "http" | "sse" {
  return raw === "sse" ? "sse" : "http";
}

function isHttpUrl(raw: string): boolean {
  try {
    const { protocol } = new URL(raw);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function replaceSearch(params: URLSearchParams): void {
  const url = new URL(window.location.href);
  url.search = params.toString();
  window.history.replaceState(window.history.state, "", url);
}

/**
 * Call before `App` mounts. Returns a cleanup that removes the link
 * parameters from the address bar; call it once `App` has rendered.
 */
export function prepareServerLink(): () => void {
  const params = new URLSearchParams(window.location.search);
  if (!LINK_PARAMS.some((name) => params.has(name))) return () => {};

  const serverUrl = params.get("serverUrl");
  const transport = params.get("transport");
  const name = params.get("name");
  const tool = params.get("tool");
  for (const name of LINK_PARAMS) params.delete(name);

  if (serverUrl && isHttpUrl(serverUrl)) {
    const token = mintToken();
    Reflect.set(window, INSPECTOR_API_TOKEN_GLOBAL, token);
    const linked = new URLSearchParams(params);
    linked.set("serverUrl", serverUrl);
    linked.set("transport", upstreamTransport(transport));
    if (name) linked.set("name", name);
    if (tool) linked.set("tool", tool);
    linked.set("autoConnect", token);
    replaceSearch(linked);
  } else {
    replaceSearch(params);
  }

  return () => replaceSearch(params);
}
