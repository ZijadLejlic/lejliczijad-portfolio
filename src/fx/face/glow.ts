// A soft blue glow behind the hero head (P1.FACE.16): it lifts the dark side of the portrait off the
// page, so the head has a body even where no light falls on it. One additive quad behind
// everything; its shader adds a little noise, because a gradient this dark shows bands otherwise.

import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

import { PARTICLE_COLORS, hexToRgb } from '../vortex/particles';

/** Lengths are shares of the head's height (model units), relative to its origin (the nose tip). */
export const FACE_GLOW = {
  X: 0.16,
  Y: 0.15,
  Z: -0.8,
  WIDTH: 2.6,
  HEIGHT: 2.3,
  /** Share of the accent colour in the middle; it falls off to nothing at the edge. */
  STRENGTH: 0.19,
} as const;

const vertexShader = /* glsl */ `
varying vec2 vPlace;
void main() {
  vPlace = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying vec2 vPlace;
void main() {
  float near = max(0.0, 1.0 - length(vPlace));
  float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  float glow = uStrength * near * near;
  gl_FragColor = vec4(uColor, max(glow + noise * step(0.0001, glow) / 255.0, 0.0));
}`;

export interface FaceGlow {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  /** Puts the glow behind a head at `placement`; `share` (0..1) is how much of the head is there. */
  place: (placement: { x: number; y: number; scale: number }, share: number) => void;
  dispose: () => void;
}

export function createFaceGlow(): FaceGlow {
  const uniforms = {
    uColor: { value: new Vector3(...hexToRgb(PARTICLE_COLORS.accent)) },
    uStrength: { value: 0 },
  };
  const mesh = new Mesh(
    new PlaneGeometry(FACE_GLOW.WIDTH, FACE_GLOW.HEIGHT),
    new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  mesh.renderOrder = -1;
  mesh.visible = false;
  return {
    mesh,
    place({ x, y, scale }, share) {
      mesh.position.set(x + FACE_GLOW.X * scale, y + FACE_GLOW.Y * scale, FACE_GLOW.Z * scale);
      mesh.scale.setScalar(scale);
      uniforms.uStrength.value = FACE_GLOW.STRENGTH * Math.min(Math.max(share, 0), 1);
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.removeFromParent();
    },
  };
}
