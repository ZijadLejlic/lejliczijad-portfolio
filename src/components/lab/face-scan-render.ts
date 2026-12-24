// 2D point cloud renderer for the "Face scan explained" Lab experiment (P2.PAGES.09).
//
// The hero draws face.bin with WebGL (src/fx/face/points.ts). This page must not load three.js, so
// it projects the same points orthographically and splats them into a float buffer with additive
// blending, then writes one ImageData. The rules mirror the hero shader in a simpler form: brightness
// from the scan, a depth fade, a fixed side light and rim (softer than the hero's) and a coarse
// depth buffer standing in for the invisible occluder pass. Pure functions only: the controller owns
// the canvas, tests cover the math.

export interface Cloud {
  /** x, y, z per point in model units (head height 1.0, origin at the nose). */
  positions: Float32Array;
  /** 0–255 per point. */
  luminance: Uint8Array;
  /** Unit normal per point (x, y, z). */
  normals: Float32Array;
}

export type Rgb = readonly [number, number, number];

export interface Palette {
  /** Bright points (--color-text). */
  text: Rgb;
  /** Dark points (--color-text-muted). */
  muted: Rgb;
  /** Highlights (--color-accent). */
  accent: Rgb;
}

export interface RenderRules {
  /** Points to draw: a prefix of the cloud. */
  count: number;
  /** Yaw in radians; positive turns the face to its left (the viewer's right). */
  yaw: number;
  /** Camera tilt in radians; positive looks down on the head (the scan rings read as ellipses). */
  pitch: number;
  /** Overall brightness, 0–1. */
  intensity: number;
  brightness: boolean;
  depthFade: boolean;
  light: boolean;
  rim: boolean;
  occlusion: boolean;
  /**
   * Points per slice drawn in alternating colors (text, accent) to show how the loader decodes the
   * file; 0 draws every point in the scan's colors.
   */
  slice: number;
}

export interface View {
  /** Canvas size in device pixels. */
  width: number;
  height: number;
  /** Device pixels per model unit. */
  scale: number;
  /** Device pixel of the model origin. */
  originX: number;
  originY: number;
  /** Device pixels per CSS pixel: a point covers about one CSS pixel at any density. */
  pixelRatio: number;
}

export interface Bounds {
  minY: number;
  maxY: number;
  /** Largest distance from the vertical axis, so the shoulders fit at any yaw. */
  radius: number;
}

/**
 * Side light and rim of this page. The hero lit the head the same way until P1.FACE.16 made its key
 * harder and its shadow deeper; here the whole head stays readable, because the steps explain it.
 */
export const LIGHT = {
  DIRECTION: [-0.75, 0.4, 0.5],
  WRAP: 0.25,
  SHADOW: 0.25,
  GAIN: 1.35,
  RIM_DIRECTION: [0.9, 0.15, -0.2],
  RIM_STRENGTH: 0.8,
  RIM_POWER: 3,
} as const;

/** Luminance percentiles (as in FACE_LOOK), darkest alpha, depth fade range and floor. */
export const LOOK = {
  LUMA_LOW_PERCENTILE: 0.05,
  LUMA_HIGH_PERCENTILE: 0.9,
  LUMA_ALPHA_MIN: 0.2,
  DEPTH_RANGE: 0.35,
  DEPTH_ALPHA_MIN: 0.3,
} as const;

/** Alpha one point adds at full intensity; overlaps build up the surface (additive). */
export const POINT_ALPHA = 0.7;
/** Share of the canvas the model may fill, leaving a margin for the overlays. */
export const FIT = 0.84;
/**
 * Depth buffer: a cell is about this many average point spacings wide (fewer points, wider gaps,
 * bigger cells), and a point may sit this far (model units) behind the nearest one and still show.
 */
export const OCCLUSION_SPACING = 0.9;
export const OCCLUSION_BIAS = 0.06;

/** Model area (units²) the points spread over, seen from the front: face, neck and shoulders. */
export const VISIBLE_AREA = 1.2;
/** Dot size as a share of the average gap between points, and its limits in CSS pixels. */
export const DOT_SHARE = 1.4;
export const DOT_MIN_CSS = 1;
export const DOT_MAX_CSS = 4;

/** Average gap between neighbouring points on screen, in device pixels. */
export function pointSpacing(view: View, count: number): number {
  return view.scale * Math.sqrt(VISIBLE_AREA / Math.max(count, 1));
}

/** Side of one dot in device pixels (whole pixels, at least one). */
export function dotSize(view: View, count: number): number {
  const css = Math.min(
    Math.max((pointSpacing(view, count) * DOT_SHARE) / view.pixelRatio, DOT_MIN_CSS),
    DOT_MAX_CSS,
  );
  return Math.max(1, Math.round(css * view.pixelRatio));
}

