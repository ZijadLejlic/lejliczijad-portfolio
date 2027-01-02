import { CustomBlending, DoubleSide, MinEquation, type InstancedBufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';

import fragmentShader from '@/fx/shaders/shield.frag.glsl?raw';
import vertexShader from '@/fx/shaders/shield.vert.glsl?raw';
import {
  SHIELD_REACH_PX,
  SHIELD_RENDER_ORDER,
  createShieldLayer,
  selectShieldRects,
  shieldBox,
  type ShieldRect,
} from '@/fx/vortex/shields';
import { shieldCeiling } from '@/lib/fx-shield';

const VIEWPORT = { width: 1000, height: 800 };
const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});

describe('selectShieldRects', () => {
  it('keeps blocks near the viewport with their tone ceiling', () => {
    const rects = selectShieldRects(
      [
        { box: box(10, 10, 200, 60), tone: 'muted' },
        { box: box(10, -SHIELD_REACH_PX + 5 - 50, 200, -SHIELD_REACH_PX + 5), tone: 'large' },
      ],
      VIEWPORT,
    );
    expect(rects).toEqual([
      { ...box(10, 10, 200, 60), ceiling: shieldCeiling('muted') },
      {
        ...box(10, -SHIELD_REACH_PX - 45, 200, -SHIELD_REACH_PX + 5),
        ceiling: shieldCeiling('large'),
      },
    ]);
  });

  it('reads boxes whose fields are getters, like a DOMRect', () => {
    const rectLike = Object.create({
      get left() {
        return 5;
      },
      get top() {
        return 6;
      },
      get right() {
        return 50;
      },
      get bottom() {
        return 60;
      },
    }) as { left: number; top: number; right: number; bottom: number };
    expect(selectShieldRects([{ box: rectLike, tone: 'text' }], VIEWPORT)).toEqual([
      { ...box(5, 6, 50, 60), ceiling: shieldCeiling('text') },
    ]);
  });

  it('drops empty boxes and blocks the feather cannot reach', () => {
    const rects = selectShieldRects(
      [
        { box: box(10, 10, 10, 60), tone: 'text' },
        { box: box(10, 900, 200, 950), tone: 'text' },
        { box: box(-400, 10, -SHIELD_REACH_PX - 1, 60), tone: 'text' },
        { box: box(10, VIEWPORT.height + SHIELD_REACH_PX + 1, 200, 2000), tone: 'text' },
      ],
      VIEWPORT,
    );
    expect(rects).toEqual([]);
  });
});

describe('shieldBox', () => {
  it('shields the content, not the full-width element box', () => {
    // A two-word heading in a 1000 px wide block: only the words need the ceiling.
    expect(shieldBox(box(0, 10, 1000, 80), box(0, 14, 260, 76))).toEqual(box(0, 14, 260, 76));
  });

  it('falls back to the element box when the content takes no space', () => {
    expect(shieldBox(box(10, 10, 60, 40), box(0, 0, 0, 0))).toEqual(box(10, 10, 60, 40));
    expect(shieldBox(box(10, 10, 60, 40), null)).toEqual(box(10, 10, 60, 40));
  });
});

describe('createShieldLayer', () => {
  const rect = (i: number): ShieldRect => ({ ...box(i, i, i + 10, i + 10), ceiling: 0.1 });

  it('draws after the particles with MIN blending in screen space', () => {
    const { mesh } = createShieldLayer();
    expect(mesh.renderOrder).toBe(SHIELD_RENDER_ORDER);
    expect(mesh.frustumCulled).toBe(false);
    expect(mesh.material.blending).toBe(CustomBlending);
    expect(mesh.material.blendEquation).toBe(MinEquation);
    expect(mesh.material.blendEquationAlpha).toBe(MinEquation);
    expect(mesh.material.depthTest).toBe(false);
    expect(mesh.material.side).toBe(DoubleSide);
  });

  it('writes one instance per block and hides itself when there are none', () => {
    const layer = createShieldLayer();
    layer.update([rect(1), rect(2)], VIEWPORT);
    expect(layer.mesh.visible).toBe(true);
    expect(layer.mesh.geometry.instanceCount).toBe(2);
    const attr = layer.mesh.geometry.getAttribute('aRect') as InstancedBufferAttribute;
    expect(Array.from(attr.array.slice(4, 8))).toEqual([2, 2, 12, 12]);
    layer.update([], VIEWPORT);
    expect(layer.mesh.visible).toBe(false);
    expect(layer.mesh.geometry.instanceCount).toBe(0);
  });

  it('grows past its first capacity', () => {
    const layer = createShieldLayer();
    const many = Array.from({ length: 100 }, (_, i) => rect(i));
    layer.update(many, VIEWPORT);
    expect(layer.mesh.geometry.instanceCount).toBe(100);
    const ceiling = layer.mesh.geometry.getAttribute('aCeiling') as InstancedBufferAttribute;
    expect(ceiling.count).toBeGreaterThanOrEqual(100);
  });
});

describe('shield shaders', () => {
  it('declare the uniforms and attributes the layer sets', () => {
    for (const name of ['uViewport', 'uPad', 'uFeather', 'aRect', 'aCeiling']) {
      expect(vertexShader).toContain(name);
    }
    expect(fragmentShader).toContain('uFeather');
  });
});

it('does not flag stationary shield buffers for upload and tracks changes separately', () => {
  const layer = createShieldLayer();
  const block = { ...box(0.1, 2, 30, 45), ceiling: 0.1 };
  layer.update([block], VIEWPORT);
  const position = layer.mesh.geometry.getAttribute('aRect') as InstancedBufferAttribute;
  const tone = layer.mesh.geometry.getAttribute('aCeiling') as InstancedBufferAttribute;
  const versions = [position.version, tone.version];
  for (let frame = 0; frame < 60; frame++) layer.update([{ ...block }], VIEWPORT);
  expect([position.version, tone.version]).toEqual(versions);
  const before = position.version;
  layer.update([{ ...block, top: 3 }], VIEWPORT);
  expect([position.version, tone.version]).toEqual([before + 1, versions[1]]);
  const ceiling = tone.version;
  layer.update([{ ...block, top: 3, ceiling: 0.2 }], VIEWPORT);
  expect([position.version, tone.version]).toEqual([before + 1, ceiling + 1]);
  layer.dispose();
});
