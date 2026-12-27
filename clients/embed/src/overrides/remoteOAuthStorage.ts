/**
 * Embed override of `clients/web/src/lib/remoteOAuthStorage.ts`.
 *
 * The web client keeps OAuth state in the backend's `oauth.json`, shared with
 * the CLI and TUI. A page has no such file, so OAuth state lives in this tab's
 * `sessionStorage` through core's `BrowserOAuthStorage`: it survives the
 * full-page OAuth redirect (same tab) but not the tab, which is the right
 * lifetime for tokens held by a public web page.
 *
 * `BrowserOAuthStorage` and `RemoteOAuthStorage` are the same
 * `OAuthStorageBase` over different persist backends and add no members, so
 * the original signatures are kept and callers are unaffected.
 */

import { getBrowserOAuthStorage } from "@inspector/core/auth/browser/storage.js";
import type { getWebRemoteOAuthStorage as Original } from "@inspector/web/lib/remoteOAuthStorage";

export const getWebRemoteOAuthStorage: typeof Original = () =>
  getBrowserOAuthStorage();
