// Project picture, fragment stage (P1.FX.25). The sharp picture: it appears and changes along the
// same left-to-right front as the particles that build it (pictureGrain in home-orbit.glsl), with a
// thin blue edge where it is being built. Colours are sRGB values and are written as is.
//
// Uniforms: uPictureA, uPictureB (the picture on screen and the next one), uPictureChange (0..1, the
//           way between them), uPictureShown (0..1, loose particles → picture), uOrbit (0 during a
//           route transition), uColorAccent (sRGB). Varyings: vUv.

uniform sampler2D uPictureA;
uniform sampler2D uPictureB;
uniform float uPictureChange;
uniform float uPictureShown;
uniform float uOrbit;
uniform vec3 uColorAccent;

varying vec2 vUv;

float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float cloud(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  // The front: mostly the distance from the left edge, broken up by clouds and single specks.
  float speck = hash21(floor(vUv * vec2(320.0, 200.0)));
  float front = 0.62 * vUv.x + 0.38 * (0.6 * cloud(vUv * vec2(26.0, 16.0)) + 0.4 * speck);
  float shown = smoothstep(0.0, 0.05, 1.05 * uPictureShown - 0.9 * front - 0.04);
  float way = clamp((uPictureChange - 0.5 * front) / 0.5, 0.0, 1.0);
  float next = smoothstep(0.86, 0.97, way);
  float built = max(1.0 - smoothstep(0.02, 0.1, way), next) * shown;

  // Both are always read: a texture read inside a branch has no derivatives, so no mipmaps.
  vec3 a = texture2D(uPictureA, vUv).rgb;
  vec3 b = texture2D(uPictureB, vUv).rgb;
  vec3 color = mix(a, b, step(0.001, next));
  color = mix(color, 1.5 * uColorAccent, 3.6 * built * (1.0 - built));

  // The canvas has no MSAA, so the turned edges are smoothed here, over one device px.
  vec2 inside = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-5));
  float alpha = built * clamp(min(inside.x, inside.y), 0.0, 1.0) * uOrbit;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
}
