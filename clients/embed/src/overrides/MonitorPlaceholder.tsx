/**
 * Replaces `clients/web/src/components/views/InspectorView/MonitorPlaceholder`.
 *
 * Same placeholder for the monitoring column before a connection, plus a link
 * to the host's server directory (`serversLink`, opened in a new tab so this
 * tab's servers stay as they are) and whatever the host passes as
 * `monitorPlaceholder`. The panel scrolls when that content is taller than
 * the column.
 */

import { Button, Paper, ScrollArea, Stack, Text, Title } from "@mantine/core";
import { MdTravelExplore } from "react-icons/md";
import { getServersLink } from "../runtime";
import { useMonitorPlaceholderSlot } from "../hostSlots";

// Inset and surfaced like the monitoring screens' own panels, so the column
// looks the same before and after a server connects.
const PlaceholderFrame = Stack.withProps({
  h: "100%",
  p: "xl",
});

// No padding of its own: the scroll area spans the panel, so its scrollbar
// sits in the panel's edge instead of inside the padding.
const PlaceholderPanel = Paper.withProps({
  withBorder: true,
  flex: 1,
  mih: 0,
  bg: "var(--inspector-surface-base)",
});

// Mantine's overlay scrollbar, as the monitoring screens use, shown only on
// hover, for when the host's content is taller than the column. The content
// wrapper (a table) takes the viewport's full height and grows past it, so
// the stack below can center in it while it fits.
const PlaceholderScroll = ScrollArea.withProps({
  h: "100%",
  type: "hover",
  scrollbarSize: 6,
  offsetScrollbars: false,
  styles: { content: { height: "100%" } },
});

// At least the viewport's height, so it centers while it fits; past that it
// grows and scrolls, and `safe center` keeps its top from being cut off.
const PlaceholderStack = Stack.withProps({
  mih: "100%",
  p: "lg",
  gap: "xs",
  justify: "safe center",
  align: "center",
  ta: "center",
});

const PlaceholderTitle = Title.withProps({
  order: 2,
  size: "h5",
});

const PlaceholderText = Text.withProps({
  size: "sm",
  c: "dimmed",
  maw: 320,
});

const ServersButton = Button.withProps({
  component: "a",
  target: "_blank",
  rel: "noopener",
  variant: "light",
  size: "sm",
  mt: "md",
  leftSection: <MdTravelExplore size={18} />,
});

export function MonitorPlaceholder() {
  const href = getServersLink();
  const extra = useMonitorPlaceholderSlot();
  return (
    <PlaceholderFrame>
      <PlaceholderPanel>
        <PlaceholderScroll>
          <PlaceholderStack>
            <PlaceholderTitle>Logs, Protocol and Network</PlaceholderTitle>
            <PlaceholderText>
              Connect a server to follow its log messages, the JSON-RPC traffic
              and the HTTP requests here.
            </PlaceholderText>
            {href && <ServersButton href={href}>Find MCP servers</ServersButton>}
            {extra}
          </PlaceholderStack>
        </PlaceholderScroll>
      </PlaceholderPanel>
    </PlaceholderFrame>
  );
}
