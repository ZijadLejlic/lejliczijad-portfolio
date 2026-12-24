// Copy and pure rules of the "Face scan explained" Lab experiment (P2.PAGES.09, prd.md §7.7).
//
// The page walks through the pipeline behind the hero head in five steps. Every number here comes
// from the pipeline itself (tech.md §7.4, docs/face-scan-review.md) and the size figures are checked
// against the real face.bin in tests/unit/components/face-scan.test.ts, so the copy cannot drift
// from the file. The raw scan, its texture and photos are biometric data and never reach the site
// (docs/face-scan-guide.md §10): the viewer only draws the quantized point cloud the hero already
// shows.

import { FACE_MOBILE_MAX_POINTS, FACE_NORMAL_CODES, type FaceTier } from '@/fx/face/format';

export const FACE_SCAN_STEP_IDS = ['scan', 'prepare', 'sample', 'pack', 'draw'] as const;
export type FaceScanStepId = (typeof FACE_SCAN_STEP_IDS)[number];

export interface FaceScanFact {
  term: string;
  value: string;
}

export interface FaceScanStep {
  id: FaceScanStepId;
  /** Short label in the step picker. */
  label: string;
  title: string;
  paragraphs: readonly string[];
  facts: readonly FaceScanFact[];
  /** What the canvas shows on this step, for its accessible name (the canvas is role="img"). */
  view: string;
}

/** Points in the file and per tier (tech.md §7.2); the test checks them against face.bin. */
export const FACE_SCAN_POINTS = { high: 35_000, medium: 20_000, low: 10_000 } as const;
/** face.bin v2 on disk and under Brotli (quality 11); checked against the file in the unit test. */
export const FACE_BIN_RAW_BYTES = 280_040;
export const FACE_BIN_BROTLI_BYTES = 180_438;
/** Points decoded per slice before the loader yields (FACE_DECODE_SLICE in the loader). */
export const DECODE_SLICE_POINTS = 8_192;

export const FACE_SCAN_STEPS: readonly FaceScanStep[] = [
  {
    id: 'scan',
    label: 'Scan',
    title: 'Scan the head',
    paragraphs: [
      'I scanned my head with Polycam on an iPhone 17 Pro Max, following a written guide: soft, even light, a neutral face and three circles around the head, at eye level, from above and from below.',
      'Polycam exported a textured 3D mesh. That file is biometric data, so it stays on my machine. It never goes into the repository or onto this site.',
    ],
    facts: [
      { term: 'Device', value: 'iPhone 17 Pro Max' },
      { term: 'App', value: 'Polycam' },
      { term: 'Mesh', value: 'About 100,000 triangles, 8K texture, 17.9 MB' },
    ],
    view: 'The point cloud of my head with the three camera circles of the scan around it.',
  },
  {
    id: 'prepare',
    label: 'Prepare',
    title: 'Clean it up in Blender',
    paragraphs: [
      'One command runs Blender without a window and a Python script does the rest in about four seconds: it removes noise and loose fragments, finds the neck from the width of the body, and cuts below it.',
      'Then it moves the origin to the tip of the nose and scales the model so the head, from neck to crown, is exactly 1.0 tall. Every later step can rely on those units.',
    ],
    facts: [
      { term: 'Tool', value: 'Blender, run headless from a Python script' },
      { term: 'Cut', value: '0.35 head heights below the neck, so the shoulders start' },
      { term: 'Result', value: '58,291 triangles, 11 MB' },
    ],
    view: 'The point cloud with the crown, the neck and the cut marked, and the origin on the tip of the nose.',
  },
  {
    id: 'sample',
    label: 'Sample',
    title: 'Turn the surface into points',
    paragraphs: [
      'A TypeScript script places 35,000 points on the surface with the three.js surface sampler. Dark and curved areas get more points (brows, eyes, nose, lips), so the features read even with few points.',
      'The back of the head, which the camera never sees, gets no points. The points are stored in random order, so the first 10,000 are a fair sample too: a slower device simply reads fewer.',
    ],
    facts: [
      { term: 'Points', value: '35,000 on fast devices, 20,000 or 10,000 on slower ones' },
      { term: 'Phones', value: `At most ${FACE_MOBILE_MAX_POINTS.toLocaleString('en-US')} points` },
      { term: 'Dropped', value: 'Surfaces the camera never faces (about 18% of the mesh)' },
    ],
    view: 'The point cloud at the selected number of points.',
  },
  {
    id: 'pack',
    label: 'Pack',
    title: 'Pack it into a small file',
    paragraphs: [
      'Each point is stored as three 16-bit coordinates, one byte of brightness and one byte for the direction the surface faces, picked from 256 directions. High and low bytes are stored apart, which helps compression a lot.',
      'The browser loads the file only after the page is ready and decodes it in slices of 8,192 points, so scrolling and typing never wait for it.',
    ],
    facts: [
      { term: 'Per point', value: '8 bytes' },
      {
        term: 'File',
        value: `${formatKb(FACE_BIN_RAW_BYTES)}, ${formatKb(FACE_BIN_BROTLI_BYTES)} compressed`,
      },
      { term: 'Normals', value: `${FACE_NORMAL_CODES} directions, 1 byte each` },
    ],
    view: 'The point cloud appearing slice by slice, the way the browser decodes it.',
  },
  {
    id: 'draw',
    label: 'Draw',
    title: 'Draw it with light',
    paragraphs: [
      'On the home page a WebGL shader draws every point as a soft dot. Brighter skin gets brighter dots, points further back drift off and fade, a fixed light from the top left shades the face and a thin rim lights the right edge.',
      'An invisible depth pass hides the far ear and the inside of the neck when the head turns. This page draws a simpler 2D version of the same rules, so you can switch them on and off.',
    ],
    facts: [
      { term: 'Renderer', value: 'three.js with custom GLSL shaders' },
      { term: 'Light', value: 'Fixed, so it slides across the face as the head turns' },
      { term: 'Here', value: 'A 2D canvas approximation, no WebGL' },
    ],
    view: 'The point cloud drawn with the selected brightness, light, rim and depth rules.',
  },
];

