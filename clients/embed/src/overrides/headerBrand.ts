/**
 * Replaces `clients/web/src/components/groups/ViewHeader/headerBrand`.
 *
 * The header logo is the host's when it passed `brandLogo`, `brandLink` and
 * `brandName` (see `../runtime`): the page is the host's product, built on
 * the Inspector, and the MCP logo linking to modelcontextprotocol.io would
 * present it as the project's own. Without them, upstream's values stay.
 */

import {
  getHeaderBrand as getUpstreamBrand,
  type HeaderBrand,
} from "@inspector/web/components/groups/ViewHeader/headerBrand";
import { getBrand } from "../runtime";

export type { HeaderBrand };

export function getHeaderBrand(colorScheme: "light" | "dark"): HeaderBrand {
  const brand = getBrand();
  if (!brand) return getUpstreamBrand(colorScheme);
  return {
    src: colorScheme === "dark" ? brand.logoDark : brand.logo,
    href: brand.link,
    label: brand.name,
  };
}
