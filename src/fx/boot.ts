// Starts the WebGL FX once the page has finished loading (P1.FX.04, tech.md §7.1 steps 2–4). This
// is the only FX code in the initial bundle: it waits for `load`, then for an idle period (at most
// FX_IDLE_TIMEOUT_MS), and only then imports `./index`, the root of the lazy chunk that holds
// three.js, the simulation and detect-gpu. Until then the poster (P1.FX.03) is the vortex, so the
// FX never competes with the H1 for LCP. Visitors who get the poster anyway (`?fx=off|static`,
// reduced motion, save-data, no WebGL2 or only software WebGL2) never download the chunk: the last
// two are decided by a throwaway context in this file, with the same probe initFx would run.
//
// FxCanvas calls bootFx() from its module script, which runs once per document; the canvas and
// everything initFx builds on it persist across View Transitions (src/lib/view-transitions.ts).

import {
  getFxCanvas,
  getFxStatus,
  isFxManual,
  setFxStatus,
  type FxStatus,
} from '@/components/layout/fx-canvas';

import { earlyStaticReason, parseFxOverride } from './core/capabilities';

/** `requestIdleCallback` timeout: the vortex starts at the latest this long after `load`. */
export const FX_IDLE_TIMEOUT_MS = 2000;
/** Safari has no `requestIdleCallback`; a short delay after `load` lets late work settle first. */
export const FX_IDLE_FALLBACK_MS = 200;
/** Performance mark set right before the dynamic import (tests compare it with `loadEventEnd`). */
export const FX_IMPORT_MARK = 'fx:import';

export interface BootSignals {
  search: string;
  prefersReducedMotion: boolean;
  saveData: boolean;
}

/** What the lazy chunk exports; kept structural so tests can hand in a fake module. */
export interface FxModule {
  initFx: (options: {
    canvas: HTMLCanvasElement;
    probeContext?: WebGL2RenderingContext;
  }) => Promise<unknown>;
}

export interface BootDeps {
  readyState: () => DocumentReadyState;
  onLoad: (callback: () => void) => void;
  requestIdle: (callback: () => void, timeoutMs: number) => void;
  canvas: () => HTMLCanvasElement | null;
  signals: () => BootSignals;
  load: () => Promise<FxModule>;
  /** Passed to capability detection so it does not allocate a second temporary context. */
  probeContext: () => WebGL2RenderingContext | null;
  mark: (name: string) => void;
  report: (error: unknown) => void;
}

/**
 * Whether the boot can stop at the poster without loading anything. `?fx=debug` always loads, so
 * the debug panel can show why the tier is static.
 */
export function bootStaticReason(signals: BootSignals): string | null {
  const override = parseFxOverride(signals.search);
  if (override.debug) return null;
  return earlyStaticReason(override, signals.prefersReducedMotion, signals.saveData);
}

/** Runs `callback` after `load` and an idle period (or the timeout, whichever comes first). */
export function whenLoadedAndIdle(deps: BootDeps, callback: () => void): void {
  const idle = (): void => deps.requestIdle(callback, FX_IDLE_TIMEOUT_MS);
  if (deps.readyState() === 'complete') idle();
  else deps.onLoad(idle);
}

/** Loads the FX chunk and starts it on the canvas. Resolves with the final boot status. */
export async function startFx(deps: BootDeps): Promise<FxStatus | 'skipped'> {
  const canvas = deps.canvas();
  if (!canvas || isFxManual(canvas)) return 'skipped';

  const signals = deps.signals();
  if (bootStaticReason(signals) !== null) {
    setFxStatus(canvas, 'static');
    return 'static';
  }

  // Same call as probeGpu() in core/browser-env.ts: null means no WebGL2 or a software rasterizer
  // (SwiftShader, llvmpipe), which initFx would turn into `static` after the 600 KB download.
  // `?fx=debug` still loads, so the debug panel can say why the tier is static.
  const debug = parseFxOverride(signals.search).debug;
  const probeContext = debug ? null : deps.probeContext();
  if (!debug && !probeContext) {
    setFxStatus(canvas, 'static');
    return 'static';
  }

  setFxStatus(canvas, 'loading');
  deps.mark(FX_IMPORT_MARK);
  try {
    const { initFx } = await deps.load();
    await initFx({ canvas, probeContext: probeContext ?? undefined });
    return getFxStatus(canvas) ?? 'loading';
  } catch (error) {
    // The chunk failed to download or initFx threw before it could report: keep the poster.
    setFxStatus(canvas, 'failed');
    deps.report(error);
    return 'failed';
  }
}

interface NavigatorHints {
  connection?: { saveData?: boolean };
}

export function browserBootDeps(): BootDeps {
  return {
    readyState: () => document.readyState,
    onLoad: (callback) => window.addEventListener('load', callback, { once: true }),
    requestIdle: (callback, timeout) => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(callback, { timeout });
      } else {
        window.setTimeout(callback, FX_IDLE_FALLBACK_MS);
      }
    },
    canvas: () => getFxCanvas(),
    signals: () => ({
      search: location.search,
      prefersReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      saveData: (navigator as Navigator & NavigatorHints).connection?.saveData === true,
    }),
    // The one dynamic import of the FX chunk. Nothing outside src/fx imports './index' statically.
    load: () => import('./index'),
    probeContext: () =>
      document.createElement('canvas').getContext('webgl2', {
        failIfMajorPerformanceCaveat: true,
      }),
    mark: (name) => performance.mark(name),
    // tech.md §7.6: FX errors reach the console in dev only; production keeps the poster quietly.
    report: (error) => {
      if (import.meta.env.DEV) console.error(error);
    },
  };
}

let booted = false;

/** Schedules the FX for this document. Further calls do nothing. */
export function bootFx(deps: BootDeps = browserBootDeps()): void {
  if (booted) return;
  booted = true;
  whenLoadedAndIdle(deps, () => {
    void startFx(deps);
  });
}
