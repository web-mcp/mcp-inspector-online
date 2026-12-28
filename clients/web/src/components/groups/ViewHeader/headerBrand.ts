// web-mcp: the header logo, where it links and what it is called, in one
// module so the embed can put its host's brand there
// (clients/embed/src/overrides/headerBrand.ts). Upstream's values otherwise.

import mcpLogo from "../../../theme/assets/MCP.svg";
import mcpLogoDark from "../../../theme/assets/MCP-dark.svg";

export interface HeaderBrand {
  /** Logo image for the current color scheme. */
  src: string;
  href: string;
  /** Tooltip, and the logo's alt text. */
  label: string;
}

export function getHeaderBrand(colorScheme: "light" | "dark"): HeaderBrand {
  return {
    src: colorScheme === "dark" ? mcpLogoDark : mcpLogo,
    href: "https://modelcontextprotocol.io",
    label: "MCP Documentation",
  };
}
