/**
 * The in-page backend: answers the web client's same-origin `/api/*` requests
 * inside the page, so the unmodified web client runs on a static host.
 *
 * Only the routes a browser-direct session reaches are served. The MCP
 * transport (`/api/mcp/*`) and the outbound proxy (`/api/fetch`) never get here
 * — `./overrides/environmentFactory` connects directly — and the routes that
 * front Node-only capabilities (reading other clients' config files, hosting
 * MCP App documents on a second origin, the webhook receiver) answer 404/503
 * like a backend that has them switched off.
 *
 * `installApiInterceptor` routes `fetch` calls to this handler. It matches on
 * the exact page origin plus the `/api/` path prefix and passes everything
 * else through untouched, so the host page's own requests are not affected.
 */

import {
  addServer,
  readServers,
  removeServer,
  reorderServers,
  ServerStoreError,
  updateServer,
  onServersChanged,
} from "./serverStore";
import { deleteJsonStore, readJsonStore, writeJsonStore } from "./kvStore";
import { validateStoreId } from "@inspector/core/storage/store-id.js";
import { isRecord } from "@inspector/core/json/isRecord.js";
import {
  getEmbedVersion,
  getHostOAuthCallbackPath,
  getOAuthCallbackPathForBase,
  getSandboxUrl,
} from "../runtime";
import { getOAuthCallbackPathError } from "@inspector/core/client/config-parse.js";

const API_PREFIX = "/api/";
const CLIENT_STORE_ID = "client";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(status: number, error: string): Response {
  return json({ error }, status);
}

async function readBody(request: Request): Promise<unknown> {
  try {
    return (await request.json()) as unknown;
  } catch {
    return undefined;
  }
}

function configPayload(): Record<string, unknown> {
  return {
    defaultEnvironment: {},
    writable: true,
    // MCP Apps render through the upstream sandbox proxy when the host
    // serves it on another origin; `_meta.ui.domain` hosting stays off.
    ...(getSandboxUrl() ? { sandboxUrl: getSandboxUrl() } : {}),
    ...(getEmbedVersion() ? { version: getEmbedVersion() } : {}),
    secretStorage: { kind: "memory", reason: "default", durable: false },
  };
}

/**
 * The client store, defaulting the OAuth callback to the host's base path so
 * a fresh visitor's redirect URI points at a route the host actually serves.
 *
 * When the host fixes the callback path (the extension's
 * `/oauth-callback.html`), it is left out: `./overrides/oauthCallbackPath`
 * applies it, and upstream's `client.json` schema rejects a path with a file
 * extension, which would fail the whole settings load. A stored value the
 * schema rejects is dropped for the same reason.
 */
function readClientStore(): Record<string, unknown> {
  const stored = readJsonStore(CLIENT_STORE_ID);
  const config = isRecord(stored) ? { ...stored } : {};
  const path = config.oauthCallbackPath;
  if (
    getHostOAuthCallbackPath() ||
    (typeof path === "string" && getOAuthCallbackPathError(path))
  ) {
    delete config.oauthCallbackPath;
  } else if (typeof path !== "string") {
    config.oauthCallbackPath = getOAuthCallbackPathForBase();
  }
  return config;
}

/** A never-ending SSE response that emits a frame on every list change. */
function serverEventsStream(signal: AbortSignal | null): Response {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(": connected\n\n"));
      unsubscribe = onServersChanged(() => {
        controller.enqueue(encoder.encode("data: changed\n\n"));
      });
      signal?.addEventListener("abort", () => {
        unsubscribe?.();
        controller.close();
      });
    },
    cancel() {
      unsubscribe?.();
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "text/event-stream" },
  });
}

function handleServers(
  method: string,
  segments: string[],
  body: unknown,
): Response {
  try {
    const [, id] = segments;
    if (id === undefined) {
      if (method === "GET") return json(readServers());
      if (method === "POST") {
        addServer(body);
        return json({ ok: true });
      }
    } else if (id === "order" && method === "PUT") {
      reorderServers(body);
      return json({ ok: true });
    } else if (method === "PUT") {
      updateServer(decodeURIComponent(id), body);
      return json({ ok: true });
    } else if (method === "DELETE") {
      removeServer(decodeURIComponent(id));
      return json({ ok: true });
    }
    return errorResponse(405, "Method not allowed");
  } catch (error) {
    if (error instanceof ServerStoreError) {
      return errorResponse(error.status, error.message);
    }
    throw error;
  }
}

function handleStorage(
  method: string,
  storeId: string | undefined,
  body: unknown,
): Response {
  if (!storeId || !validateStoreId(storeId)) {
    return errorResponse(400, "Invalid storeId");
  }
  if (method === "GET") {
    if (storeId === CLIENT_STORE_ID) return json(readClientStore());
    return json(readJsonStore(storeId) ?? {});
  }
  if (method === "POST") {
    if (body === undefined) return errorResponse(400, "Invalid JSON body");
    writeJsonStore(storeId, body);
    return json({ ok: true });
  }
  if (method === "DELETE") {
    deleteJsonStore(storeId);
    return json({ ok: true });
  }
  return errorResponse(405, "Method not allowed");
}

/** Serve one `/api/*` request. `pathname` starts with `/api/`. */
export async function handleApiRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const segments = url.pathname.slice(API_PREFIX.length).split("/");
  const [area] = segments;
  const body =
    method === "GET" || method === "HEAD" ? undefined : await readBody(request);

  switch (area) {
    case "config":
      return json(configPayload());
    case "servers":
      if (segments[1] === "events" && method === "GET") {
        return serverEventsStream(request.signal);
      }
      return handleServers(method, segments, body);
    case "storage":
      return handleStorage(method, segments[1], body);
    case "log":
      return json({ ok: true });
    case "mcp":
      // Sessions live in this page, not in a backend: nothing to list.
      if (segments[1] === "sessions" && method === "GET") return json([]);
      return errorResponse(404, "Not available in the browser");
    case "import-source":
      return errorResponse(
        404,
        "Importing another client's config reads local files, which a web page cannot do",
      );
    case "app-document":
      return errorResponse(503, "App-origin hosting is not available");
    default:
      return errorResponse(404, "Not found");
  }
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function isPageApiUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw, window.location.href);
  } catch {
    return false;
  }
  return (
    url.origin === window.location.origin &&
    url.pathname.startsWith(API_PREFIX)
  );
}

let installCount = 0;
let pageFetch: typeof fetch | undefined;

/**
 * Route this page's same-origin `/api/*` fetches to `handleApiRequest`.
 * Reference-counted so nested mounts share one patch; the returned function
 * undoes this call's share and restores the original fetch on the last.
 */
export function installApiInterceptor(): () => void {
  if (installCount === 0) {
    const original = globalThis.fetch;
    pageFetch = original;
    globalThis.fetch = (input, init) => {
      if (isPageApiUrl(requestUrl(input))) {
        return handleApiRequest(new Request(input, init));
      }
      return original(input, init);
    };
  }
  installCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    installCount -= 1;
    if (installCount === 0 && pageFetch) {
      globalThis.fetch = pageFetch;
      pageFetch = undefined;
    }
  };
}

/** The page's fetch as it was before the interceptor, for outbound calls. */
export function getUninterceptedFetch(): typeof fetch {
  const fetchFn = pageFetch ?? globalThis.fetch;
  return (...args) => fetchFn(...args);
}
