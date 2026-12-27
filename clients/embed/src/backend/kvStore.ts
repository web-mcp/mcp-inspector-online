/**
 * `localStorage`-backed JSON stores for the in-page backend.
 *
 * The Node backend keeps each store in a file under `~/.mcp-inspector`; a page
 * has no file system, so each store id maps to one `localStorage` key under the
 * host's prefix instead. Reads tolerate a missing or corrupt value by returning
 * `undefined`, the same "no file yet" answer the Node backend gives.
 */

import { getStoragePrefix } from "../runtime";

function keyFor(storeId: string): string {
  return `${getStoragePrefix()}:${storeId}`;
}

export function readJsonStore(storeId: string): unknown {
  try {
    const raw = window.localStorage.getItem(keyFor(storeId));
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    // Unavailable storage (privacy mode) or a hand-edited, unparseable value:
    // both read as an empty store rather than breaking the whole app.
    return undefined;
  }
}

export function writeJsonStore(storeId: string, value: unknown): void {
  window.localStorage.setItem(keyFor(storeId), JSON.stringify(value));
}

export function deleteJsonStore(storeId: string): void {
  window.localStorage.removeItem(keyFor(storeId));
}