/** Point budgets the sample step lets the visitor pick, smallest first. */
export interface TierOption {
  id: FaceTier | 'phone';
  label: string;
  points: number;
}

export const TIER_OPTIONS: readonly TierOption[] = [
  { id: 'low', label: 'Low', points: FACE_SCAN_POINTS.low },
  { id: 'phone', label: 'Phone', points: FACE_MOBILE_MAX_POINTS },
  { id: 'medium', label: 'Medium', points: FACE_SCAN_POINTS.medium },
  { id: 'high', label: 'High', points: FACE_SCAN_POINTS.high },
];

export const DRAW_TOGGLES = [
  { id: 'brightness', label: 'Brightness from the scan' },
  { id: 'light', label: 'Side light' },
  { id: 'rim', label: 'Rim light' },
  { id: 'occlusion', label: 'Hide the far side' },
] as const;
export type DrawToggle = (typeof DRAW_TOGGLES)[number]['id'];

export const FACE_SCAN_COPY = {
  title: 'The pipeline, step by step',
  lead: 'Pick a step to see what it does to the data. Drag the slider to turn the head.',
  stepsLegend: 'Pipeline step',
  turnLabel: 'Turn the head',
  tierLegend: 'Points to draw',
  drawLegend: 'Drawing rules',
  replay: 'Replay decoding',
  loading: 'Loading the point cloud…',
  error: 'The point cloud could not load. The steps below still explain each part.',
  canvasLoading: 'Point cloud of my head, loading.',
} as const;

/** "280 KB" style size; 1 KB = 1,000 bytes, the way browsers' network panels count. */
export function formatKb(bytes: number): string {
  return `${Math.round(bytes / 1000).toLocaleString('en-US')} KB`;
}

export function isStepId(value: string): value is FaceScanStepId {
  return (FACE_SCAN_STEP_IDS as readonly string[]).includes(value);
}

export function stepById(id: FaceScanStepId): FaceScanStep {
  const step = FACE_SCAN_STEPS.find((s) => s.id === id);
  if (!step) throw new Error(`Unknown face scan step "${id}".`);
  return step;
}

/** Element ids of a step's radio and panel, shared by the markup and the controller. */
export function stepIds(id: FaceScanStepId): { radio: string; panel: string; title: string } {
  return {
    radio: `face-scan-step-${id}`,
    panel: `face-scan-panel-${id}`,
    title: `face-scan-title-${id}`,
  };
}

export interface FileSegment {
  id: 'header' | 'high' | 'low' | 'luminance' | 'normal';
  label: string;
  bytes: number;
}

/**
 * Byte layout of face.bin v2 for `count` points (format.ts): fixed header and tier counts, then the
 * plane of high bytes of every coordinate, the plane of low bytes, one luminance byte and one
 * normal byte per point.
 */
export function fileLayout(count: number, tiers = 3): FileSegment[] {
  const coords = count * 3;
  return [
    { id: 'header', label: 'Header', bytes: 28 + tiers * 4 },
    { id: 'high', label: 'High bytes of x, y, z', bytes: coords },
    { id: 'low', label: 'Low bytes of x, y, z', bytes: coords },
    { id: 'luminance', label: 'Brightness', bytes: count },
    { id: 'normal', label: 'Surface direction', bytes: count },
  ];
}

/** "35,000 points" readout. */
export function pointsLabel(points: number): string {
  return `${points.toLocaleString('en-US')} points`;
}
