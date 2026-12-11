// Face points, fragment stage (P1.FACE.05). The same soft round dot as the vortex (Gaussian falloff
// and a small brighter core, no hard rim), grey for dark parts of the scan and white for light
// ones, drawn with additive blending. Colours arrive as sRGB values and are written as is, because
// this ShaderMaterial skips three's colour-space conversion.
//
// Uniforms: uOpacity (peak alpha of one dot; later tasks fade the whole head with it),
//           uColorWhite, uColorGrey (sRGB, 0..1).
// Varyings: vAlpha, vLuma, vRim (see the vertex stage). Rim light is white, whatever the scan's
//           luminance under it (P1.FACE.14).

uniform float uOpacity;
uniform vec3 uColorWhite;
uniform vec3 uColorGrey;

varying float vAlpha;
varying float vLuma;
varying float vRim;

// exp(-d * FALLOFF) is ~0.02 at the edge, so the dot fades out before the discard.
const float FALLOFF = 4.0;
// A small, sharper core keeps 1–2 px dots readable.
const float CORE = 0.35;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0; // 0 at the centre, 1 at the edge
  if (d > 1.0) discard;
  float soft = exp(-d * FALLOFF);
  float core = 1.0 - smoothstep(0.0, CORE, d);
  float shape = mix(soft, 1.0, core * 0.5);

  vec3 color = mix(mix(uColorGrey, uColorWhite, vLuma), uColorWhite, vRim);
  gl_FragColor = vec4(color, shape * vAlpha * uOpacity);
}
