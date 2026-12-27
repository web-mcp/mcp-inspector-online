/**
 * Embed override of `clients/web/src/lib/environmentFactory.ts`.
 *
 * Builds the `InspectorClientEnvironment` for a page that connects to MCP
 * servers directly instead of through the web backend:
 *   - transport: `createTransportBrowser` (SSE / Streamable HTTP from the page)
 *   - fetch: the embed's outbound fetch, so OAuth discovery, DCR and token
 *     requests take the same path as MCP traffic (the host's proxy, if any)
 *   - logger: core's silent logger (there is no backend log file to feed;
 *     the Network and Protocol panels are the record)
 *   - OAuth: `sessionStorage` storage, the core browser navigation, and the
 *     same per-tab PKCE flow store the web client uses
 *
 * The signature is the original's, so `useConnectionLifecycle` is unchanged.
 */

import type { InspectorClientEnvironment } from "@inspector/core/mcp/index.js";
import { BrowserNavigation } from "@inspector/core/auth/browser/index.js";
import type { RedirectUrlProvider } from "@inspector/core/auth/index.js";
import { createWebStoragePkceFlowStore } from "@inspector/core/auth/pkce-flow-store.js";
import { getBrowserOAuthStorage } from "@inspector/core/auth/browser/storage.js";
import { silentLogger } from "@inspector/core/logging/logger.js";
import { createTransportBrowser } from "../transport";
import { outboundFetch } from "../runtime";
import type {
  createWebEnvironment as Original,
  WebEnvironmentResult,
} from "@inspector/web/lib/environmentFactory";

export type { WebEnvironmentResult };

export const createWebEnvironment: typeof Original = (
  _authToken: string | undefined,
  redirectUrlProvider: RedirectUrlProvider,
  onBeforeOAuthRedirect?: (authorizationUrl: URL) => void,
): WebEnvironmentResult => {
  const environment: InspectorClientEnvironment = {
    transport: createTransportBrowser,
    fetch: outboundFetch,
    logger: silentLogger,
    oauth: {
      storage: getBrowserOAuthStorage(),
      navigation: new BrowserNavigation(undefined, onBeforeOAuthRedirect),
      redirectUrlProvider,
      flowStore: createWebStoragePkceFlowStore(),
    },
  };
  return { environment, logger: silentLogger };
};
