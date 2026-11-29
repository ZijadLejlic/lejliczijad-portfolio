// The only way the rest of the site reaches the debug panel (P1.FX.19). `panel.ts` and its CSS are
// behind a dynamic import, so they sit in their own chunk that the browser downloads only when
// `?fx=debug` is in the URL. Nothing else may import `panel.ts` statically.

import { parseFxOverride } from '../core/capabilities';
import type { DebugPanel, DebugPanelOptions, DebugSources } from './panel';

/** True when the URL asks for the panel (`?fx=debug`; same parser as the quality override). */
export function isDebugRequested(search: string): boolean {
  return parseFxOverride(search).debug;
}

/** Loads and mounts the panel. Call it only after `isDebugRequested()`. */
export async function mountDebugPanel(
  sources: DebugSources,
  options?: DebugPanelOptions,
): Promise<DebugPanel> {
  const { createDebugPanel } = await import('./panel');
  return createDebugPanel(sources, options);
}