/**
 * Soft round dot of `size` device pixels: [dx, dy, weight] with weight 1 in the middle, falling to 0
 * at the edge. Size 1 returns a single tap (the caller splats it bilinearly).
 */
export function dotKernel(size: number): [number, number, number][] {
  if (size <= 1) return [[0, 0, 1]];
  const radius = size / 2;
  const reach = Math.ceil(radius);
  const taps: [number, number, number][] = [];
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const falloff = 1 - Math.hypot(dx, dy) / radius;
      if (falloff > 0) taps.push([dx, dy, falloff * falloff]);
    }
  }
  return taps;
}

/** Depth buffer cell in device pixels for `count` points at this view's scale. */
export function occlusionCell(view: View, count: number): number {
  return Math.max(2, Math.round((view.scale * OCCLUSION_SPACING) / Math.sqrt(Math.max(count, 1))));
}

export function cloudBounds(positions: Float32Array, count: number): Bounds {
  let minY = Infinity;
  let maxY = -Infinity;
  let radius = 0;
  for (let i = 0; i < count; i += 1) {
    const x = positions[i * 3] ?? 0;
    const y = positions[i * 3 + 1] ?? 0;
    const z = positions[i * 3 + 2] ?? 0;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    radius = Math.max(radius, Math.hypot(x, z));
  }
  if (count === 0) return { minY: -0.5, maxY: 0.5, radius: 0.5 };
  return { minY, maxY, radius };
}

/** Fits the model into the canvas: whole height and the widest turn, centered. */
export function fitView(width: number, height: number, bounds: Bounds, pixelRatio = 1): View {
  const modelHeight = Math.max(bounds.maxY - bounds.minY, 1e-6);
  const modelWidth = Math.max(bounds.radius * 2, 1e-6);
  const scale = Math.min((height * FIT) / modelHeight, (width * FIT) / modelWidth);
  const middleY = (bounds.maxY + bounds.minY) / 2;
  return {
    width,
    height,
    scale,
    originX: width / 2,
    originY: height / 2 + middleY * scale,
    pixelRatio,
  };
}

/** Rotated point: screen x and y in device pixels and depth (larger = closer to the viewer). */
export function project(
  x: number,
  y: number,
  z: number,
  yaw: number,
  view: View,
  pitch = 0,
): { sx: number; sy: number; depth: number } {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const rx = x * cos + z * sin;
  const rz = -x * sin + z * cos;
  // Tilt around the screen's x axis, about the origin (the nose).
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const ry = y * cp + rz * sp;
  const depth = -y * sp + rz * cp;
  return { sx: view.originX + rx * view.scale, sy: view.originY - ry * view.scale, depth };
}

/** Black and white levels (0..1) from luminance percentiles, like luminanceLevels() in points.ts. */
export function lumaLevels(luminance: Uint8Array, count: number): { low: number; high: number } {
  if (count === 0) return { low: 0, high: 1 };
  const histogram = new Uint32Array(256);
  for (let i = 0; i < count; i += 1) {
    const v = luminance[i] ?? 0;
    histogram[v] = (histogram[v] ?? 0) + 1;
  }
  const at = (share: number): number => {
    const target = share * (count - 1);
    let seen = 0;
    for (let v = 0; v < 256; v += 1) {
      seen += histogram[v] ?? 0;
      if (seen > target) return v;
    }
    return 255;
  };
  const low = at(LOOK.LUMA_LOW_PERCENTILE);
  const high = at(LOOK.LUMA_HIGH_PERCENTILE);
  return high <= low ? { low: 0, high: 1 } : { low: low / 255, high: high / 255 };
}

