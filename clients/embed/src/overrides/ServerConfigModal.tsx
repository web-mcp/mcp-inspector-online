/**
 * Replaces `clients/web/src/components/groups/ServerConfigModal/ServerConfigModal`
 * for a browser, which cannot spawn a local process: stdio is greyed out
 * (`disabledTransports`), and the Add server dialog opens on Streamable HTTP.
 * The dialog is the upstream one; for an "add" with no starting config this
 * wrapper hands it a Streamable HTTP config with an empty URL, which
 * `configToFormState` turns into that form. Editing an existing stdio entry
 * (say, one imported from a config file) still shows it as stdio.
 */

import { ServerConfigModal as UpstreamServerConfigModal } from "@inspector/web/components/groups/ServerConfigModal/ServerConfigModal";
import type {
  ServerConfigModalProps,
  TransportChoice,
} from "@inspector/web/components/groups/ServerConfigModal/ServerConfigModal";
import type { MCPServerConfig } from "@inspector/core/mcp/types.js";

export * from "@inspector/web/components/groups/ServerConfigModal/ServerConfigModal";

// Module scope: the dialog memoizes its form on `initialConfig`, so it must
// be the same object on every render.
const NEW_SERVER: MCPServerConfig = { type: "streamable-http", url: "" };
const BROWSER_UNSUPPORTED: readonly TransportChoice[] = ["stdio"];

export function ServerConfigModal(props: ServerConfigModalProps) {
  const initialConfig =
    props.mode === "add" && props.initialConfig === undefined
      ? NEW_SERVER
      : props.initialConfig;
  return (
    <UpstreamServerConfigModal
      disabledTransports={BROWSER_UNSUPPORTED}
      {...props}
      initialConfig={initialConfig}
    />
  );
}
