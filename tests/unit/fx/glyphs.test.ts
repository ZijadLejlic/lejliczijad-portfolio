import { AdditiveBlending, Object3D, PerspectiveCamera, Scene } from 'three';
import { describe, expect, it } from 'vitest';

import type { FrameCallback, SubscribeOptions } from '@/fx/core/loop';
import { GLYPH_ANCHOR_ATTRIBUTE, GLYPH_DRAWN, GLYPH_FORMING } from '@/fx/glyphs/anchor';
import {
  GLYPH_RENDER_ORDER,
  attachGlyphs,
  glyphText,
  placeGlyphs,
  type GlyphRoot,
} from '@/fx/glyphs/glyphs';
import {
  GLYPH_DISK,
  GLYPH_LOOK,
  createGlyphPoints,
  glyphDiskMatrix,
  glyphPointForm,
  glyphPointPx,
} from '@/fx/glyphs/points';
import {
  GLYPH_MOBILE_MAX_POINTS,
  GLYPH_TIER_POINTS,
  glyphBudget,
  glyphFont,
  sampleMask,
  seededRandom,
  type GlyphMask,
} from '@/fx/glyphs/sample';
import fragmentShader from '@/fx/shaders/glyph-points.frag.glsl?raw';
import vertexShader from '@/fx/shaders/glyph-points.vert.glsl?raw';
import { PARTICLE_LOOK } from '@/fx/vortex/particles';

// P1.FX.20: the particle "404". Everything but the 2D raster and drawing is pure or plain three.js;
// drawing on a real GPU is covered by tests/e2e/fx-glyphs.spec.ts.

/** A mask with an ink rectangle from (x0, y0) to (x1, y1), exclusive. */
function rectMask(width: number, height: number, x0: number, y0: number, x1: number, y1: number) {
  const alpha = new Uint8Array(width * height);
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) alpha[y * width + x] = 255;
  return { alpha, width, height } satisfies GlyphMask;
}

describe('glyphBudget', () => {
  it('follows the tier and caps phones', () => {
    expect(glyphBudget('high', false)).toBe(GLYPH_TIER_POINTS.high);
    expect(glyphBudget('low', false)).toBe(GLYPH_TIER_POINTS.low);
    expect(glyphBudget('high', true)).toBe(GLYPH_MOBILE_MAX_POINTS);
    expect(glyphBudget('low', true)).toBe(Math.min(GLYPH_TIER_POINTS.low, GLYPH_MOBILE_MAX_POINTS));
  });

  it('gives fewer points to weaker tiers', () => {
    expect(GLYPH_TIER_POINTS.high).toBeGreaterThan(GLYPH_TIER_POINTS.medium);
    expect(GLYPH_TIER_POINTS.medium).toBeGreaterThan(GLYPH_TIER_POINTS.low);
  });
});

