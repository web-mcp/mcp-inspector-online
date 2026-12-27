/**
 * Embed override of `clients/web/src/lib/oauthCallbackPath.ts`: a thin wrapper
 * that lets the host fix the OAuth callback path.
 *
 * Upstream validates the path against its Node server's routing — no file
 * extension (the server answers those with static files), nothing under
 * `/api` — and falls back to `/oauth/callback` for anything else. The embed
 * has no server, and a host without a router can only serve a real file: the
 * extension's callback is `/oauth-callback.html`, which upstream rejects, so
 * the redirect URI silently pointed at a page that does not exist there.
 *
 * So when the host passes `oauthCallbackPath`, that path is used for both the
 * redirect URI and the landing check, whatever `client.json` says. Otherwise
 * everything is upstream's own module (imported by its real path, which the
 * override resolver leaves alone), so upstream fixes keep flowing in; the
 * in-page backend seeds `client.json` with `<basePath>/oauth/callback` for
 * that case (see `../backend/router.ts`).
 */

import * as upstream from "@inspector/web/lib/oauthCallbackPath";
import { getHostOAuthCallbackPath } from "../runtime";

export const {
  OAUTH_CALLBACK_PATH_KEY,
  setOAuthCallbackPath,
  resetOAuthCallbackPathForTests,
} = upstream;

export const getOAuthCallbackPath: typeof upstream.getOAuthCallbackPath = () =>
  getHostOAuthCallbackPath() ?? upstream.getOAuthCallbackPath();

export const isOAuthCallbackPathname: typeof upstream.isOAuthCallbackPathname =
  (pathname) => pathname === getOAuthCallbackPath();
