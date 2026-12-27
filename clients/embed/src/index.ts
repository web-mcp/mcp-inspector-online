/**
 * Public entry of the embeddable Inspector package. Hosts render
 * `InspectorApp` and import the stylesheet from `<package>/style.css`.
 */

import "./embed.css";

export { InspectorApp } from "./InspectorApp";
export type { InspectorAppProps } from "../types";
export { STDIO_UNSUPPORTED_MESSAGE } from "./transport";