function normalize(v: readonly [number, number, number]): [number, number, number] {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

const clamp01 = (v: number): number => Math.min(Math.max(v, 0), 1);

/**
 * Brightness factor of the fixed key light for a view-space normal: from SHADOW (turned away) to
 * GAIN (facing it), with wrapped diffuse so the terminator is soft.
 */
export function keyLight(nx: number, ny: number, nz: number): number {
  const [lx, ly, lz] = normalize(LIGHT.DIRECTION);
  const facing = clamp01((nx * lx + ny * ly + nz * lz + LIGHT.WRAP) / (1 + LIGHT.WRAP));
  return LIGHT.SHADOW + (LIGHT.GAIN - LIGHT.SHADOW) * facing;
}

/** Alpha the rim adds: strong where the surface turns away from the viewer, on the rim's side. */
export function rimLight(nx: number, ny: number, nz: number): number {
  const [rx, ry, rz] = normalize(LIGHT.RIM_DIRECTION);
  const edge = (1 - clamp01(nz)) ** LIGHT.RIM_POWER;
  const side = clamp01(nx * rx + ny * ry + nz * rz);
  return LIGHT.RIM_STRENGTH * edge * side;
}

/**
 * Accumulates the cloud into `out` (RGBA bytes, width × height, unpremultiplied). Points splat
 * bilinearly over 2 × 2 pixels, colors add up and are clamped, alpha follows the brightest channel
 * so the canvas stays transparent around the head.
 */
export function renderCloud(
  cloud: Cloud,
  rules: RenderRules,
  view: View,
  palette: Palette,
  out: Uint8ClampedArray,
): void {
  const { width, height } = view;
  const pixels = width * height;
  const r = new Float32Array(pixels);
  const g = new Float32Array(pixels);
  const b = new Float32Array(pixels);
  const count = Math.min(rules.count, cloud.luminance.length);
  const levels = lumaLevels(cloud.luminance, count);
  const cos = Math.cos(rules.yaw);
  const sin = Math.sin(rules.yaw);
  const kernel = dotKernel(dotSize(view, count));

  // The nose tip is the origin, so its depth is 0: the fade measures how far behind it a point sits.
  const front = 0;
  let depthBuffer: Float32Array | undefined;
  let cellsX = 0;
  const cell = occlusionCell(view, count);
  if (rules.occlusion) {
    cellsX = Math.ceil(width / cell);
    const cellsY = Math.ceil(height / cell);
    depthBuffer = new Float32Array(cellsX * cellsY).fill(-Infinity);
    for (let i = 0; i < count; i += 1) {
      const p = project(
        cloud.positions[i * 3] ?? 0,
        cloud.positions[i * 3 + 1] ?? 0,
        cloud.positions[i * 3 + 2] ?? 0,
        rules.yaw,
        view,
        rules.pitch,
      );
      const cx = Math.floor(p.sx / cell);
      const cy = Math.floor(p.sy / cell);
      if (cx < 0 || cy < 0 || cx >= cellsX || cy >= cellsY) continue;
      const index = cy * cellsX + cx;
      if (p.depth > (depthBuffer[index] ?? -Infinity)) depthBuffer[index] = p.depth;
    }
  }

  for (let i = 0; i < count; i += 1) {
    const x = cloud.positions[i * 3] ?? 0;
    const y = cloud.positions[i * 3 + 1] ?? 0;
    const z = cloud.positions[i * 3 + 2] ?? 0;
    const p = project(x, y, z, rules.yaw, view, rules.pitch);

    if (depthBuffer) {
      // The closest point among this cell and its neighbours, so gaps between points do not leak.
      const cx = Math.floor(p.sx / cell);
      const cy = Math.floor(p.sy / cell);
      let nearest = -Infinity;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cellsX) continue;
          const d = depthBuffer[ny * cellsX + nx];
          if (d !== undefined && d > nearest) nearest = d;
        }
      }
      if (p.depth < nearest - OCCLUSION_BIAS) continue;
    }

    let alpha = POINT_ALPHA * rules.intensity;
    let shade = 1;
    let color: Rgb = palette.text;

    if (rules.slice > 0) {
      color = Math.floor(i / rules.slice) % 2 === 0 ? palette.text : palette.accent;
    } else if (rules.brightness) {
      const luma = clamp01(
        ((cloud.luminance[i] ?? 0) / 255 - levels.low) / (levels.high - levels.low),
      );
      alpha *= LOOK.LUMA_ALPHA_MIN + (1 - LOOK.LUMA_ALPHA_MIN) * luma;
      color = mix(palette.muted, palette.text, luma);
    }

    if (rules.depthFade) {
      const behind = clamp01((front - p.depth) / LOOK.DEPTH_RANGE);
      alpha *= 1 - (1 - LOOK.DEPTH_ALPHA_MIN) * behind;
    }

    let rimAdd = 0;
    if (rules.light || rules.rim) {
      // Normals in view space: the same yaw as the positions.
      const nx0 = cloud.normals[i * 3] ?? 0;
      const ny = cloud.normals[i * 3 + 1] ?? 0;
      const nz0 = cloud.normals[i * 3 + 2] ?? 1;
      const nx = nx0 * cos + nz0 * sin;
      const nz = -nx0 * sin + nz0 * cos;
      // Light is only used with pitch 0 (the draw step), so the tilt does not apply here.
      if (rules.light) shade = keyLight(nx, ny, nz);
      if (rules.rim) rimAdd = rimLight(nx, ny, nz) * POINT_ALPHA * rules.intensity;
    }

    // Soft dots a little wider than the gap between points: overlaps add up, so denser areas
    // (brows, eyes, lips, where the sampler put more points) read brighter, as in the hero.
    const weight = alpha * shade;
    const rimWeight = rimAdd;
    if (kernel.length === 1) {
      splat(r, g, b, width, height, p.sx, p.sy, color, weight, rimWeight, palette.text);
    } else {
      const cx = Math.round(p.sx);
      const cy = Math.round(p.sy);
      for (const [dx, dy, share] of kernel) {
        const px = cx + dx;
        const py = cy + dy;
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const index = py * width + px;
        const w = weight * share;
        const rw = rimWeight * share;
        r[index] = (r[index] ?? 0) + color[0] * w + palette.text[0] * rw;
        g[index] = (g[index] ?? 0) + color[1] * w + palette.text[1] * rw;
        b[index] = (b[index] ?? 0) + color[2] * w + palette.text[2] * rw;
      }
    }
  }

  for (let i = 0; i < pixels; i += 1) {
    const cr = Math.min(r[i] ?? 0, 1);
    const cg = Math.min(g[i] ?? 0, 1);
    const cb = Math.min(b[i] ?? 0, 1);
    const a = Math.max(cr, cg, cb);
    const o = i * 4;
    if (a <= 0) {
      out[o + 3] = 0;
      continue;
    }
    out[o] = (cr / a) * 255;
    out[o + 1] = (cg / a) * 255;
    out[o + 2] = (cb / a) * 255;
    out[o + 3] = a * 255;
  }
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function splat(
  r: Float32Array,
  g: Float32Array,
  b: Float32Array,
  width: number,
  height: number,
  sx: number,
  sy: number,
  color: Rgb,
  weight: number,
  rimWeight: number,
  rimColor: Rgb,
): void {
  const x0 = Math.floor(sx - 0.5);
  const y0 = Math.floor(sy - 0.5);
  const fx = sx - 0.5 - x0;
  const fy = sy - 0.5 - y0;
  const corners: readonly [number, number, number][] = [
    [x0, y0, (1 - fx) * (1 - fy)],
    [x0 + 1, y0, fx * (1 - fy)],
    [x0, y0 + 1, (1 - fx) * fy],
    [x0 + 1, y0 + 1, fx * fy],
  ];
  for (const [px, py, share] of corners) {
    if (px < 0 || py < 0 || px >= width || py >= height) continue;
    const index = py * width + px;
    const w = weight * share;
    const rw = rimWeight * share;
    r[index] = (r[index] ?? 0) + color[0] * w + rimColor[0] * rw;
    g[index] = (g[index] ?? 0) + color[1] * w + rimColor[1] * rw;
    b[index] = (b[index] ?? 0) + color[2] * w + rimColor[2] * rw;
  }
}

