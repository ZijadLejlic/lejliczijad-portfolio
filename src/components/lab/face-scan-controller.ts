// Behavior of the "Face scan explained" experiment (P2.PAGES.09). Shows the step picker and the
// viewer (hidden until this runs, so a page without JS reads every step as a section), keeps one
// step visible at a time, loads face.bin once the section nears the viewport and redraws the 2D
// point cloud (face-scan-render.ts) whenever a control changes. Reduced motion skips the decode
// replay; nothing else moves on its own.
import { loadFace, type LoadedFace } from '@/fx/face/loader';
import { onPage } from '@/lib/lifecycle';

import {
  DECODE_SLICE_POINTS,
  DRAW_TOGGLES,
  FACE_SCAN_COPY,
  FACE_SCAN_POINTS,
  isStepId,
  pointsLabel,
  stepById,
  type DrawToggle,
  type FaceScanStepId,
} from './face-scan';
import {
  captureRings,
  cloudBounds,
  fitView,
  parseHexColor,
  project,
  renderCloud,
  ringDots,
  type Bounds,
  type Palette,
  type RenderRules,
  type Rgb,
  type View,
} from './face-scan-render';

const ROOT_SELECTOR = '[data-face-scan]';
/** Start loading a little before the section scrolls into view. */
const LOAD_MARGIN = '400px 0px';
const MAX_PIXEL_RATIO = 2;
/** Time between two decoded slices in the replay. */
const REPLAY_STEP_MS = 320;
const DEG = Math.PI / 180;
/**
 * The draw step stacks brightness, light and depth, which each darken; this brings the lit side
 * back to about the level of the other steps.
 */
const DRAW_INTENSITY = 1.6;
/** The scan step looks down a little, so the three capture circles read as ellipses. */
const SCAN_PITCH = 16 * DEG;

const installed = new WeakSet<Document>();

interface State {
  step: FaceScanStepId;
  yaw: number;
  tierPoints: number;
  toggles: Set<DrawToggle>;
  /** Points revealed by the decode replay; Infinity when it is not running. */
  revealed: number;
}

function readPalette(root: HTMLElement): Palette {
  const style = getComputedStyle(root);
  const token = (name: string): Rgb => parseHexColor(style.getPropertyValue(name));
  return {
    text: token('--color-text'),
    muted: token('--color-text-muted'),
    accent: token('--color-accent'),
  };
}

function css(rgb: Rgb, alpha: number): string {
  const [r, g, b] = rgb.map((v) => Math.round(v * 255));
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}

