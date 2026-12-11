// Face points, vertex stage (P1.FACE.05). Draws the head from face.bin as soft dots: the brighter
// the scan's texture at a point, the larger and brighter the dot, so skin reads as light and brows,
// eyes and lips as darker gaps (the sampler puts more, but dimmer, points there). Points nearer the
// camera than the nose are full size; points that fall back towards the ears and the back of the
// head get smaller and fainter, which gives the head its volume. A slow per-point shimmer, partly
// shared by neighbours, moves alpha, size and position a little, so the head looks alive at rest.
// Hover scatter (P1.FACE.08): points within a screen-space radius of the scatter field are pushed
// away from its centre and lifted a little towards the camera; the field's spring (scatter.ts)
// brings them back. The push falls off to zero at the radius and never reorders points.
// Intro (P1.FACE.06): while uForm < 1 each point flies from a random spot in the vortex disk to its
// place on the face, in its own window (face-intro.glsl, prepended to this file): eased, along a
// small arc towards the camera, starting small and faint like a vortex grain. The start spots turn
// with the vortex during the intro.
// Scroll dissolve (P1.FACE.09): while uDissolve > 0 the same path runs backwards, the neck first:
// each point flies from the face to its spot in the disk, shrinking to a vortex grain, and fades
// out at the end of its flight. The disk keeps turning by uDissolveSpin over the dissolve.
// Light (P1.FACE.14): a soft key light, fixed in view space, brightens the side of the head that
// faces it and leaves the other side darker (wrapped diffuse between uShadow and uLightGain); a
// thin rim lights the silhouette on the rim light's side. Normals turn with the head, so the light
// moves across the face as the head follows the cursor. A flying point is not lit: the light blends
// in as it lands.
//
// Attributes: position (model units: head height 1.0, origin at the nose tip, face towards +z),
//             luminance (0..1, normalized from u8), normal (unit, model space; from face.bin v2).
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
//           uFadeLow, so a neck never runs into the copy; equal values turn the fade off),
//           uViewport (CSS px), uScatterCenter (CSS px, y down), uScatterAmount (0 = off;
//           negative = the spring's overshoot, a gentle pull inwards), uScatterRadius (CSS px),
//           uScatterPush (largest push at amount 1, CSS px), uScatterLift (model units towards
//           the camera at the centre, amount 1), uScatterSpread (± share of the push per point),
//           the intro uniforms of face-intro.glsl, uVortexMatrix (vortex disk local → world),
//           uDiskInner, uDiskOuter, uDiskThickness (start spots in the disk, world units),
//           uIntroSpin (radians the start spots turn over the intro), uIntroArc (model units
//           towards the camera mid-flight), uIntroFlightAlpha, uIntroFlightSize (look at take-off),
//           uIntroFadeIn (share of the intro over which the flying points fade in),
//           the dissolve uniforms of face-intro.glsl, uDissolveSpin (radians the landing spots
//           turn over the dissolve), uDissolveFadeOut (share of a point's flight, from its end,
//           over which it fades out),
//           uLightDir (unit, view space, towards the key light), uLightWrap (0 = hard terminator,
//           1 = light wraps all the way round), uShadow, uLightGain (brightness factor of the side
//           turned away and of the side facing the light), uRimDir (unit, view space, the rim
//           light's side), uRimStrength (alpha added at the silhouette), uRimPower (higher = thinner).
// Varyings: vAlpha (luminance × depth × light × shimmer), vLuma (levelled luminance, for colour),
//           vRim (0..1, how much of the dot is rim light; whitens its colour).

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
uniform vec2 uViewport;
uniform vec2 uScatterCenter;
uniform float uScatterAmount;
uniform float uScatterRadius;
uniform float uScatterPush;
uniform float uScatterLift;
uniform float uScatterSpread;
uniform mat4 uVortexMatrix;
uniform float uDiskInner;
uniform float uDiskOuter;
uniform float uDiskThickness;
uniform float uIntroSpin;
uniform float uIntroArc;
uniform float uIntroFlightAlpha;
uniform float uIntroFlightSize;
uniform float uIntroFadeIn;
uniform float uDissolveSpin;
uniform float uDissolveFadeOut;
uniform vec3 uLightDir;
uniform float uLightWrap;
uniform float uShadow;
uniform float uLightGain;
uniform vec3 uRimDir;
uniform float uRimStrength;
uniform float uRimPower;

attribute float luminance;

varying float vAlpha;
varying float vLuma;
varying float vRim;

