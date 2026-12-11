// FX debug panel (P1.FX.19, tech.md §7.1): a small read-only overlay with the numbers that matter
// while tuning the vortex: FPS, tier, particle count, renderer and loop state, the FX state's
// uniform values and the input-driven uniforms.
//
// It is a development aid that also works on the live site, but only when asked for with
// `?fx=debug`. It is therefore never imported statically: `mount.ts` loads this file with a dynamic
// import, so it stays out of every other bundle. Its CSS is imported as a string and applied as a
// constructable stylesheet: a normal CSS import would be hoisted into the HTML of every page that
// can reach this file, and an inline <style> would be blocked by the CSP (tech.md §13.3).
//
// The panel only reads. Each source is optional and live (the objects the FX code already owns), so
// a page that has no simulation yet simply gets fewer rows. Formatting is a pure function
// (`formatSnapshot`) and is unit-tested; the DOM part builds nodes with `textContent` only.

import debugStyles from '@/styles/fx-debug.css?inline';

import type { FxCapabilities, Quality } from '../core/capabilities';
import type { RenderLoop } from '../core/loop';
import type { QualityGovernor } from '../core/quality';
import type { FxRenderer } from '../core/renderer';
import { STATE_UNIFORMS, type StateController } from '../core/state';
import type { FaceIntroSnapshot, FaceScatterSnapshot, FaceTurnSnapshot } from '../face/hero';
import type { VortexSimulation } from '../vortex/simulation';

/** Class names and attributes other code (tests, CSS) relies on. */
export const DEBUG_PANEL_CLASS = 'fx-debug';
export const DEBUG_PANEL_ATTR = 'data-fx-debug';
/** Set on every value element; the value is the row id, e.g. `fps`. */
export const DEBUG_ROW_ATTR = 'data-fx-debug-row';

/** How often the panel re-reads its sources. FPS is a 2 s average, so faster is only noise. */
export const DEFAULT_REFRESH_MS = 250;

/** Shown where a source has nothing yet. */
export const EMPTY_VALUE = '–';

export interface DebugSources {
  /** The decision `detectCapabilities()` made, with the reason. */
  capability?: Pick<FxCapabilities, 'quality' | 'reason' | 'floatRenderTarget'>;
  renderer?: Pick<FxRenderer, 'status' | 'quality' | 'size' | 'restores'>;
  loop?: Pick<RenderLoop, 'running' | 'frame' | 'pauseReasons'>;
  governor?: Pick<QualityGovernor, 'fps' | 'quality' | 'recoveries'>;
  /** `false` for a forced `?fx=high|medium|low`: the tier is measured but never changed. */
  adaptive?: boolean;
  /** Tiers adaptive quality moved to, in order. Pass the owner's live array. */
  tierChanges?: readonly Quality[];
  simulation?: Pick<
    VortexSimulation,
    'count' | 'size' | 'steps' | 'building' | 'disposed' | 'inputs'
  >;
  state?: Pick<StateController, 'state' | 'values' | 'animating'>;
  /** The hero head (P1.FACE.07): what turns it and by how much. */
  face?: {
    readonly turn: FaceTurnSnapshot;
    readonly scatter?: FaceScatterSnapshot;
    readonly intro?: FaceIntroSnapshot;
    readonly dissolve?: number;
    /** How much of the head pose the vortex disk has (P1.FACE.12). */
    readonly vortexWeight?: number;
    /** How much the vortex is quieted while the phone's head leads (P1.FACE.13). */
    readonly vortexQuiet?: number;
  };
}

export interface DebugRow {
  /** Stable id, used for `data-fx-debug-row` and by tests. */
  id: string;
  label: string;
  value: string;
}

export interface DebugSection {
  id: string;
  title: string;
  rows: DebugRow[];
}

const UNIFORM_DIGITS = 3;

function row(id: string, label: string, value: string): DebugRow {
  return { id, label, value };
}

