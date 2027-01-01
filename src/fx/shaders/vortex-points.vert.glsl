// Particles of Home and of the page shapes, vertex stage (P1.FX.09). home-orbit.glsl places each one
// and gives it its look; this stage lets it come and go. A particle lives for its own 6 to 20 seconds
// and starts over at once, and it fades in and out at both ends, so the dust keeps twinkling
// (P6.REF.28). Its life is a pure function of its identity and time: nothing is simulated.
//
// Attributes: reference (identity of the particle, 0..1 in a grid; `position` is unused, three needs
//             it to count).
// Uniforms: uPixelRatio, uTime (seconds the loop has run), uDim (0 = full brightness, 1 = black).
// Varyings: vAlpha, vColorMix (0 = grey, 1 = white), vAccent (1 = blue), vSoft and vTint (declared in
//           home-orbit.glsl).

uniform float uPixelRatio;
uniform float uTime;
uniform float uDim;

attribute vec2 reference;

varying float vAlpha;
varying float vColorMix;
varying float vAccent;

// Shortest and longest life in seconds.
const float LIFE_MIN = 6.0;
const float LIFE_MAX = 20.0;
// Share of a life over which a particle fades in, and again out.
const float FADE = 0.08;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Brightness of a particle at this moment of its life, 0..1.
float lifeFade(vec2 id) {
  float lifespan = mix(LIFE_MIN, LIFE_MAX, hash12(id + 17.31));
  float age = fract(hash12(id + 91.7) + uTime / lifespan);
  return smoothstep(0.0, FADE, age) * (1.0 - smoothstep(1.0 - FADE, 1.0, age));
}

void main() {
  vec2 id = reference * 4096.0;
  applyOrbit(id, lifeFade(id) * (1.0 - uDim), uPixelRatio, vColorMix, vAccent, vAlpha);
}
