/**
 * The header's Active Sessions button, which opens the modal listing every
 * MCP session the web backend holds (#2831).
 *
 * Its own module so that a host without that backend (the embeddable
 * Inspector, where each tab connects to servers directly and there are no
 * backend sessions to list) can replace this one control without touching
 * the rest of `ViewHeader`.
 */

import { ActionIcon, Tooltip } from "@mantine/core";
import { MdLan } from "react-icons/md";

export interface ActiveSessionsButtonProps {
  onOpen: () => void;
}

const ActiveSessionsToggle = ActionIcon.withProps({
  variant: "subtle",
  size: 36,
  "aria-label": "Active sessions",
});

export function ActiveSessionsButton({ onOpen }: ActiveSessionsButtonProps) {
  return (
    <Tooltip label="Active sessions">
      <ActiveSessionsToggle onClick={onOpen}>
        <MdLan size={20} />
      </ActiveSessionsToggle>
    </Tooltip>
  );
}
