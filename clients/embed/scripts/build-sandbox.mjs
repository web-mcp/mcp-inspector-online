#!/usr/bin/env node
/**
 * Build the MCP Apps sandbox site: the upstream `clients/web/static/sandbox_proxy.html`,
 * rendered the way `clients/web/server/sandbox-controller.ts` renders it, as a
 * static site to deploy on an origin other than the Inspector's.
 *
 *   SANDBOX_EMBEDDER_ORIGINS=https://a.example,chrome-extension://<id> \
 *     node scripts/build-sandbox.mjs [outDir]
 *
 * Output (default `dist-sandbox/`):
 *   sandbox/index.html   the proxy page, served at `/sandbox/`
 *   _headers             Cloudflare Pages headers: the controller's
 *                        `frame-ancestors` CSP and no-store caching
 *
 * An entry may also be a bare extension scheme, `chrome-extension:` or
 * `moz-extension:`, admitting every extension of that browser: a Firefox
 * extension's origin is a per-install random UUID, so it cannot be listed, and
 * an unpacked build's ID differs from the store's. Admitting an embedder grants
 * it nothing (the app still runs in an opaque origin, and the page binds its
 * messaging to the one embedder that loaded it), so the list's job is keeping
 * arbitrary *websites* from framing the sandbox; web schemes stay exact.
 *
 * With no SANDBOX_EMBEDDER_ORIGINS the page keeps its loopback fallback
 * (`http://localhost|127.0.0.1` on any port) — what local development wants.
 *
 * `serve` mode (`node scripts/build-sandbox.mjs --serve [port]`) serves the
 * page on its own port (default 6275, the upstream sandbox port), so it is
 * cross-origin to a dev server on 3000/5173. It honours
 * SANDBOX_EMBEDDER_ORIGINS too — needed for an unpacked extension, whose
 * chrome-extension:// origin the loopback fallback does not admit.
 */

import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE = resolve(here, "../../web/static/sandbox_proxy.html");

// Same constants and grammar as server/sandbox-controller.ts.
const PLACEHOLDER = "/*INSPECTOR_EMBEDDER_ORIGINS*/ null";
const LOOPBACK_FRAME_ANCESTORS = ["http://127.0.0.1:*", "http://localhost:*"];
const CSP_HOST_SOURCE = /^[a-z][a-z0-9+.-]*:\/\/[^\s;,'"[\]*]+$/i;
// Bare schemes an entry may name, admitting every origin of that scheme.
const EXTENSION_SCHEMES = new Set(["chrome-extension:", "moz-extension:"]);
// The upstream check the scheme entries hook into; see renderSandbox.
const PAGE_CHECK = "ALLOWED_EMBEDDER_ORIGINS.includes(referrerOrigin)";

function parseOrigins(raw) {
  const list = (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const valid = [];
  for (const entry of list) {
    if (EXTENSION_SCHEMES.has(entry.toLowerCase())) {
      valid.push(entry.toLowerCase());
      continue;
    }
    if (!CSP_HOST_SOURCE.test(entry)) {
      throw new Error(`Not a valid origin for SANDBOX_EMBEDDER_ORIGINS: ${entry}`);
    }
    // chrome-extension:// URLs have no WHATWG origin; keep scheme://host.
    const url = new URL(entry);
    valid.push(`${url.protocol}//${url.host}`);
  }
  return valid;
}

/**
 * The page's allow-list as a JS expression. Exact origins alone stay a plain
 * array literal. With a scheme entry it is still an array (the page tests
 * `Array.isArray`), whose `includes` — the one call the page makes on it —
 * also admits an origin of a listed scheme. A scheme entry is a value of
 * EXTENSION_SCHEMES and nothing else, so no web origin is ever matched by it.
 */
function allowListExpression(origins) {
  const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c");
  const exact = origins.filter((o) => !EXTENSION_SCHEMES.has(o));
  const schemes = origins.filter((o) => EXTENSION_SCHEMES.has(o));
  if (schemes.length === 0) return json(exact);
  return `Object.assign(${json(exact)}, { includes(origin) {
        return Array.prototype.includes.call(this, origin) ||
          (typeof origin === "string" && ${json(schemes)}.some((s) =>
            origin.startsWith(s + "//") && origin.length > s.length + 2));
      } })`;
}

export function renderSandbox(origins) {
  const html = readFileSync(SOURCE, "utf8");
  if (!html.includes(PLACEHOLDER)) {
    throw new Error(`Upstream sandbox page no longer carries ${PLACEHOLDER}`);
  }
  // Scheme entries work only through this exact call; if upstream changes
  // how it checks the list, fail the build rather than silently lose them.
  if (!html.includes(PAGE_CHECK)) {
    throw new Error(`Upstream sandbox page no longer checks ${PAGE_CHECK}`);
  }
  const literal =
    origins.length > 0 ? allowListExpression(origins) : "null";
  const page = html.replace(PLACEHOLDER, () => literal);
  const ancestors = origins.length > 0 ? origins : LOOPBACK_FRAME_ANCESTORS;
  return { page, csp: `frame-ancestors ${ancestors.join(" ")}` };
}

const args = process.argv.slice(2);

if (args[0] === "--serve") {
  const port = Number(args[1] ?? 6275);
  const { page, csp } = renderSandbox(
    parseOrigins(process.env.SANDBOX_EMBEDDER_ORIGINS),
  );
  createServer((req, res) => {
    const path = (req.url ?? "").split("?", 1)[0];
    if (path !== "/sandbox" && path !== "/sandbox/") {
      res.writeHead(404).end("Not Found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": csp,
    });
    res.end(page);
  }).listen(port, "127.0.0.1", () => {
    console.log(`MCP Apps sandbox: http://127.0.0.1:${port}/sandbox/`);
  });
} else {
  const outDir = resolve(args[0] ?? join(here, "..", "dist-sandbox"));
  const origins = parseOrigins(process.env.SANDBOX_EMBEDDER_ORIGINS);
  const { page, csp } = renderSandbox(origins);
  mkdirSync(join(outDir, "sandbox"), { recursive: true });
  writeFileSync(join(outDir, "sandbox", "index.html"), page);
  writeFileSync(
    join(outDir, "_headers"),
    `/sandbox/*\n  Content-Security-Policy: ${csp}\n  Cache-Control: no-store\n  X-Content-Type-Options: nosniff\n`,
  );
  console.log(
    `Sandbox site written to ${outDir} (embedders: ${origins.length ? origins.join(", ") : "loopback fallback"})`,
  );
}
