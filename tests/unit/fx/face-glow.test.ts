import { describe, expect, it } from 'vitest';

import { FACE_GLOW, createFaceGlow } from '@/fx/face/glow';

describe('createFaceGlow (P1.FACE.16)', () => {
  it('starts hidden and draws behind everything, without touching depth', () => {
    const { mesh } = createFaceGlow();
    expect(mesh.visible).toBe(false);
    expect(mesh.renderOrder).toBeLessThan(0);
    expect(mesh.material.depthTest).toBe(false);
    expect(mesh.material.depthWrite).toBe(false);
  });

  it('sits behind the head at the head’s scale and fades with it', () => {
    const { mesh, place } = createFaceGlow();
    place({ x: 2, y: -1, scale: 3 }, 0.5);
    expect(mesh.position.toArray()).toEqual([
      2 + FACE_GLOW.X * 3,
      -1 + FACE_GLOW.Y * 3,
      FACE_GLOW.Z * 3,
    ]);
    expect(mesh.scale.x).toBe(3);
    expect(mesh.material.uniforms.uStrength?.value).toBeCloseTo(FACE_GLOW.STRENGTH / 2);
    place({ x: 0, y: 0, scale: 1 }, 4);
    expect(mesh.material.uniforms.uStrength?.value).toBeCloseTo(FACE_GLOW.STRENGTH);
    place({ x: 0, y: 0, scale: 1 }, -1);
    expect(mesh.material.uniforms.uStrength?.value).toBe(0);
  });

  it('frees its geometry and material on dispose', () => {
    const { mesh, dispose } = createFaceGlow();
    let freed = 0;
    mesh.geometry.addEventListener('dispose', () => (freed += 1));
    mesh.material.addEventListener('dispose', () => (freed += 1));
    dispose();
    expect(freed).toBe(2);
  });
});
