// web-mcp: what the monitoring column shows before a server is connected. The
// column keeps its place (and width) while disconnected so connecting swaps
// its content instead of opening it, and the Servers pane never reflows. The
// embed replaces this module to add its own links (clients/embed/src/overrides).

import { Paper, Stack, Text, Title } from "@mantine/core";

// Inset and surfaced like the monitoring screens' own panels, so the column
// looks the same before and after a server connects.
const PlaceholderFrame = Stack.withProps({
  h: "100%",
  p: "xl",
});

const PlaceholderPanel = Paper.withProps({
  withBorder: true,
  flex: 1,
  p: "xl",
  bg: "var(--inspector-surface-base)",
});

const PlaceholderStack = Stack.withProps({
  h: "100%",
  gap: "xs",
  justify: "center",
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

export function MonitorPlaceholder() {
  return (
    <PlaceholderFrame>
      <PlaceholderPanel>
        <PlaceholderStack>
          <PlaceholderTitle>Logs, Protocol and Network</PlaceholderTitle>
          <PlaceholderText>
            Connect a server to follow its log messages, the JSON-RPC traffic
            and the HTTP requests here.
          </PlaceholderText>
        </PlaceholderStack>
      </PlaceholderPanel>
    </PlaceholderFrame>
  );
}
