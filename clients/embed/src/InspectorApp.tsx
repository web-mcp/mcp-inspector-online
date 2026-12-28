/**
 * The embeddable Inspector: the web client's `App`, mounted the way
 * `clients/web/src/main.tsx` mounts it (project theme, CSS-variable resolver,
 * notifications), but inside a host page's React tree and against the in-page
 * backend instead of the Node one.
 *
 * Mounting installs the `/api/*` interceptor and the runtime settings; both are
 * released on unmount. The component renders nothing until they are in place,
 * because `App` issues its first `/api/config` and `/api/servers` reads during
 * its first effects.
 */

import { useEffect, useLayoutEffect, useState } from "react";
import { Box, MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import App from "@inspector/web/App";
import { theme } from "@inspector/web/theme/theme";
import { cssVariablesResolver } from "@inspector/web/theme/cssVariables";
import { installApiInterceptor } from "./backend/router";
import { configureEmbedRuntime, setEmbedFetch } from "./runtime";
import { prepareServerLink } from "./serverLink";
import { MonitorPlaceholderSlot } from "./hostSlots";
import type {
  InspectorApp as PublicInspectorApp,
  InspectorAppProps,
} from "../types";

export const InspectorApp: typeof PublicInspectorApp = function InspectorApp({
  fetch: fetchFn,
  basePath,
  appPath,
  oauthCallbackPath,
  oauthRedirectUrl,
  storagePrefix,
  version,
  sandboxUrl,
  serversLink,
  shareLink,
  brandLogo,
  brandLogoDark,
  brandLink,
  brandName,
  monitorPlaceholder,
  forceColorScheme,
  defaultColorScheme = "auto",
  serverLinks = true,
}: InspectorAppProps) {
  const [ready, setReady] = useState(false);

  // Layout effect so the interceptor is live before any child effect runs.
  useLayoutEffect(() => {
    configureEmbedRuntime({
      fetch: fetchFn,
      basePath,
      appPath,
      oauthCallbackPath,
      oauthRedirectUrl,
      storagePrefix,
      version,
      sandboxUrl,
      serversLink,
      shareLink,
      brandLogo,
      brandLogoDark,
      brandLink,
      brandName,
    });
    const release = installApiInterceptor();
    setReady(true);
    return release;
    // fetch is synced separately below so swapping it never remounts App.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchFn is applied by the effect below without a remount
  }, [
    basePath,
    appPath,
    oauthCallbackPath,
    oauthRedirectUrl,
    storagePrefix,
    version,
    sandboxUrl,
    serversLink,
    shareLink,
    brandLogo,
    brandLogoDark,
    brandLink,
    brandName,
  ]);

  useEffect(() => {
    setEmbedFetch(fetchFn);
  }, [fetchFn]);

  // Rewrites a `?serverUrl=` link into the web client's deep-link form before
  // `App` mounts (see ./serverLink), then tidies the address bar once `App`
  // has parsed it — this parent effect runs after the children's. Read once:
  // `App` reads the URL on its first render only.
  const [clearServerLink] = useState(() =>
    serverLinks ? prepareServerLink() : undefined,
  );
  useEffect(() => {
    if (ready) clearServerLink?.();
  }, [ready, clearServerLink]);

  if (!ready) return null;

  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme={defaultColorScheme}
      forceColorScheme={forceColorScheme}
      cssVariablesResolver={cssVariablesResolver}
    >
      <Notifications position="bottom-right" />
      {/* Box, not a Mantine flex primitive: it only carries the mount class that reproduces the web client's `#root` containing block. */}
      <Box className="mcp-inspector-embed">
        <MonitorPlaceholderSlot.Provider value={monitorPlaceholder}>
          <App />
        </MonitorPlaceholderSlot.Provider>
      </Box>
    </MantineProvider>
  );
};
