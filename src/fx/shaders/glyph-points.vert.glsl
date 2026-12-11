// Glyph points, vertex stage (P1.FX.20). Draws text (the 404 page's "404") as soft dots in the
// vortex's colours: white and grey by hash, ~3 % accent blue, with a slow per-dot shimmer of alpha
// and size. Dot size is set in CSS px by the owner (about the spacing between dots on screen).
// Intro: while uForm < 1 each dot flies from a random spot in the vortex disk to its place in the
// text, in its own window, left to right (glyphPointForm() mirrors glyphPointForm() in
// src/fx/glyphs/points.ts): eased, along a small arc towards the camera, starting small and faint
// like a vortex grain. The start spots turn with the vortex during the intro.
//
// Attributes: position (model units: ink height 1.0, centred, small z for depth).
// Uniforms: uTime (s), uPixelRatio, uPointPx (CSS px), uDim (0..1, darkens everything),
//           uGreyShare, uAccentRatio, uAccentScale, uAccentBoost (colour mix by hash),
//           uShimmerSpeed (Hz), uShimmerAlpha, uShimmerSize (relative amplitude),
//           uLeft, uRight (model x of the text's edges, for the stagger),
//           uForm (intro progress 0..1; 1 = formed, the flight work is skipped), uIntroStagger,
//           uIntroJitter, uIntroSpin (radians), uIntroArc (model units), uIntroFlightAlpha,
//           uIntroFlightSize, uIntroFadeIn, uVortexMatrix (vortex disk local → world),
//           uDiskInner, uDiskOuter, uDiskThickness (start spots in the disk, world units),
//           uColorWhite, uColorGrey, uColorAccent (sRGB, 0..1).
// Varyings: vAlpha, vColor.

uniform float uTime;
uniform float uPixelRatio;
uniform float uPointPx;
uniform float uDim;
uniform float uGreyShare;
uniform float uAccentRatio;
uniform float uAccentScale;
uniform float uAccentBoost;
uniform float uShimmerSpeed;
uniform float uShimmerAlpha;
uniform float uShimmerSize;
uniform float uLeft;
uniform float uRight;
uniform float uForm;
uniform float uIntroStagger;
uniform float uIntroJitter;
uniform float uIntroSpin;
uniform float uIntroArc;
uniform float uIntroFlightAlpha;
uniform float uIntroFlightSize;
uniform float uIntroFadeIn;
uniform mat4 uVortexMatrix;
uniform float uDiskInner;
uniform float uDiskOuter;
uniform float uDiskThickness;
uniform vec3 uColorWhite;
uniform vec3 uColorGrey;
uniform vec3 uColorAccent;

varying float vAlpha;
varying vec3 vColor;

const float TAU = 6.28318530718;
const float PI = 3.14159265359;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float easeInOutCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}

// The dot's own progress (0..1, not eased): the left edge of the text first.
float glyphPointForm(float x, float random) {
  float left = clamp((x - uLeft) / max(uRight - uLeft, 0.001), 0.0, 1.0);
  float delay = (left * (1.0 - uIntroJitter) + random * uIntroJitter) * uIntroStagger;
  return clamp((uForm - delay) / (1.0 - uIntroStagger), 0.0, 1.0);
}

void main() {
  float h = hash13(position * 1000.0);
  float h2 = hash13(position * 1000.0 + 19.19);
  float h3 = hash13(position * 1000.0 + 41.7);

  // Shimmer: own speed (0.6–1.4 × base) and phase per dot; well under 1 Hz, nothing flashes.
  float wave = sin(TAU * (uTime * uShimmerSpeed * (0.6 + 0.8 * h2) + h));

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float landed = 1.0;
  if (uForm < 1.0) {
    landed = easeInOutCubic(glyphPointForm(position.x, h));
    float h4 = hash13(position * 1000.0 + 83.3);
    float h5 = hash13(position * 1000.0 + 127.1);
    float angle = TAU * h3 + uIntroSpin * uForm;
    // Two hashes averaged: most start spots sit around the middle of the disk, where it is densest.
    float radius = mix(uDiskInner, uDiskOuter, 0.5 * (h4 + h5));
    vec3 disk = vec3(cos(angle) * radius, (h2 - 0.5) * uDiskThickness, sin(angle) * radius);
    vec3 start = (uVortexMatrix * vec4(disk, 1.0)).xyz;
    vec3 target = (modelMatrix * vec4(position, 1.0)).xyz;
    mvPosition = viewMatrix * vec4(mix(start, target, landed), 1.0);
    mvPosition.z += uIntroArc * length(modelViewMatrix[0].xyz) * sin(PI * landed);
  }
  gl_Position = projectionMatrix * mvPosition;

  bool accent = h3 < uAccentRatio;
  vColor = accent ? uColorAccent : (h2 < uGreyShare ? uColorGrey : uColorWhite);

  float size = uPointPx * (accent ? uAccentScale : 1.0) * (1.0 + uShimmerSize * wave) *
    mix(uIntroFlightSize, 1.0, landed) * uPixelRatio;
  gl_PointSize = max(size, 1.0);
  // Sub-pixel dots are drawn at one pixel with alpha scaled by the area they should cover.
  float energy = clamp(size * size, 0.0, 1.0);
  vAlpha = (accent ? uAccentBoost : 1.0) * (1.0 + uShimmerAlpha * wave) * energy * (1.0 - uDim) *
    mix(uIntroFlightAlpha, 1.0, landed) * smoothstep(0.0, uIntroFadeIn, uForm);
}
