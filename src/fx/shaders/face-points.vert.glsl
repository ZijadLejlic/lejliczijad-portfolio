// Face points, vertex stage (P1.FACE.05). Draws the head from face.bin as soft dots: the brighter
// the scan's texture at a point, the larger and brighter the dot, so skin reads as light and brows,
// eyes and lips as darker gaps (the sampler puts more, but dimmer, points there). Points nearer the
// camera than the nose are full size; points that fall back towards the ears and the back of the
// head get smaller and fainter, which gives the head its volume. A slow per-point shimmer, partly
// shared by neighbours, moves alpha, size and position a little, so the head looks alive at rest.
//
// Attributes: position (model units: head height 1.0, origin at the nose tip, face towards +z),
//             luminance (0..1, normalized from u8).
// Uniforms: uTime (s), uPointSize (px at view depth 1, before DPR), uMaxPointSize (px cap, before
//           DPR), uPixelRatio, uDensityScale (size factor for tiers with fewer points),
//           uLumaLow, uLumaHigh (luminance levels: below low = darkest, above high = brightest),
//           uLumaSizeMin, uLumaAlphaMin (size and alpha factor of the darkest points),
//           uDepthRange (model units behind the nose where the depth fade ends),
//           uDepthSizeMin, uDepthAlphaMin (size and alpha factor at the end of the depth fade),
//           uShimmerSpeed (Hz, per-point speed varies around it), uShimmerAlpha, uShimmerSize
//           (relative amplitude), uShimmerJitter (position jitter, model units),
//           uDim (0..1, darkens the whole head; per breakpoint, P1.FACE.10),
//           uFadeLow, uFadeHigh (model y: the head fades out below uFadeHigh and is gone at
//           uFadeLow, so a neck never runs into the copy; equal values turn the fade off).
// Varyings: vAlpha (luminance × depth × shimmer), vLuma (levelled luminance, for colour).

uniform float uTime;
uniform float uPointSize;
uniform float uMaxPointSize;
uniform float uPixelRatio;
uniform float uDensityScale;
uniform float uLumaLow;
uniform float uLumaHigh;
uniform float uLumaSizeMin;
uniform float uLumaAlphaMin;
uniform float uDepthRange;
uniform float uDepthSizeMin;
uniform float uDepthAlphaMin;
uniform float uShimmerSpeed;
uniform float uShimmerAlpha;
uniform float uShimmerSize;
uniform float uShimmerJitter;
uniform float uDim;
uniform float uFadeLow;
uniform float uFadeHigh;

attribute float luminance;

varying float vAlpha;
varying float vLuma;

const float TAU = 6.28318530718;
// Points are never drawn smaller than this; smaller ones dim instead (as in the vortex).
const float MIN_POINT_PX = 1.0;
// Spatial frequency of the shared part of the shimmer phase (model units): a few soft patches
// across the face, so the sparkle drifts instead of looking like per-pixel noise.
const float SHIMMER_FREQUENCY = 9.0;
// Share of the phase that comes from the spatial pattern; the rest is per point.
const float SHIMMER_SHARED = 0.35;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

void main() {
  // Per-point randomness from the model position, so it is the same on every frame and device.
  float h = hash13(position * 1000.0);
  float h2 = hash13(position * 1000.0 + 19.19);

  // Shimmer: each point has its own speed (0.6–1.4 × base) and phase, partly shared with its
  // neighbours. At the base speed of well under 1 Hz nothing flashes (AGENTS.md §9: < 3 per second).
  vec3 q = position * SHIMMER_FREQUENCY;
  float shared = 0.5 + 0.5 * sin(q.x + sin(q.y * 1.3) + q.z * 0.7);
  float phase = mix(h, shared, SHIMMER_SHARED);
  float speed = uShimmerSpeed * (0.6 + 0.8 * h2);
  float wave = sin(TAU * (uTime * speed + phase));
  float wave2 = sin(TAU * (uTime * speed * 0.73 + h2));

  vec3 jitter = vec3(wave, wave2, wave * wave2) * uShimmerJitter;
  vec4 mvPosition = modelViewMatrix * vec4(position + jitter, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  // Depth behind the nose in model units: view depth minus the origin's view depth, divided by the
  // object's scale, so the fade does not change when the head is scaled per breakpoint.
  float depth = max(-mvPosition.z, 0.001);
  float originDepth = -(modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z;
  float scale = length(modelViewMatrix[0].xyz);
  float behind = clamp((depth - originDepth) / (scale * uDepthRange), 0.0, 1.0);
  float depthT = smoothstep(0.0, 1.0, behind);

  float luma = clamp((luminance - uLumaLow) / max(uLumaHigh - uLumaLow, 0.001), 0.0, 1.0);

  float sizeFactor = mix(uLumaSizeMin, 1.0, luma) * mix(1.0, uDepthSizeMin, depthT) *
    (1.0 + uShimmerSize * wave);
  float size = min(uPointSize * uDensityScale * sizeFactor / depth, uMaxPointSize) * uPixelRatio;
  // Sub-pixel points are drawn at one pixel with alpha scaled by the area they should cover.
  float energy = clamp(size * size, 0.0, 1.0);

  // Placement fade (P1.FACE.10): on the model's own y, so it follows the head when it is scaled.
  float fade = uFadeHigh > uFadeLow ? smoothstep(uFadeLow, uFadeHigh, position.y) : 1.0;

  gl_PointSize = max(size, MIN_POINT_PX);
  vAlpha = mix(uLumaAlphaMin, 1.0, luma) * mix(1.0, uDepthAlphaMin, depthT) *
    (1.0 + uShimmerAlpha * wave) * energy * fade * (1.0 - uDim);
  vLuma = luma;
}
