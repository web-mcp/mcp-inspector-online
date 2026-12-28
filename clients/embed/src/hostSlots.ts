/**
 * Content the host page puts into the Inspector's UI. Passed down by
 * `InspectorApp` through context, not through `./runtime`, so it follows the
 * host's re-renders and never re-runs the runtime setup.
 */

import { createContext, useContext, type ReactNode } from "react";

export const MonitorPlaceholderSlot = createContext<ReactNode>(null);

export function useMonitorPlaceholderSlot(): ReactNode {
  return useContext(MonitorPlaceholderSlot);
}
