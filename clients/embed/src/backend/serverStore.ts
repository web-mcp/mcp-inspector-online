/**
 * The in-page server list: the `/api/servers` contract of
 * `core/mcp/remote/node/server.ts`, kept in `localStorage` instead of
 * `mcp.json`.
 *
 * Only the semantics the web client relies on are reproduced — add (409 on a
 * duplicate id), update with rename and the preserve / clear / apply settings
 * intents, remove, and reorder. What the Node routes add on top exists for a
 * file other processes share (write locks, mtime tracking, keychain-split
 * secrets); a page is the only writer of its own storage, so none of it
 * applies. Entries are stored in the on-disk `StoredMCPServer` shape so the
 * same `mcpConfigToServerEntries` the client runs reads them back unchanged.
 */

import {
  inspectorSettingsToStoredFields,
  normalizeServerType,
  storedFieldsToInspectorSettings,
  stripInspectorFields,
  INSPECTOR_FIELD_KEYS,
} from "@inspector/core/mcp/serverList.js";
import type {
  InspectorServerSettings,
  MCPConfig,
  StoredMCPServer,
} from "@inspector/core/mcp/types.js";
import { validateStoreId } from "@inspector/core/storage/store-id.js";
import { isRecord } from "@inspector/core/json/isRecord.js";
import { readJsonStore, writeJsonStore } from "./kvStore";

const SERVERS_STORE_ID = "servers";

/** Widened so an arbitrary request key can be looked up in it. */
const INSPECTOR_KEYS: ReadonlySet<string> = INSPECTOR_FIELD_KEYS;

/** A failed write, carrying the HTTP status the Node route would answer. */
export class ServerStoreError extends Error {
  readonly status: 400 | 404 | 409;

  constructor(status: 400 | 404 | 409, message: string) {
    super(message);
    this.name = "ServerStoreError";
    this.status = status;
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();

/** Subscribe to list changes (the in-page `/api/servers/events`). */
export function onServersChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitChanged(): void {
  for (const listener of listeners) listener();
}

export function readServers(): MCPConfig {
  const stored = readJsonStore(SERVERS_STORE_ID);
  if (isRecord(stored) && isRecord(stored.mcpServers)) {
    // Written only by `writeServers` below, so the shape is ours; a
    // hand-edited value that is not a record of records reads as empty.
    return { mcpServers: stored.mcpServers as MCPConfig["mcpServers"] };
  }
  return { mcpServers: {} };
}

function writeServers(config: MCPConfig): void {
  writeJsonStore(SERVERS_STORE_ID, config);
  emitChanged();
}

function assertId(id: unknown, label = "id"): asserts id is string {
  if (typeof id !== "string" || !validateStoreId(id)) {
    throw new ServerStoreError(
      400,
      `Invalid ${label}: must be non-empty, contain only alphanumeric, hyphen, or underscore`,
    );
  }
}

function asSettings(raw: unknown): InspectorServerSettings | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isRecord(raw)) {
    throw new ServerStoreError(400, "settings must be an object");
  }
  // The page's own client built this object from the same types; the Node
  // route validates because a file on disk can be written by anyone.
  return raw as unknown as InspectorServerSettings; // double cast: `isRecord` narrows to Record<string, unknown>, which TS cannot relate to the settings interface; the value is the client's own serialized InspectorServerSettings
}

/** `buildStoredEntry` from the Node backend: config keys + settings fields. */
function buildStoredEntry(
  config: unknown,
  settings: InspectorServerSettings | undefined,
): StoredMCPServer {
  const configOnly: Record<string, unknown> = {};
  if (isRecord(config)) {
    for (const [k, v] of Object.entries(config)) {
      // Inspector fields travel in `settings`, never nested in `config`.
      if (k === "settings" || INSPECTOR_KEYS.has(k)) continue;
      configOnly[k] = v;
    }
  }
  const stored = normalizeServerType(
    configOnly as Record<string, unknown> & { type?: string },
  ) as StoredMCPServer;
  if (settings) Object.assign(stored, inspectorSettingsToStoredFields(settings));
  return stored;
}

export function addServer(body: unknown): void {
  if (!isRecord(body)) throw new ServerStoreError(400, "Invalid JSON body");
  assertId(body.id);
  if (!isRecord(body.config)) {
    throw new ServerStoreError(400, "Missing or invalid config");
  }
  const current = readServers();
  if (Object.hasOwn(current.mcpServers, body.id)) {
    throw new ServerStoreError(409, `Server '${body.id}' already exists`);
  }
  current.mcpServers[body.id] = buildStoredEntry(
    body.config,
    asSettings(body.settings),
  );
  writeServers(current);
}

export function updateServer(originalId: string, body: unknown): void {
  assertId(originalId);
  if (!isRecord(body)) throw new ServerStoreError(400, "Invalid JSON body");
  if (body.config !== undefined && !isRecord(body.config)) {
    throw new ServerStoreError(400, "Invalid config");
  }
  const newId = body.id === undefined ? originalId : body.id;
  assertId(newId, "new id");

  const current = readServers();
  const existing = current.mcpServers[originalId];
  if (!Object.hasOwn(current.mcpServers, originalId) || !existing) {
    throw new ServerStoreError(404, `Server '${originalId}' not found`);
  }
  if (newId !== originalId && Object.hasOwn(current.mcpServers, newId)) {
    throw new ServerStoreError(409, `Server '${newId}' already exists`);
  }

  // undefined = keep what is stored, null = clear, object = replace.
  const nextSettings =
    body.settings === undefined
      ? storedFieldsToInspectorSettings(existing)
      : asSettings(body.settings);
  const nextConfig =
    body.config !== undefined ? body.config : stripInspectorFields(existing);

  // Rebuild the record so a rename keeps the entry in its list position.
  const next: MCPConfig["mcpServers"] = {};
  for (const [id, entry] of Object.entries(current.mcpServers)) {
    if (id === originalId) {
      next[newId] = buildStoredEntry(nextConfig, nextSettings);
    } else {
      next[id] = entry;
    }
  }
  writeServers({ mcpServers: next });
}

export function removeServer(id: string): void {
  assertId(id);
  const current = readServers();
  if (!Object.hasOwn(current.mcpServers, id)) {
    throw new ServerStoreError(404, `Server '${id}' not found`);
  }
  delete current.mcpServers[id];
  writeServers(current);
}

export function reorderServers(body: unknown): void {
  if (
    !isRecord(body) ||
    !Array.isArray(body.order) ||
    !body.order.every((id): id is string => typeof id === "string")
  ) {
    throw new ServerStoreError(400, "order must be an array of ids");
  }
  const current = readServers();
  const next: MCPConfig["mcpServers"] = {};
  for (const id of body.order) {
    const entry = current.mcpServers[id];
    if (entry) next[id] = entry;
  }
  // Ids the caller left out keep their relative order at the end.
  for (const [id, entry] of Object.entries(current.mcpServers)) {
    if (!Object.hasOwn(next, id)) next[id] = entry;
  }
  writeServers({ mcpServers: next });
}