describe('seededRandom', () => {
  it('repeats for the same seed and stays in 0..1', () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    for (let i = 0; i < 100; i += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('sampleMask', () => {
  it('puts every point on the ink, centred, with ink height 1', () => {
    // Ink 40 × 20 px: width 2 in model units.
    const cloud = sampleMask(rectMask(100, 60, 30, 20, 70, 40), 500);
    expect(cloud.count).toBe(500);
    expect(cloud.height).toBe(1);
    expect(cloud.width).toBeCloseTo(2);
    expect(cloud.inkArea).toBeCloseTo(2);
    for (let i = 0; i < cloud.count; i += 1) {
      const x = cloud.positions[i * 3] ?? NaN;
      const y = cloud.positions[i * 3 + 1] ?? NaN;
      const z = cloud.positions[i * 3 + 2] ?? NaN;
      expect(Math.abs(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(y)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(z)).toBeLessThanOrEqual(0.03);
    }
  });

  it('never places a point in a gap between strokes', () => {
    // Two ink bars with a gap from x = 20 to 40.
    const mask = rectMask(60, 20, 0, 0, 20, 20);
    for (let y = 0; y < 20; y += 1) for (let x = 40; x < 60; x += 1) mask.alpha[y * 60 + x] = 255;
    const cloud = sampleMask(mask, 1000);
    // Pixel x → model x: (px − 30) / 20; the gap is −0.5 < x < 0.5.
    for (let i = 0; i < cloud.count; i += 1) {
      const x = cloud.positions[i * 3] ?? 0;
      expect(x <= -0.5 || x >= 0.5).toBe(true);
    }
  });

  it('ignores pixels below the ink threshold', () => {
    const mask = rectMask(10, 10, 0, 0, 10, 10);
    mask.alpha.fill(100);
    expect(sampleMask(mask, 10).count).toBe(0);
  });

  it('gives the same cloud for the same seed', () => {
    const mask = rectMask(50, 30, 5, 5, 45, 25);
    expect(sampleMask(mask, 200, { seed: 3 }).positions).toEqual(
      sampleMask(mask, 200, { seed: 3 }).positions,
    );
  });

  it('gives no points for an empty mask', () => {
    const cloud = sampleMask({ alpha: new Uint8Array(100), width: 10, height: 10 }, 50);
    expect(cloud.count).toBe(0);
    expect(cloud.positions).toHaveLength(0);
  });
});

describe('glyphFont', () => {
  it('uses the H1 face and weight', () => {
    expect(glyphFont(100)).toBe("600 100px 'Clash Display', 'Clash Display Fallback', sans-serif");
  });
});

describe('glyphPointForm', () => {
  it('starts with the left edge and lands every dot by the end', () => {
    expect(glyphPointForm(0, 0, 0)).toBe(0);
    expect(glyphPointForm(0.3, 0, 0)).toBeGreaterThan(0);
    expect(glyphPointForm(0.3, 1, 0)).toBe(0);
    for (const left of [0, 0.5, 1])
      for (const random of [0, 1]) {
        expect(glyphPointForm(1, left, random)).toBe(1);
      }
  });
});

describe('glyphPointPx', () => {
  it('follows the spacing between dots within the limits', () => {
    expect(glyphPointPx(40_000, 10_000)).toBeCloseTo(2 * GLYPH_LOOK.SPACING_SIZE);
    expect(glyphPointPx(100, 10_000)).toBe(GLYPH_LOOK.MIN_POINT_PX);
    expect(glyphPointPx(10_000_000, 100)).toBe(GLYPH_LOOK.MAX_POINT_PX);
    expect(glyphPointPx(0, 0)).toBe(GLYPH_LOOK.MIN_POINT_PX);
  });
});

describe('createGlyphPoints', () => {
  const cloud = sampleMask(rectMask(80, 40, 10, 10, 70, 30), 300);

  it('draws additive soft dots, formed until an intro starts', () => {
    const glyphs = createGlyphPoints(cloud);
    const { material } = glyphs.points;
    expect(material.blending).toBe(AdditiveBlending);
    expect(material.depthWrite).toBe(false);
    expect(material.uniforms.uForm?.value).toBe(1);
    expect(glyphs.points.geometry.getAttribute('position').count).toBe(300);
  });

  it('staggers over the width of the text', () => {
    const { material } = createGlyphPoints(cloud).points;
    expect(material.uniforms.uLeft?.value).toBeCloseTo(-cloud.width / 2);
    expect(material.uniforms.uRight?.value).toBeCloseTo(cloud.width / 2);
  });

  it('clamps form and dim, and takes the dot size', () => {
    const glyphs = createGlyphPoints(cloud);
    glyphs.setForm(2);
    glyphs.setDim(-1);
    glyphs.setPointPx(2.5);
    const { uniforms } = glyphs.points.material;
    expect(uniforms.uForm?.value).toBe(1);
    expect(uniforms.uDim?.value).toBe(0);
    expect(uniforms.uPointPx?.value).toBe(2.5);
  });

  it('starts every flight in the tilted disk', () => {
    const disk = new Object3D();
    disk.rotation.set(GLYPH_DISK.TILT_X, 0, GLYPH_DISK.TURN_Z);
    disk.updateMatrixWorld();
    glyphDiskMatrix().elements.forEach((value, i) => {
      expect(value).toBeCloseTo(disk.matrixWorld.elements[i] ?? NaN, 12);
    });
  });

  it('keeps the accent share of the particles', () => {
    expect(GLYPH_LOOK.ACCENT_RATIO).toBe(PARTICLE_LOOK.ACCENT_RATIO);
  });

  it('shimmers far below 3 flashes a second', () => {
    expect(GLYPH_LOOK.SHIMMER_SPEED * 1.4).toBeLessThan(1);
  });

  it('forms within 2.5 s', () => {
    expect(GLYPH_LOOK.INTRO_DURATION_S).toBeLessThanOrEqual(2.5);
  });

  it('declares every material uniform in a shader, and every shader uniform in the material', () => {
    const { points } = createGlyphPoints(cloud);
    const declared = new Set(
      [...`${vertexShader}\n${fragmentShader}`.matchAll(/^uniform \w+ (\w+);/gm)].map((m) => m[1]),
    );
    expect(new Set(Object.keys(points.material.uniforms))).toEqual(declared);
  });
});

describe('placeGlyphs', () => {
  const viewport = { width: 1000, height: 800 };
  // Visible height on z = 0 is 8 units, so 1 unit = 100 px.
  const camera = { z: 4, fov: (2 * Math.atan(1) * 180) / Math.PI };

  it('fits the text by height in a wide box, left-aligned', () => {
    const placement = placeGlyphs(
      { left: 100, top: 100, width: 800, height: 200 },
      viewport,
      camera,
      { width: 2, height: 1 },
    );
    expect(placement?.pxPerUnit).toBeCloseTo(200);
    // Text spans 400 px from x = 100: centre at 300 px, −200 px from the middle → −2 units.
    expect(placement?.x).toBeCloseTo(-2);
    // Box centre at 200 px, 200 px above the middle → +2 units.
    expect(placement?.y).toBeCloseTo(2);
    expect(placement?.scale).toBeCloseTo(2);
  });

  it('fits the text by width in a narrow box', () => {
    const placement = placeGlyphs({ left: 0, top: 0, width: 300, height: 400 }, viewport, camera, {
      width: 3,
      height: 1,
    });
    expect(placement?.pxPerUnit).toBeCloseTo(100);
  });

  it('gives nothing for an empty box or cloud', () => {
    const box = { left: 0, top: 0, width: 0, height: 100 };
    expect(placeGlyphs(box, viewport, camera, { width: 1, height: 1 })).toBeNull();
    expect(
      placeGlyphs({ ...box, width: 100 }, viewport, camera, { width: 0, height: 0 }),
    ).toBeNull();
  });
});

describe('glyphText', () => {
  it('reads the anchor text with whitespace collapsed', () => {
    expect(glyphText({ textContent: '\n  404 \n' } as unknown as Element)).toBe('404');
    expect(glyphText({ textContent: null } as unknown as Element)).toBe('');
  });
});

describe('attachGlyphs', () => {
  class FakeAnchor {
    readonly attributes = new Map<string, string>([[GLYPH_ANCHOR_ATTRIBUTE, '']]);
    textContent = '404';
    box = { left: 0, top: 0, width: 400, height: 200 };
    getBoundingClientRect() {
      return { ...this.box, right: this.box.left + this.box.width, bottom: this.box.height };
    }
    getAttribute(name: string) {
      return this.attributes.get(name) ?? null;
    }
    setAttribute(name: string, value: string) {
      this.attributes.set(name, value);
    }
  }

  function setup(introOverride: 'on' | 'off' | null = null) {
    const subscribers: FrameCallback[] = [];
    let order: number | undefined;
    const loop = {
      subscribe: (callback: FrameCallback, options?: SubscribeOptions) => {
        subscribers.push(callback);
        order = options?.order;
        return () => subscribers.splice(subscribers.indexOf(callback), 1);
      },
    };
    let anchor: FakeAnchor | null = new FakeAnchor();
    const root: GlyphRoot = {
      querySelector: () => anchor as unknown as Element | null,
      querySelectorAll: () => (anchor ? [anchor as unknown as Element] : []),
      documentElement: { hasAttribute: () => false },
    };
    const scene = new Scene();
    const camera = new PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.z = 6.5;
    let rasterized = 0;
    const glyphs = attachGlyphs({
      loop,
      scene,
      camera,
      quality: 'low',
      mobile: false,
      viewport: () => ({ width: 1000, height: 800 }),
      introOverride,
      rasterize: () => {
        rasterized += 1;
        return Promise.resolve(rectMask(80, 40, 10, 10, 70, 30));
      },
      root,
    });
    const frame = (delta = 1 / 60): void => {
      for (const callback of [...subscribers]) callback({ delta, time: 0, frame: 0 });
    };
    return {
      glyphs,
      scene,
      frame,
      order: () => order,
      subscribers,
      anchor: () => anchor,
      setAnchor: (next: FakeAnchor | null) => {
        anchor = next;
      },
      rasterized: () => rasterized,
    };
  }

  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('runs before drawing', () => {
    const { order } = setup();
    expect(order()).toBeLessThan(0);
    expect(order()).toBeGreaterThan(-100);
  });

  it('builds the cloud once from the anchor text, then forms the text', async () => {
    const { glyphs, scene, frame, anchor, rasterized } = setup();
    frame();
    expect(glyphs.snapshot.state).toBe('loading');
    await flush();
    frame();
    expect(rasterized()).toBe(1);
    expect(glyphs.snapshot.count).toBe(GLYPH_TIER_POINTS.low);
    const points = scene.children[0];
    expect(points?.visible).toBe(true);
    expect(points?.renderOrder).toBe(GLYPH_RENDER_ORDER);
    expect(anchor()?.getAttribute(GLYPH_ANCHOR_ATTRIBUTE)).toBe(GLYPH_FORMING);
    for (let i = 0; i < 200; i += 1) frame(0.05);
    expect(anchor()?.getAttribute(GLYPH_ANCHOR_ATTRIBUTE)).toBe(GLYPH_DRAWN);
    expect(glyphs.snapshot.state).toBe('drawn');
    expect(rasterized()).toBe(1);
  });

  it('shows the text formed at once with ?intro=off', async () => {
    const { frame, anchor } = setup('off');
    frame();
    await flush();
    frame();
    expect(anchor()?.getAttribute(GLYPH_ANCHOR_ATTRIBUTE)).toBe(GLYPH_DRAWN);
  });

  it('hides the points on a page without an anchor and replays the intro on the next one', async () => {
    const { glyphs, scene, frame, setAnchor, rasterized } = setup();
    frame();
    await flush();
    for (let i = 0; i < 200; i += 1) frame(0.05);
    setAnchor(null);
    frame();
    expect(scene.children[0]?.visible).toBe(false);
    expect(glyphs.snapshot.state).toBe('none');
    const next = new FakeAnchor();
    setAnchor(next);
    frame();
    expect(next.getAttribute(GLYPH_ANCHOR_ATTRIBUTE)).toBe(GLYPH_FORMING);
    expect(rasterized()).toBe(1);
  });

  it('hides the points while the anchor is off screen', async () => {
    const { scene, frame, anchor } = setup();
    frame();
    await flush();
    const current = anchor();
    if (current) current.box = { left: 0, top: 2000, width: 400, height: 200 };
    frame();
    expect(scene.children[0]?.visible).toBe(false);
  });

  it('gives the anchor its own text back and leaves the scene on dispose', async () => {
    const { glyphs, scene, frame, anchor, subscribers } = setup();
    frame();
    await flush();
    frame();
    glyphs.dispose();
    expect(anchor()?.getAttribute(GLYPH_ANCHOR_ATTRIBUTE)).toBe('');
    expect(scene.children).toHaveLength(0);
    expect(subscribers).toHaveLength(0);
  });
});
