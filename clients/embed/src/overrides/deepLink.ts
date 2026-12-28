/**
 * Replaces `clients/web/src/utils/deepLink` so each linked server keeps its
 * own entry. Upstream files every deep link under one fixed id (`deep-link`),
 * so opening a second link rewrote that entry's URL in place. Here the parsed
 * link is re-keyed: to the entry that already has the same URL and
 * transport, if there is one; or else to a new id from the link's `name`
 * parameter, or derived from the host (`mcp.deepwiki.com` → `deepwiki`). A new
 * id that is already taken gets a `-2`, `-3` suffix, so a link can never
 * repoint an existing entry (say, an authorized `github`) at another URL. The
 * rest of the flow (add the entry, connect) is upstream's, unchanged.
 *
 * A `tool` parameter becomes `openTool`: once connected, the Tools tab opens
 * with that tool selected and its form seeded (a fork edit in InspectorView,
 * marked web-mcp). It only selects; nothing is called.
 */

import { parseDeepLink as upstreamParseDeepLink } from "@inspector/web/utils/deepLink";
import type { DeepLink } from "@inspector/web/utils/deepLink";
import type { MCPServerConfig } from "@inspector/core/mcp/types.js";
import { readServers } from "../backend/serverStore";

export * from "@inspector/web/utils/deepLink";

const DROPPED_LABELS = new Set(["mcp", "www", "api"]);

function linkUrl(config: MCPServerConfig): string | undefined {
  return "url" in config && typeof config.url === "string"
    ? config.url
    : undefined;
}

/** A readable id for a server URL: its host without TLD and generic labels. */
function idForUrl(raw: string): string {
  const { hostname, port } = new URL(raw);
  const labels = hostname.split(".");
  const isIp = /^[\d.]+$/.test(hostname) || hostname.includes(":");
  let parts = labels;
  if (!isIp && labels.length > 1) {
    parts = labels.slice(0, -1);
    while (parts.length > 1 && DROPPED_LABELS.has(parts[0])) parts = parts.slice(1);
  }
  const base = [...parts, port].filter(Boolean).join("-");
  const id = base.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return id || "server";
}

const MAX_ID_LENGTH = 64;

/** A link's `name` as a valid entry id (letters, digits, `-`, `_`), or none. */
function idFromName(raw: string | null): string | undefined {
  const id = (raw ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_ID_LENGTH);
  return id || undefined;
}

function resolveServerId(
  config: MCPServerConfig,
  name: string | null,
): string | undefined {
  const url = linkUrl(config);
  if (!url) return undefined;
  const { mcpServers } = readServers();
  for (const [id, existing] of Object.entries(mcpServers)) {
    if (existing.type === config.type && linkUrl(existing) === url) return id;
  }
  const base = idFromName(name) ?? idForUrl(url);
  let id = base;
  for (let n = 2; Object.hasOwn(mcpServers, id); n++) id = `${base}-${n}`;
  return id;
}

export function parseDeepLink(
  search: string,
  authToken: string | undefined,
): DeepLink | undefined {
  const parsed = upstreamParseDeepLink(search, authToken);
  if (!parsed) return parsed;
  const params = new URLSearchParams(search);
  const serverId = resolveServerId(parsed.serverConfig, params.get("name"));
  const openTool = params.get("tool")?.trim() || undefined;
  return { ...parsed, ...(serverId && { serverId }), openTool };
}