const float TAU = 6.28318530718;
// Points are never drawn smaller than this; smaller ones dim instead (as in the vortex).
const float MIN_POINT_PX = 1.0;
// Spatial frequency of the shared part of the shimmer phase (model units): a few soft patches
// across the face, so the sparkle drifts instead of looking like per-pixel noise.
const float SHIMMER_FREQUENCY = 9.0;
// Share of the phase that comes from the spatial pattern; the rest is per point.
const float SHIMMER_SHARED = 0.35;
const float PI = 3.14159265359;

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
  float scale = length(modelViewMatrix[0].xyz);

  // Intro (P1.FACE.06) and scroll dissolve (P1.FACE.09): 1 = on the face, 0 = in the vortex disk.
  // Every point is on the face once uForm reaches 1 and uDissolve is 0.
  float landed = 1.0;
  float fadeOut = 1.0;
  if (uForm < 1.0 || uDissolve > 0.0) {
    float formed = uForm < 1.0 ? easeInOutCubic(introPointForm(position, h)) : 1.0;
    float gone = 0.0;
    if (uDissolve > 0.0) {
      float leaving = dissolvePointForm(position, h);
      gone = easeInOutCubic(leaving);
      fadeOut = 1.0 - smoothstep(1.0 - uDissolveFadeOut, 1.0, leaving);
    }
    landed = formed * (1.0 - gone);
    float h3 = hash13(position * 1000.0 + 41.7);
    float h4 = hash13(position * 1000.0 + 83.3);
    float h5 = hash13(position * 1000.0 + 127.1);
    float angle = TAU * h3 + uIntroSpin * uForm + uDissolveSpin * uDissolve;
    // Two hashes averaged: most start spots sit around the middle of the disk, where the vortex is
    // densest, and few at its core or rim, so the take-off reads as the vortex, not a flat plate.
    float radius = mix(uDiskInner, uDiskOuter, 0.5 * (h4 + h5));
    vec3 disk = vec3(cos(angle) * radius, (h2 - 0.5) * uDiskThickness, sin(angle) * radius);
    vec3 start = (uVortexMatrix * vec4(disk, 1.0)).xyz;
    vec3 target = (modelMatrix * vec4(position + jitter, 1.0)).xyz;
    mvPosition = viewMatrix * vec4(mix(start, target, landed), 1.0);
    mvPosition.z += uIntroArc * scale * sin(PI * landed);
  }
  // Depth behind the nose (below) is measured before the scatter lift, so a lifted point keeps its
  // own brightness and only moves.
  float restDepth = max(-mvPosition.z, 0.001);
  vec4 clip = projectionMatrix * mvPosition;

  // Hover scatter (P1.FACE.08), in screen space: distance from the field's centre in CSS px.
  vec2 pushNdc = vec2(0.0);
  if (uScatterAmount != 0.0 && uScatterRadius > 0.0 && clip.w > 0.0) {
    vec2 px = (clip.xy / clip.w * vec2(0.5, -0.5) + 0.5) * uViewport;
    vec2 away = px - uScatterCenter;
    float d = length(away);
    float rim = 1.0 - clamp(d / uScatterRadius, 0.0, 1.0);
    if (rim > 0.0) {
      // Outwards: largest at the centre, zero at the radius (scatterPush in scatter.ts). Inwards
      // (overshoot): a share of the distance, so nothing is pulled through the centre.
      float push = uScatterAmount > 0.0
        ? uScatterAmount * uScatterPush * rim * rim
        : uScatterAmount * d * rim;
      // Each point flies a little further or shorter (±uScatterSpread), so the hole's edge is dust,
      // not a stamped circle.
      push *= 1.0 + uScatterSpread * (2.0 * h2 - 1.0);
      // A point right under the cursor has no direction of its own; give it a random one.
      vec2 dir = d > 0.5 ? away / d : vec2(cos(TAU * h), sin(TAU * h));
      pushNdc = dir * push / max(uViewport, vec2(1.0)) * vec2(2.0, -2.0);
      mvPosition.z += uScatterLift * scale * max(uScatterAmount, 0.0) * rim * rim;
      clip = projectionMatrix * mvPosition;
    }
  }
  clip.xy += pushNdc * clip.w;
  gl_Position = clip;

  // Depth behind the nose in model units: view depth minus the origin's view depth, divided by the
  // object's scale, so the fade does not change when the head is scaled per breakpoint.
  float depth = max(-mvPosition.z, 0.001);
  float originDepth = -(modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z;
  float behind = clamp((restDepth - originDepth) / (scale * uDepthRange), 0.0, 1.0);
  // A flying point is nowhere near its place on the head, so its depth fade follows how close it is.
  float depthT = smoothstep(0.0, 1.0, behind) * landed;

  float luma = clamp((luminance - uLumaLow) / max(uLumaHigh - uLumaLow, 0.001), 0.0, 1.0);

  // Light (P1.FACE.14), in view space. The view direction is from the point at rest, so the
  // silhouette stays where it is while points scatter or fly.
  vec3 n = normalize(normalMatrix * normal);
  vec3 toEye = normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz);
  float wrapped = clamp((dot(n, uLightDir) + uLightWrap) / (1.0 + uLightWrap), 0.0, 1.0);
  float light = mix(1.0, mix(uShadow, uLightGain, smoothstep(0.0, 1.0, wrapped)), landed);
  float edge = pow(1.0 - clamp(dot(n, toEye), 0.0, 1.0), uRimPower);
  float rimSide = smoothstep(-0.2, 0.6, dot(n, uRimDir));
  float rim = uRimStrength * edge * rimSide * landed;

  float sizeFactor = mix(uLumaSizeMin, 1.0, luma) * mix(1.0, uDepthSizeMin, depthT) *
    (1.0 + uShimmerSize * wave) * mix(uIntroFlightSize, 1.0, landed);
  float size = min(uPointSize * uDensityScale * sizeFactor / depth, uMaxPointSize) * uPixelRatio;
  // Sub-pixel points are drawn at one pixel with alpha scaled by the area they should cover.
  float energy = clamp(size * size, 0.0, 1.0);

  // Placement fade (P1.FACE.10): on the model's own y, so it follows the head when it is scaled.
  float fade = uFadeHigh > uFadeLow ? smoothstep(uFadeLow, uFadeHigh, position.y) : 1.0;

  gl_PointSize = max(size, MIN_POINT_PX);
  // The rim is added after the depth fade: the silhouette is exactly where that fade is darkest.
  float body = mix(uLumaAlphaMin, 1.0, luma) * mix(1.0, uDepthAlphaMin, depthT) * light + rim;
  vAlpha = body * (1.0 + uShimmerAlpha * wave) * energy * fade * (1.0 - uDim) *
    mix(uIntroFlightAlpha, 1.0, landed) * smoothstep(0.0, uIntroFadeIn, uForm) * fadeOut;
  vLuma = luma;
  vRim = clamp(rim / max(body, 0.001), 0.0, 1.0);
}
