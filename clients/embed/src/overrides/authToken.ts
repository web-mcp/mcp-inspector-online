/**
 * Embed override of `clients/web/src/lib/authToken.ts`: upstream's module,
 * except that the OAuth redirect URI can be one the host names.
 *
 * Upstream's redirect URI is always this page's origin plus the callback path.
 * Some authorization servers refuse a redirect URI that is not http(s), which
 * rules out a `chrome-extension://` page. Such a host passes
 * `oauthRedirectUrl`, an https page that sends `code` / `state` back to the
 * callback path in the same tab (the Web MCP extension uses
 * mcp.ziziyi.com/oauth/extension-callback). The same URI goes into the
 * authorization request, the token exchange and the settings form, so they
 * keep agreeing; the landing check still uses the callback path
 * (`./oauthCallbackPath`).
 */

import type { RedirectUrlProvider } from "@inspector/core/auth/index.js";
import * as upstream from "@inspector/web/lib/authToken";
import { getHostOAuthRedirectUrl } from "../runtime";

export const { getAuthToken } = upstream;

export const redirectUrlProvider: RedirectUrlProvider = {
  getRedirectUrl: () =>
    getHostOAuthRedirectUrl() ??
    upstream.redirectUrlProvider.getRedirectUrl(),
};
