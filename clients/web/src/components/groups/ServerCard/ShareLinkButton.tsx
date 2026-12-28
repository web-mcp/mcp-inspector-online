// web-mcp: a slot after the server card's copy button for a link that opens
// this server in the Inspector. Nothing here: a local Inspector's URL is not
// one anyone else can open. The embed replaces this module
// (clients/embed/src/overrides/ShareLinkButton.tsx) with the real button.

import type { MCPServerConfig } from "@inspector/core/mcp/types.js";

export interface ShareLinkButtonProps {
  /** The server entry's id. */
  id: string;
  config: MCPServerConfig;
}

export function ShareLinkButton(_props: ShareLinkButtonProps) {
  return null;
}
