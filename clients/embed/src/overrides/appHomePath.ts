/**
 * Embed override of `clients/web/src/lib/appHomePath.ts`.
 *
 * After an OAuth callback the web client replaces the URL with the app's
 * home. Upstream that is `/`; a host serves the Inspector under its own path
 * (`/inspector`, or an extension's `/inspector.html`), where `/` is another
 * page and a reload would leave the app. So it is the host's app path.
 */

import type { getAppHomePath as Original } from "@inspector/web/lib/appHomePath";
import { getAppPath } from "../runtime";

export const getAppHomePath: typeof Original = () => getAppPath();
