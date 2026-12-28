/**
 * Let a CORS-refused standalone notification stream degrade the connection
 * instead of failing it.
 *
 * After `initialize`, the SDK's Streamable HTTP transport opens the optional
 * standalone `GET` stream. A server that does not offer one answers 405, which
 * the SDK takes as "no stream" and carries on with POST-only traffic. But
 * servers commonly send that 405 without CORS headers (learn.microsoft.com/api/mcp
 * allows `GET` in its preflight, then sends a bare 405), and a browser hands
 * the page a `TypeError` instead of the response. The SDK reports that through
 * `transport.onerror`, and `InspectorClient` marks the connection failed —
 * while every POST still works. The Node clients never meet this: they are
 * not subject to CORS.
 *
 * So for that one request, and only when the browser refused it outright, the
 * refusal reaches the SDK as the same "no standalone stream" signal
 * `suppressNotificationStream` uses (a local 405). This layer sits *above* the
 * fetch tracker, so the Network log keeps the real failed request and
 * `InspectorClient` still records the stream as refused, which Connection Info
 * shows; only the SDK's branch changes. The match is the shared
 * `isStandaloneStreamRequest`: the MCP endpoint, `Accept: text/event-stream`,
 * no `Last-Event-ID`. A resumption `GET` or an OAuth metadata `GET` that fails
 * still fails, and so does any error other than a network-level `TypeError`.
 */

import { isStandaloneStreamRequest } from "@inspector/core/mcp/node/suppressNotificationStreamFetch.js";

const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

export function createStandaloneStreamFallbackFetch(
  baseFetch: typeof fetch,
  endpoint: URL,
): typeof fetch {
  return async (input, init) => {
    try {
      return await baseFetch(input, init);
    } catch (error) {
      if (
        !(error instanceof TypeError) ||
        isAbort(error) ||
        !isStandaloneStreamRequest(input, init, endpoint)
      ) {
        throw error;
      }
      return new Response(null, {
        status: 405,
        statusText: "Method Not Allowed (stream request refused by the browser)",
      });
    }
  };
}
