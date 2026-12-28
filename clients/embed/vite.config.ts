/**
 * Library build of the embeddable Inspector: `clients/web/src` + `core/`,
 * bundled into one ESM module and one stylesheet, with `react` / `react-dom`
 * left to the host.
 *
 * Three pieces of wiring make the unmodified web client run in a host page:
 *
 *  1. **Module overrides.** Seven web `lib/` modules talk to the Node backend
 *     or assume the app is served at `/`,
 *     and core's schema validator needs `eval`, which strict-CSP hosts such as
 *     extension pages forbid. Any import that resolves to one of them is
 *     redirected to its counterpart in `src/overrides/`, so no upstream source is edited and a
 *     rebase onto a newer upstream conflicts nowhere. If upstream changes one
 *     of those modules' exports, the typecheck (`npm run typecheck`) fails.
 *  2. **One install.** `core/` and `clients/web/src` import bare packages they
 *     cannot resolve for themselves outside upstream's npm layout. Every bare
 *     import, from any file, resolves from this package's own install, the
 *     same single-copy guarantee upstream gets from its alias pins.
 *  3. **The Node built-in gate** from `clients/web` (#1769): a Node built-in
 *     reaching the browser bundle fails the build instead of shipping a stub.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { createBrowserExternalizedBuiltinGate } from "../web/server/browser-externalized-builtin-gate.ts";

const embedRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(embedRoot, "../..");
const webSrc = path.resolve(repoRoot, "clients/web/src");
const coreRoot = path.resolve(repoRoot, "core");
const entry = path.resolve(embedRoot, "src/index.ts");

/** Upstream module (extension-less) → embed replacement. */
const OVERRIDES = new Map([
  ...[
    "environmentFactory",
    "webProxiedFetch",
    "remoteOAuthStorage",
    "tabEventChannel",
    "oauthCallbackPath",
    "authToken",
    "appHomePath",
  ].map((name): [string, string] => [
    path.join(webSrc, "lib", name),
    path.resolve(embedRoot, "src/overrides", `${name}.ts`),
  ]),
  [
    path.join(coreRoot, "mcp", "linearPatternValidator"),
    path.resolve(embedRoot, "src/overrides/linearPatternValidator.ts"),
  ],
  [
    path.join(webSrc, "utils/deepLink"),
    path.resolve(embedRoot, "src/overrides/deepLink.ts"),
  ],
  [
    path.join(webSrc, "components/groups/ViewHeader/ActiveSessionsButton"),
    path.resolve(embedRoot, "src/overrides/ActiveSessionsButton.tsx"),
  ],
  [
    path.join(webSrc, "components/groups/ServerConfigModal/ServerConfigModal"),
    path.resolve(embedRoot, "src/overrides/ServerConfigModal.tsx"),
  ],
  [
    path.join(webSrc, "components/views/InspectorView/MonitorPlaceholder"),
    path.resolve(embedRoot, "src/overrides/MonitorPlaceholder.tsx"),
  ],
  [
    path.join(webSrc, "components/groups/ServerCard/ShareLinkButton"),
    path.resolve(embedRoot, "src/overrides/ShareLinkButton.tsx"),
  ],
  [
    path.join(webSrc, "components/groups/ViewHeader/headerBrand"),
    path.resolve(embedRoot, "src/overrides/headerBrand.ts"),
  ],
  [
    path.join(webSrc, "components/elements/CopyrightBadge/CopyrightBadge"),
    path.resolve(embedRoot, "src/overrides/CopyrightBadge.tsx"),
  ],
]);
const OVERRIDE_FILES = new Set(OVERRIDES.values());

const PEER_EXTERNALS = /^(react|react-dom)(\/.*)?$/;

function stripExtension(file: string): string {
  return file.replace(/\?.*$/, "").replace(/\.(ts|tsx|js)$/, "");
}

function isBareSpecifier(source: string): boolean {
  return (
    !source.startsWith(".") &&
    !source.startsWith("/") &&
    !source.startsWith("\0") &&
    !source.startsWith("@inspector/") &&
    !source.includes(":")
  );
}

function embedOverrides(): Plugin {
  return {
    name: "inspector-embed:overrides",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || isBareSpecifier(source)) return null;
      // An override that extends its original imports it by its real path.
      if (OVERRIDE_FILES.has(importer.replace(/\?.*$/, ""))) return null;
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      });
      if (!resolved) return null;
      const replacement = OVERRIDES.get(stripExtension(resolved.id));
      return replacement ?? null;
    },
  };
}

function singleInstall(): Plugin {
  return {
    name: "inspector-embed:single-install",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || !isBareSpecifier(source)) return null;
      if (PEER_EXTERNALS.test(source)) return null;
      if (importer.startsWith(embedRoot + path.sep)) return null;
      return this.resolve(source, entry, { ...options, skipSelf: true });
    },
  };
}

function browserExternalizedBuiltinGate(): Plugin {
  const gate = createBrowserExternalizedBuiltinGate();
  return {
    name: "inspector-embed:fail-on-browser-externalized-builtin",
    apply: "build",
    enforce: "pre",
    buildStart() {
      gate.reset();
    },
    onLog(_level, log) {
      gate.recordLog(log.message);
    },
    buildEnd(error) {
      if (!error) gate.assertClean();
    },
  };
}

/**
 * Library mode inlines every asset as base64, whatever `assetsInlineLimit`
 * says. For the web client's fonts that defeats their `unicode-range` split
 * (a browser would download all fifteen subsets inside the stylesheet), so
 * each inlined font is written back out as a file the stylesheet links to.
 */
function extractInlinedFonts(): Plugin {
  const DATA_FONT = /url\(\s*["']?data:font\/(woff2?);base64,([A-Za-z0-9+/=]+)["']?\s*\)/g;
  return {
    name: "inspector-embed:extract-inlined-fonts",
    apply: "build",
    // After vite:css-post, which emits the stylesheet in its own generateBundle.
    enforce: "post",
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== "asset" || !file.fileName.endsWith(".css")) continue;
        let index = 0;
        file.source = String(file.source).replace(
          DATA_FONT,
          (_match, ext: string, base64: string) => {
            const fileName = `fonts/font-${index++}.${ext}`;
            this.emitFile({
              type: "asset",
              fileName,
              source: Buffer.from(base64, "base64"),
            });
            return `url("./${fileName}")`;
          },
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [
    embedOverrides(),
    singleInstall(),
    react(),
    browserExternalizedBuiltinGate(),
    extractInlinedFonts(),
  ],
  resolve: {
    alias: [
      { find: /^@inspector\/core\//, replacement: `${coreRoot}/` },
      { find: /^@inspector\/web\//, replacement: `${webSrc}/` },
    ],
    dedupe: ["react", "react-dom"],
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    target: "es2023",
    outDir: "dist",
    emptyOutDir: true,
    // Hosts bundle and minify this again; their own maps are what matter.
    sourcemap: false,
    cssCodeSplit: false,
    lib: {
      entry,
      formats: ["es"],
      fileName: "index",
      cssFileName: "index",
    },
    rollupOptions: {
      external: (id) => PEER_EXTERNALS.test(id),
    },
  },
});
