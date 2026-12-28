/**
 * Replaces `clients/web/src/components/elements/CopyrightBadge/CopyrightBadge`.
 *
 * Upstream's footer reads "Copyright © Model Context Protocol a Series of LF
 * Projects, LLC.", which on a host's page claims the page for the project.
 * The embed credits the project instead, linking to the Inspector's source.
 * The license notices themselves travel with the code (LICENSE), which is
 * what the license asks for.
 */

import { Anchor, Text } from "@mantine/core";

export const COPYRIGHT_NOTICE = "Built on the open-source MCP Inspector";

const INSPECTOR_REPO = "https://github.com/modelcontextprotocol/inspector";

// Same `copyrightBadge` variant (src/theme/Text.ts) as upstream's notice.
const CopyrightText = Text.withProps({ variant: "copyrightBadge" });

const RepoLink = Anchor.withProps({
  href: INSPECTOR_REPO,
  target: "_blank",
  rel: "noopener",
  c: "inherit",
  fz: "inherit",
  underline: "hover",
});

export function CopyrightBadge() {
  return (
    <CopyrightText>
      Built on the open-source <RepoLink>MCP Inspector</RepoLink>
    </CopyrightText>
  );
}
