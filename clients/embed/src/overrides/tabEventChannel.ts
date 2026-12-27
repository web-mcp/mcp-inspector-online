/**
 * Embed override of `clients/web/src/lib/tabEventChannel.ts`.
 *
 * The web client's tab channel holds one SSE stream to the backend that
 * multiplexes server-list changes, webhook deliveries and remote MCP session
 * events. In the page there is no backend to stream from: the server list
 * changes in this page's own store, webhooks have no receiver, and sessions
 * are direct. So the channel is never started — nothing is fetched and it can
 * never read as starved — and server-list changes are wired to the in-page
 * store instead.
 */

import { TabEventChannel } from "@inspector/core/mcp/remote/index.js";
import { onServersChanged } from "../backend/serverStore";
import type { getTabEventChannel as Original } from "@inspector/web/lib/tabEventChannel";

class LocalTabEventChannel extends TabEventChannel {
  override onServersChange(listener: () => void): () => void {
    return onServersChanged(listener);
  }

  /** Nothing to probe: the stream is never opened. */
  override probe(): void {}
}

let channel: LocalTabEventChannel | undefined;

export const getTabEventChannel: typeof Original = (): TabEventChannel => {
  channel ??= new LocalTabEventChannel({ baseUrl: window.location.origin });
  return channel;
};