function rulesFor(state: State, face: LoadedFace): RenderRules {
  const base: RenderRules = {
    count: face.count,
    yaw: state.yaw,
    pitch: 0,
    intensity: 1,
    brightness: true,
    depthFade: true,
    light: false,
    rim: false,
    occlusion: true,
    slice: 0,
  };
  switch (state.step) {
    case 'scan':
      return { ...base, pitch: SCAN_PITCH, intensity: 0.55 };
    case 'prepare':
      return { ...base, intensity: 0.8 };
    case 'sample':
      // No occlusion and one color, so the spread of points and the empty back read clearly.
      return { ...base, count: state.tierPoints, brightness: false, occlusion: false };
    case 'pack':
      return {
        ...base,
        count: Math.min(state.revealed, face.count),
        brightness: false,
        occlusion: false,
        slice: DECODE_SLICE_POINTS,
      };
    case 'draw':
      return {
        ...base,
        intensity: DRAW_INTENSITY,
        brightness: state.toggles.has('brightness'),
        light: state.toggles.has('light'),
        rim: state.toggles.has('rim'),
        occlusion: state.toggles.has('occlusion'),
      };
  }
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  state: State,
  view: View,
  bounds: Bounds,
  palette: Palette,
  ratio: number,
  font: string,
): void {
  ctx.save();
  ctx.lineWidth = ratio;
  ctx.font = `500 ${11 * ratio}px ${font}`;
  ctx.textBaseline = 'middle';

  if (state.step === 'scan') {
    for (const ring of captureRings(bounds)) {
      const path = ringDots(ring, 96, state.yaw, view, SCAN_PITCH);
      ctx.strokeStyle = css(palette.muted, 0.35);
      ctx.beginPath();
      path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.stroke();
      for (const dot of ringDots(ring, 16, state.yaw, view, SCAN_PITCH)) {
        ctx.fillStyle = css(palette.accent, dot.behind ? 0.35 : 1);
        ctx.beginPath();
        ctx.arc(dot.sx, dot.sy, 3 * ratio, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (state.step === 'prepare') {
    const left = view.originX - bounds.radius * view.scale;
    const right = view.originX + bounds.radius * view.scale;
    const neck = bounds.maxY - 1;
    const lines: [string, number][] = [
      ['Crown', bounds.maxY],
      ['Neck', neck],
      ['Cut', bounds.minY],
    ];
    ctx.setLineDash([4 * ratio, 4 * ratio]);
    for (const [label, y] of lines) {
      const sy = view.originY - y * view.scale;
      ctx.strokeStyle = css(palette.muted, 0.6);
      ctx.beginPath();
      ctx.moveTo(left, sy);
      ctx.lineTo(right, sy);
      ctx.stroke();
      ctx.fillStyle = css(palette.muted, 1);
      ctx.fillText(label.toUpperCase(), left, sy - 9 * ratio);
    }
    ctx.setLineDash([]);

    // Height bracket: neck to crown is exactly 1.0 model unit.
    const top = view.originY - bounds.maxY * view.scale;
    const bottom = view.originY - neck * view.scale;
    const x = right - 6 * ratio;
    ctx.strokeStyle = css(palette.accent, 1);
    ctx.beginPath();
    ctx.moveTo(x - 4 * ratio, top);
    ctx.lineTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.lineTo(x - 4 * ratio, bottom);
    ctx.stroke();
    ctx.fillStyle = css(palette.accent, 1);
    ctx.textAlign = 'right';
    ctx.fillText('1.0', x - 8 * ratio, (top + bottom) / 2);
    ctx.textAlign = 'left';

    // Origin on the tip of the nose.
    const origin = project(0, 0, 0, state.yaw, view);
    const arm = 8 * ratio;
    ctx.beginPath();
    ctx.moveTo(origin.sx - arm, origin.sy);
    ctx.lineTo(origin.sx + arm, origin.sy);
    ctx.moveTo(origin.sx, origin.sy - arm);
    ctx.lineTo(origin.sx, origin.sy + arm);
    ctx.stroke();
  }
  ctx.restore();
}

function setup(root: HTMLElement): () => void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-face-scan-canvas]');
  const image = root.querySelector<HTMLElement>('[data-face-scan-image]');
  const status = root.querySelector<HTMLElement>('[data-face-scan-status]');
  const yawInput = root.querySelector<HTMLInputElement>('[data-face-scan-yaw]');
  const readout = root.querySelector<HTMLElement>('[data-face-scan-points]');
  const ctx = canvas?.getContext('2d');
  const url = root.dataset.faceUrl;
  if (!canvas || !image || !ctx || !yawInput || !url) return () => undefined;

  for (const el of root.querySelectorAll<HTMLElement>('[data-face-scan-js]')) el.hidden = false;
  root.toggleAttribute('data-face-scan-enhanced', true);

  const checkedStep = root.querySelector<HTMLInputElement>('input[name="face-scan-step"]:checked');
  const state: State = {
    step: checkedStep && isStepId(checkedStep.value) ? checkedStep.value : 'scan',
    yaw: Number(yawInput.value) * DEG,
    tierPoints: FACE_SCAN_POINTS.high,
    toggles: new Set(DRAW_TOGGLES.map((t) => t.id)),
    revealed: Infinity,
  };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = readPalette(root);
  const font = getComputedStyle(root).getPropertyValue('--font-mono').trim() || 'monospace';
  const controller = new AbortController();
  const { signal } = controller;

  let face: LoadedFace | undefined;
  let bounds: Bounds | undefined;
  let frame = 0;
  let replayTimer = 0;
  let pixels: ImageData | undefined;

  const draw = (): void => {
    frame = 0;
    if (!face || !bounds) return;
    const ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (pixels?.width !== width || pixels.height !== height) {
      pixels = ctx.createImageData(width, height);
    }
    const view = fitView(width, height, bounds, ratio);
    const rules = rulesFor(state, face);
    renderCloud(face, rules, view, palette, pixels.data);
    ctx.putImageData(pixels, 0, 0);
    // How many points the last frame drew. Lit pixels are no measure of it: fewer points are
    // drawn wider, so they can cover more of the canvas (tests read this instead).
    canvas.dataset.faceScanDrawn = String(rules.count);
    drawOverlay(ctx, state, view, bounds, palette, ratio, font);
  };

  const schedule = (): void => {
    if (frame === 0) frame = requestAnimationFrame(draw);
  };

  const stopReplay = (): void => {
    window.clearTimeout(replayTimer);
    replayTimer = 0;
    state.revealed = Infinity;
  };

  const replay = (): void => {
    stopReplay();
    if (!face || reducedMotion.matches) {
      schedule();
      return;
    }
    const total = face.count;
    state.revealed = Math.min(DECODE_SLICE_POINTS, total);
    const next = (): void => {
      schedule();
      if (state.revealed >= total) {
        replayTimer = 0;
        state.revealed = Infinity;
        return;
      }
      replayTimer = window.setTimeout(() => {
        state.revealed = Math.min(state.revealed + DECODE_SLICE_POINTS, total);
        next();
      }, REPLAY_STEP_MS);
    };
    next();
  };

  const showStep = (id: FaceScanStepId): void => {
    state.step = id;
    for (const panel of root.querySelectorAll<HTMLElement>('[data-face-scan-panel]')) {
      panel.toggleAttribute('data-active', panel.dataset.faceScanPanel === id);
    }
    if (face) image.setAttribute('aria-label', stepById(id).view);
    if (id === 'pack') replay();
    else {
      stopReplay();
      schedule();
    }
  };

  root.addEventListener(
    'change',
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.name === 'face-scan-step' && isStepId(input.value)) showStep(input.value);
      if (input.name === 'face-scan-tier') {
        state.tierPoints = Number(input.value);
        if (readout) readout.textContent = pointsLabel(state.tierPoints);
        schedule();
      }
      if (input.name === 'face-scan-draw') {
        const toggle = DRAW_TOGGLES.find((t) => t.id === input.value);
        if (toggle) {
          if (input.checked) state.toggles.add(toggle.id);
          else state.toggles.delete(toggle.id);
          schedule();
        }
      }
    },
    { signal },
  );

  yawInput.addEventListener(
    'input',
    () => {
      state.yaw = Number(yawInput.value) * DEG;
      yawInput.setAttribute('aria-valuetext', `${yawInput.value} degrees`);
      schedule();
    },
    { signal },
  );

  root
    .querySelector('[data-face-scan-replay]')
    ?.addEventListener('click', () => replay(), { signal });

  const resize = new ResizeObserver(() => schedule());
  resize.observe(canvas);

  const load = async (): Promise<void> => {
    root.dataset.faceScanState = 'loading';
    try {
      face = await loadFace({ url, quality: 'high', mobile: false, signal });
      bounds = cloudBounds(face.positions, face.count);
      root.dataset.faceScanState = 'ready';
      if (status) status.hidden = true;
      image.setAttribute('aria-label', stepById(state.step).view);
      if (state.step === 'pack') replay();
      else schedule();
    } catch (error) {
      if (signal.aborted) return;
      root.dataset.faceScanState = 'error';
      if (status) status.textContent = FACE_SCAN_COPY.error;
      if (import.meta.env.DEV) console.error(error);
    }
  };

  const visible = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        visible.disconnect();
        void load();
      }
    },
    { rootMargin: LOAD_MARGIN },
  );
  visible.observe(root);

  showStep(state.step);

  return () => {
    controller.abort();
    visible.disconnect();
    resize.disconnect();
    stopReplay();
    if (frame !== 0) cancelAnimationFrame(frame);
  };
}

export function installFaceScan(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  onPage(() => {
    const root = doc.querySelector<HTMLElement>(ROOT_SELECTOR);
    return root ? setup(root) : undefined;
  });
}
