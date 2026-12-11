// Glyph points, fragment stage (P1.FX.20). The same soft round dot as the vortex and the head
// (Gaussian falloff and a small brighter core), drawn with additive blending. Colours arrive as sRGB
// and are written as is (this ShaderMaterial skips three's colour-space conversion).
//
// Uniforms: uOpacity (peak alpha of one dot).
// Varyings: vAlpha, vColor (see the vertex stage).

uniform float uOpacity;

varying float vAlpha;
varying vec3 vColor;

// exp(-d * FALLOFF) is ~0.02 at the edge, so the dot fades out before the discard.
const float FALLOFF = 4.0;
// A small, sharper core keeps 1–2 px dots readable.
const float CORE = 0.35;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0;
  if (d > 1.0) discard;
  float shape = mix(exp(-d * FALLOFF), 1.0, (1.0 - smoothstep(0.0, CORE, d)) * 0.5);
  gl_FragColor = vec4(vColor, shape * vAlpha * uOpacity);
}
