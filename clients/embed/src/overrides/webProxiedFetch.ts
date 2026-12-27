/**
 * Embed override of `clients/web/src/lib/webProxiedFetch.ts`.
 *
 * The web client sends authorization-server requests that have no live client
 * (clearing and revoking a stored server's OAuth state) through the backend's
 * `/api/fetch`. In the page they go out on the embed's outbound fetch — the
 * host's proxy when it supplied one, otherwise the browser's own fetch.
 */

import { outboundFetch } from "../runtime";
import type { getWebProxiedFetch as Original } from "@inspector/web/lib/webProxiedFetch";

export const getWebProxiedFetch: typeof Original = () => outboundFetch;
