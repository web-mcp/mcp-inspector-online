/**
 * Replaces `clients/web/src/components/groups/ServerCard/ShareLinkButton`.
 *
 * After the copy button on a remote server's card: copies a server link
 * (`<shareLink>?serverUrl=…&transport=…&name=…`, the form `../serverLink`
 * reads) that opens the Inspector with this server added and connected. Only
 * the URL, the transport and the entry's id go in: headers, OAuth settings
 * and tokens stay in this browser. Nothing for stdio entries, which a browser
 * cannot run, or when the host passed no `shareLink`.
 */

import {
  ActionIcon,
  CopyButton as MantineCopyButton,
  Tooltip,
} from "@mantine/core";
import { MdShare } from "react-icons/md";
import type { ShareLinkButtonProps } from "@inspector/web/components/groups/ServerCard/ShareLinkButton";
import { getShareLink } from "../runtime";

export type { ShareLinkButtonProps };

// Flush like the copy button beside it, so the two sit on the URL's line.
const ShareActionIcon = ActionIcon.withProps({
  variant: "subtle",
  p: 0,
  h: "auto",
  w: "auto",
});

function buildLink(
  base: string,
  { id, config }: ShareLinkButtonProps,
): string | undefined {
  if (config.type !== "streamable-http" && config.type !== "sse") {
    return undefined;
  }
  const url = new URL(base);
  url.search = new URLSearchParams({
    serverUrl: config.url,
    transport: config.type,
    name: id,
  }).toString();
  return url.href;
}

export function ShareLinkButton(props: ShareLinkButtonProps) {
  const base = getShareLink();
  const link = base && buildLink(base, props);
  if (!link) return null;
  return (
    <MantineCopyButton value={link}>
      {({ copied, copy }) => (
        <Tooltip label={copied ? "Link copied" : "Copy share link"}>
          <ShareActionIcon
            color={copied ? "green" : "var(--inspector-text-primary)"}
            onClick={copy}
            aria-label={copied ? "Share link copied" : "Copy share link"}
          >
            <MdShare size={16} />
          </ShareActionIcon>
        </Tooltip>
      )}
    </MantineCopyButton>
  );
}
