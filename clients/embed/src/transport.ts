/**
 * Browser transport factory: `createTransportNode`
 * (`core/mcp/node/transport.ts`) for a page that talks to MCP servers itself.
 *
 * The fetch stack is the same one, layer for layer and in the same order, so
 * the Network log, auth-challenge handling and the protocol workarounds behave
 * as they do in every other client — read the comments in the Node factory for
 * why each layer sits where it does. Two things differ, both because a page is
 * not a Node process:
 *
 *  - **No stdio.** A page cannot spawn a process; a stdio entry fails to
 *    connect with an explanation instead.
 *  - **The base fetch is the embed's outbound fetch** (`../runtime`), not the
 *    proxy-aware / destination-guarded Node fetch. It is the browser's own
 *    fetch unless the host supplied a proxying one (e.g. the extension's).
 */

import {
  assertServerUrlScheme,
  getServerType,
} from "@inspector/core/mcp/config.js";
import type {
  CreateTransport,
  InspectorServerSettings,
  SseServerConfig,
  StreamableHttpServerConfig,
} from "@inspector/core/mcp/types.js";
import { ChallengeAwareSSEClientTransport } from "@inspector/core/mcp/node/challengeAwareSseTransport.js";
import { LanguageMirroringStreamableHTTPClientTransport } from "@inspector/core/mcp/node/languageMirroringTransport.js";
import { createFetchTracker } from "@inspector/core/mcp/fetchTracking.js";
import {
  createAuthChallengeInterceptFetch,
  createAuthChallengeObserverFetch,
} from "@inspector/core/mcp/node/authChallengeFetch.js";
import { skipsIssuerMetadataValidation } from "@inspector/core/auth/ema/resourceContext.js";
import { createEventsMcpNameFetch } from "@inspector/core/extension/events/headers.js";
import { createNotificationHeadersFetch } from "@inspector/core/mcp/node/notificationHeadersFetch.js";
import { createSuppressNotificationStreamFetch } from "@inspector/core/mcp/node/suppressNotificationStreamFetch.js";
import { createCookieJarWrapper } from "@inspector/core/mcp/node/cookieJarFetch.js";
import { createSseLineCapFetch } from "@inspector/core/mcp/node/sseLineCapFetch.js";
import { createOriginScopedHeadersFetch } from "@inspector/core/mcp/node/originScopedHeadersFetch.js";
import { outboundFetch } from "./runtime";
import { createStandaloneStreamFallbackFetch } from "./standaloneStreamFallback";

export const STDIO_UNSUPPORTED_MESSAGE =
  "stdio servers run as a local process, which a web page cannot start. Use a Streamable HTTP or SSE server URL, or run the Inspector locally (npx @modelcontextprotocol/inspector).";

function headersFromSettings(
  settings: InspectorServerSettings | undefined,
): Record<string, string> | undefined {
  if (!settings || settings.headers.length === 0) return undefined;
  const out: Record<string, string> = {};
  for (const { key, value } of settings.headers) {
    if (key.trim() === "") continue;
    out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export const createTransportBrowser: CreateTransport = (
  config,
  options = {},
) => {
  const serverType = getServerType(config);
  if (serverType === "stdio") {
    throw new Error(STDIO_UNSUPPORTED_MESSAGE);
  }
  const {
    fetchFn: optionsFetchFn,
    onFetchRequest,
    onFetchResponseBody,
    onFetchStreamUpdate,
    authProvider,
    settings,
    interceptAuthChallenges = false,
    onAuthChallengeObserved,
  } = options;
  const wantsFetchTracking = Boolean(
    onFetchRequest || onFetchResponseBody || onFetchStreamUpdate,
  );

  const baseFetch = optionsFetchFn ?? outboundFetch;
  const skipIssuerMetadataValidation = skipsIssuerMetadataValidation({
    skipIssuerMetadataValidation: settings?.oauthSkipIssuerMetadataValidation,
    enterpriseManaged: settings?.enterpriseManaged,
    expectedIssuer: settings?.oauthExpectedIssuer,
  })
    ? { skipIssuerMetadataValidation: true }
    : {};
  const withChallengeObserver = (inner: typeof fetch): typeof fetch =>
    onAuthChallengeObserved
      ? createAuthChallengeObserverFetch(inner, onAuthChallengeObserved)
      : inner;
  const withTracking = (inner: typeof fetch): typeof fetch =>
    wantsFetchTracking
      ? createFetchTracker(inner, {
          trackRequest: onFetchRequest,
          updateResponseBody: onFetchResponseBody,
          updateStream: onFetchStreamUpdate,
        })
      : inner;
  const trackedBase = withTracking(
    withChallengeObserver(createSseLineCapFetch(baseFetch)),
  );
  const withCookieJar =
    settings?.cookieJar === true && "url" in config
      ? createCookieJarWrapper(new URL(config.url))
      : (inner: typeof fetch): typeof fetch => inner;
  const jarredBase = withCookieJar(trackedBase);
  const fetchWithOptionalAuthIntercept = interceptAuthChallenges
    ? createAuthChallengeInterceptFetch(jarredBase)
    : jarredBase;

  if (serverType === "sse") {
    const sseConfig = config as SseServerConfig;
    assertServerUrlScheme(sseConfig.url);
    const url = new URL(sseConfig.url);
    const configuredSseFetch = sseConfig.eventSourceInit?.fetch as
      | typeof fetch
      | undefined;
    const trackedFetch = configuredSseFetch
      ? withCookieJar(
          withTracking(
            withChallengeObserver(createSseLineCapFetch(configuredSseFetch)),
          ),
        )
      : fetchWithOptionalAuthIntercept;
    const headers = headersFromSettings(settings);
    const requestInit: RequestInit = {
      ...sseConfig.requestInit,
      ...(headers && { headers }),
    };
    const transport = new ChallengeAwareSSEClientTransport(url, {
      authProvider,
      ...skipIssuerMetadataValidation,
      eventSourceInit: {
        ...sseConfig.eventSourceInit,
        ...(headers && { headers }),
        fetch: trackedFetch,
      },
      requestInit,
      fetch: createOriginScopedHeadersFetch(
        fetchWithOptionalAuthIntercept,
        url.origin,
        requestInit.headers,
      ),
    });
    return { transport };
  }

  const httpConfig = config as StreamableHttpServerConfig;
  assertServerUrlScheme(httpConfig.url);
  const url = new URL(httpConfig.url);
  const headers = headersFromSettings(settings);
  const requestInit: RequestInit = {
    ...httpConfig.requestInit,
    ...(headers && { headers }),
  };
  const stampedFetch = createEventsMcpNameFetch(
    createNotificationHeadersFetch(fetchWithOptionalAuthIntercept),
  );
  // Browser-only, and above the tracker for the same reason as the suppression
  // below: the Network log records what really happened to the request, and
  // only the SDK sees the "no stream" answer (see ./standaloneStreamFallback).
  const streamSafeFetch = createStandaloneStreamFallbackFetch(
    stampedFetch,
    url,
  );
  const httpFetch =
    settings?.suppressNotificationStream === true
      ? createSuppressNotificationStreamFetch(streamSafeFetch, url)
      : streamSafeFetch;
  const transport = new LanguageMirroringStreamableHTTPClientTransport(url, {
    authProvider,
    ...skipIssuerMetadataValidation,
    requestInit,
    fetch: createOriginScopedHeadersFetch(
      httpFetch,
      url.origin,
      requestInit.headers,
    ),
    ...(settings?.oauthOnInsufficientScope && {
      onInsufficientScope: settings.oauthOnInsufficientScope,
    }),
  });
  return { transport };
};
