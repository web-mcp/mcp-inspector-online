/**
 * Replaces `clients/web/src/components/groups/ViewHeader/ActiveSessionsButton`.
 *
 * Active Sessions lists the sessions the Node backend holds; in the page each
 * tab connects to servers directly, so that list is always empty. The header
 * slot instead links to the host's server directory (`serversLink`), opened
 * in a new tab so this tab's connections survive. With no link it renders
 * nothing.
 */

import { ActionIcon, Tooltip } from "@mantine/core";
import { MdTravelExplore } from "react-icons/md";
import type { ActiveSessionsButtonProps } from "@inspector/web/components/groups/ViewHeader/ActiveSessionsButton";
import { getServersLink } from "../runtime";

export type { ActiveSessionsButtonProps };

const ServersLink = ActionIcon.withProps({
  component: "a",
  target: "_blank",
  rel: "noopener",
  variant: "subtle",
  size: 36,
  "aria-label": "Find MCP servers",
});

// The prop is upstream's contract; the link has nothing to open in the page.
export function ActiveSessionsButton(_props: ActiveSessionsButtonProps) {
  const href = getServersLink();
  if (!href) return null;
  return (
    <Tooltip label="Find MCP servers">
      <ServersLink href={href}>
        <MdTravelExplore size={20} />
      </ServersLink>
    </Tooltip>
  );
}