/** `131072` → `131,072` (US format, as on the rest of the site). */
export function formatCount(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function formatFps(fps: number | null | undefined): string {
  return fps === null || fps === undefined || !Number.isFinite(fps) ? EMPTY_VALUE : fps.toFixed(1);
}

function formatLoop(loop: NonNullable<DebugSources['loop']>): string {
  if (loop.running) return 'running';
  const reasons = [...loop.pauseReasons].sort();
  return reasons.length > 0 ? `paused (${reasons.join(', ')})` : 'idle';
}

function performanceSection(sources: DebugSources): DebugSection | null {
  const { capability, renderer, governor, adaptive, tierChanges, loop } = sources;
  const rows: DebugRow[] = [];
  if (governor) rows.push(row('fps', 'FPS (2 s avg)', formatFps(governor.fps)));
  const tier = governor?.quality ?? renderer?.quality ?? capability?.quality;
  if (tier) rows.push(row('tier', 'Tier', tier));
  if (capability)
    rows.push(row('detected', 'Detected', `${capability.quality} (${capability.reason})`));
  if (adaptive !== undefined) {
    rows.push(row('adaptive', 'Adaptive', adaptive ? 'on' : 'off (forced tier)'));
  }
  if (tierChanges) {
    rows.push(row('tier-changes', 'Tier changes', tierChanges.join(' → ') || 'none'));
  }
  if (governor) rows.push(row('recoveries', 'Recoveries', String(governor.recoveries)));
  if (loop) rows.push(row('frames', 'Frames', formatCount(loop.frame)));
  return rows.length > 0 ? { id: 'performance', title: 'Performance', rows } : null;
}

function rendererSection(sources: DebugSources): DebugSection | null {
  const { capability, renderer, loop } = sources;
  const rows: DebugRow[] = [];
  if (renderer) {
    const { width, height, pixelRatio } = renderer.size;
    rows.push(row('status', 'Renderer', renderer.status));
    rows.push(row('size', 'Size', `${width}×${height} @${pixelRatio}`));
    rows.push(row('restores', 'Context restores', String(renderer.restores)));
  }
  if (loop) rows.push(row('loop', 'Loop', formatLoop(loop)));
  if (capability) rows.push(row('float-target', 'Float target', capability.floatRenderTarget));
  return rows.length > 0 ? { id: 'renderer', title: 'Renderer', rows } : null;
}

function vortexSection(sources: DebugSources): DebugSection | null {
  const { simulation } = sources;
  if (!simulation) return null;
  const { width, height } = simulation.size;
  return {
    id: 'vortex',
    title: 'Vortex',
    rows: [
      row('particles', 'Particles', formatCount(simulation.disposed ? 0 : simulation.count)),
      row('texture', 'Texture', `${width}×${height}`),
      row('sim-steps', 'Sim steps', formatCount(simulation.steps)),
      row('building', 'Building', simulation.building ? 'yes' : 'no'),
    ],
  };
}

function stateSection(sources: DebugSources): DebugSection | null {
  const { state } = sources;
  if (!state) return null;
  const values = state.values;
  return {
    id: 'state',
    title: 'FX state',
    rows: [
      row('state', 'State', state.state),
      row('tween', 'Tween', state.animating ? 'running' : 'idle'),
      ...STATE_UNIFORMS.map((name) => row(name, name, values[name].toFixed(UNIFORM_DIGITS))),
    ],
  };
}

function inputSection(sources: DebugSources): DebugSection | null {
  const inputs = sources.simulation?.inputs;
  if (!inputs) return null;
  const amount = inputs.uMouseAmount.value;
  const { x, z } = inputs.uMouse.value;
  return {
    id: 'input',
    title: 'Input',
    rows: [
      row(
        'mouse',
        'Mouse field',
        amount === 0 ? 'off' : `${amount.toFixed(2)} at ${x.toFixed(2)}, ${z.toFixed(2)}`,
      ),
      row('mouse-radius', 'Mouse radius', inputs.uMouseRadius.value.toFixed(2)),
      row('scroll', 'Scroll speed', inputs.uScrollVel.value.toFixed(UNIFORM_DIGITS)),
    ],
  };
}

function faceSection(sources: DebugSources): DebugSection | null {
  const { face } = sources;
  if (!face) return null;
  const { mode, yawDeg, pitchDeg } = face.turn;
  const rows = [
    row('face-turn', 'Turn', mode),
    row('face-yaw', 'Yaw (deg)', yawDeg.toFixed(1)),
    row('face-pitch', 'Pitch (deg)', pitchDeg.toFixed(1)),
  ];
  if (face.scatter) {
    rows.push(
      row('face-scatter', 'Scatter', face.scatter.amount.toFixed(2)),
      row('face-scatter-radius', 'Scatter radius (px)', formatCount(face.scatter.radiusPx)),
    );
  }
  if (face.intro) {
    rows.push(
      row('face-intro', 'Intro', face.intro.phase),
      row('face-intro-progress', 'Intro progress', face.intro.progress.toFixed(2)),
    );
  }
  if (face.dissolve !== undefined) {
    rows.push(row('face-dissolve', 'Dissolve', face.dissolve.toFixed(2)));
  }
  if (face.vortexWeight !== undefined) {
    rows.push(row('face-vortex', 'Vortex eye', face.vortexWeight.toFixed(2)));
  }
  if (face.vortexQuiet !== undefined) {
    rows.push(row('face-vortex-quiet', 'Vortex quiet', face.vortexQuiet.toFixed(2)));
  }
  return { id: 'face', title: 'Head', rows };
}

/** Reads every source once and returns what the panel shows. Sections without a source are left out. */
export function formatSnapshot(sources: DebugSources): DebugSection[] {
  return [
    performanceSection(sources),
    rendererSection(sources),
    vortexSection(sources),
    stateSection(sources),
    inputSection(sources),
    faceSection(sources),
  ].filter((section): section is DebugSection => section !== null);
}

/** Identifies the layout of a snapshot: the DOM is rebuilt only when this changes. */
function shape(sections: readonly DebugSection[]): string {
  return sections.map((s) => `${s.id}:${s.rows.map((r) => r.id).join(',')}`).join('|');
}

/** Applies the panel's CSS to the document; returns the function that removes it. */
function installStyles(doc: Document): () => void {
  // Without constructable stylesheets (iOS < 16.4) the panel still works, only unstyled.
  if (!('adoptedStyleSheets' in doc) || typeof CSSStyleSheet === 'undefined') return () => {};
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(debugStyles);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  return () => {
    doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((item) => item !== sheet);
  };
}

export interface DebugPanelOptions {
  /** Where the panel is appended. Defaults to `document.body`. */
  parent?: HTMLElement;
  refreshMs?: number;
}

export interface DebugPanel {
  readonly element: HTMLElement;
  /** Re-reads the sources now (the timer does this on its own). */
  refresh: () => void;
  dispose: () => void;
}

export function createDebugPanel(
  sources: DebugSources,
  options: DebugPanelOptions = {},
): DebugPanel {
  const parent = options.parent ?? document.body;
  const refreshMs = options.refreshMs ?? DEFAULT_REFRESH_MS;

  const root = document.createElement('aside');
  root.className = DEBUG_PANEL_CLASS;
  root.setAttribute(DEBUG_PANEL_ATTR, '');
  root.setAttribute('aria-label', 'FX debug panel');

  const bar = document.createElement('div');
  bar.className = `${DEBUG_PANEL_CLASS}__bar`;
  const title = document.createElement('span');
  title.className = `${DEBUG_PANEL_CLASS}__title`;
  title.textContent = 'FX debug';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = `${DEBUG_PANEL_CLASS}__toggle`;
  toggle.textContent = 'Hide';
  toggle.setAttribute('aria-expanded', 'true');
  bar.append(title, toggle);

  const body = document.createElement('div');
  body.className = `${DEBUG_PANEL_CLASS}__body`;
  body.id = 'fx-debug-body';
  toggle.setAttribute('aria-controls', body.id);
  root.append(bar, body);

  toggle.addEventListener('click', () => {
    const collapse = !body.hidden;
    body.hidden = collapse;
    toggle.textContent = collapse ? 'Show' : 'Hide';
    toggle.setAttribute('aria-expanded', String(!collapse));
  });

  const values = new Map<string, HTMLElement>();
  const shown = new Map<string, string>();
  let currentShape = '';

  function rebuild(sections: readonly DebugSection[]): void {
    values.clear();
    shown.clear();
    const parts: HTMLElement[] = sections.map((section) => {
      const wrapper = document.createElement('div');
      wrapper.className = `${DEBUG_PANEL_CLASS}__section`;
      const heading = document.createElement('p');
      heading.className = `${DEBUG_PANEL_CLASS}__heading`;
      heading.textContent = section.title;
      const list = document.createElement('dl');
      list.className = `${DEBUG_PANEL_CLASS}__list`;
      for (const item of section.rows) {
        const term = document.createElement('dt');
        term.textContent = item.label;
        const description = document.createElement('dd');
        description.setAttribute(DEBUG_ROW_ATTR, item.id);
        list.append(term, description);
        values.set(item.id, description);
      }
      wrapper.append(heading, list);
      return wrapper;
    });
    if (parts.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'No FX sources attached.';
      parts.push(empty);
    }
    body.replaceChildren(...parts);
  }

  function refresh(): void {
    const sections = formatSnapshot(sources);
    const nextShape = shape(sections);
    if (nextShape !== currentShape) {
      currentShape = nextShape;
      rebuild(sections);
    }
    for (const section of sections) {
      for (const item of section.rows) {
        // Writing the same text again would still make the browser re-lay-out the panel.
        if (shown.get(item.id) === item.value) continue;
        shown.set(item.id, item.value);
        const element = values.get(item.id);
        if (element) element.textContent = item.value;
      }
    }
  }

  refresh();
  const removeStyles = installStyles(document);
  parent.append(root);

  // A timer, not the render loop: the loop stops when the tab or canvas is hidden and when the
  // context is lost, which is exactly when the panel is most useful.
  const timer = window.setInterval(() => {
    if (!document.hidden) refresh();
  }, refreshMs);

  return {
    element: root,
    refresh,
    dispose() {
      window.clearInterval(timer);
      root.remove();
      removeStyles();
    },
  };
}