/** "#F4F4F6" → [0.957, 0.957, 0.965]. Throws on anything but a 6-digit hex color. */
export function parseHexColor(value: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (!match?.[1]) throw new Error(`Expected a #RRGGBB color, got "${value}".`);
  const n = Number.parseInt(match[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface Ring {
  /** Height in model units and radius around the vertical axis. */
  y: number;
  radius: number;
}

/**
 * The capture path of the scan guide (docs/face-scan-guide.md §5.2): a circle at eye level, one
 * above and one below the chin, as model-space heights relative to the crown and neck.
 */
export function captureRings(bounds: Bounds): Ring[] {
  const neck = bounds.maxY - 1;
  const radius = bounds.radius * 1.05;
  return [
    { y: neck + 0.62, radius },
    { y: bounds.maxY + 0.1, radius: radius * 0.8 },
    { y: neck - 0.05, radius: radius * 0.9 },
  ];
}

/** Camera dots on a ring, projected; `behind` marks the ones hidden behind the head. */
export function ringDots(
  ring: Ring,
  dots: number,
  yaw: number,
  view: View,
  pitch = 0,
): { sx: number; sy: number; behind: boolean }[] {
  return Array.from({ length: dots }, (_, k) => {
    const angle = (k / dots) * Math.PI * 2;
    const x = Math.sin(angle) * ring.radius;
    const z = Math.cos(angle) * ring.radius;
    const p = project(x, ring.y, z, yaw, view, pitch);
    // Behind the head: on the far half of the ring as seen from the camera.
    const front = project(0, ring.y, 0, yaw, view, pitch);
    return { sx: p.sx, sy: p.sy, behind: p.depth < front.depth };
  });
}
