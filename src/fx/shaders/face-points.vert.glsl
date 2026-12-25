// Face points, vertex stage (P1.FACE.05, look since P1.FACE.16). Draws the head from face.bin as a
// portrait of round dots: one strong key light from the left, the other side left in the dark, and
// a rim of accent blue along the silhouette on the right, so the nose and the eye sockets read even
// when the head faces the viewer. The brighter the scan's texture at a point, the brighter and
// larger its dot: skin is light, hair, brows and beard are darker (the sampler puts more, but
// dimmer, points there). A slow per-point shimmer, partly shared by neighbours, moves alpha, size
// and position a little, so the head looks alive at rest.
// Light (P1.FACE.14): fixed in view space, while the normals turn with the head, so the light moves
// across the face as the head follows the cursor.
// Hover scatter (P1.FACE.08): points within a screen-space radius of the scatter field are pushed
// away from its centre and lifted a little towards the camera; the field's spring (scatter.ts)
// brings them back. The push falls off to zero at the radius and never reorders points.
// Stream (P1.FACE.16): loose points (face-stream.glsl, prepended to this file) leave the back of
// the head and drift to the right as blue dust, over and over; the vortex's own particles drift
// with them (heroStream in home-orbit.glsl). As uGone rises (the intro backwards, or the scroll) the
// edge moves over the face, the dust turns towards the viewer and fades, and the flight to the
// projects takes over.
//
// Attributes: position (model units: head height 1.0, origin at the nose tip in x and y, face
//             towards +z), luminance (0..1, normalized from u8), normal (unit, model space).
// Uniforms: uTime (s), uDotSize, uDotSizeLuma (dot diameter of the darkest points and what the
//           brightest get on top, model units), uMinDotSize, uMaxDotSize (px, before DPR),
//           uPixelRatio, uDensityScale (size factor for tiers with fewer points),
//           uLumaLow, uLumaHigh (luminance levels: below low = darkest, above high = brightest),
//           uLumaMin (brightness of the darkest points), uShimmerSpeed (Hz, per-point speed varies
//           around it), uShimmerAlpha, uShimmerSize (relative amplitude), uShimmerJitter (position
//           jitter, model units), uDim (0..1, darkens the whole head; per breakpoint, P1.FACE.10),
//           uFadeLow, uFadeHigh (model y: the head fades out below uFadeHigh and is gone at
//           uFadeLow; equal values turn the fade off),
//           uViewport (CSS px), uScatterCenter (CSS px, y down), uScatterAmount (0 = off;
//           negative = the spring's overshoot, a gentle pull inwards), uScatterRadius (CSS px),
//           uScatterPush (largest push at amount 1, CSS px), uScatterLift (model units towards
//           the camera at the centre, amount 1), uScatterSpread (± share of the push per point),
//           the uniforms of face-stream.glsl, uGone (0 = portrait at rest, 1 = all dust),
//           uStreamReach, uStreamSway (model units), uStreamSpeed (trips per second),
//           uLightDir (unit, view space, towards the key light), uLightGain, uLightPower (its
//           brightness, and how hard it falls off), uAmbient (brightness without the key),
//           uRimDir (unit, view space, the rim light's side), uRimStrength, uRimPower (higher =
//           thinner), uColorWhite, uColorAccent (sRGB, 0..1).
// Varyings: vColor (sRGB light of the dot; may pass 1, which whitens the core of the rim).

uniform float uTime;
uniform float uDotSize;
uniform float uDotSizeLuma;
uniform float uMinDotSize;
uniform float uMaxDotSize;
uniform float uPixelRatio;
uniform float uDensityScale;
uniform float uLumaLow;
uniform float uLumaHigh;
uniform float uLumaMin;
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
uniform float uGone;
uniform float uStreamReach;
uniform float uStreamSway;
uniform float uStreamSpeed;
uniform vec3 uLightDir;
uniform float uLightGain;
uniform float uLightPower;
uniform float uAmbient;
uniform vec3 uRimDir;
uniform float uRimStrength;
uniform float uRimPower;
uniform vec3 uColorWhite;
uniform vec3 uColorAccent;

attribute float luminance;

varying vec3 vColor;

const float TAU = 6.28318530718;
// Spatial frequency of the shared part of the shimmer phase (model units): a few soft patches
// across the face, so the sparkle drifts instead of looking like per-pixel noise.
const float SHIMMER_FREQUENCY = 9.0;
// Share of the phase that comes from the spatial pattern; the rest is per point.
const float SHIMMER_SHARED = 0.35;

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

  // Stream (P1.FACE.16), in view space, so the dust drifts to the right however the head turns.
  float loose = loosePoint(position, h);
  float dust = min(1.4 * loose, 1.0);
  float drift = 0.0;
  float trip = 1.0;
  if (loose > 0.0) {
    float way = fract(h2 + uTime * uStreamSpeed * (0.5 + h));
    drift = loose * loose * (0.25 + 1.6 * way) * (1.0 + 0.8 * uGone);
    // A trip ends far out and starts again near the head, unseen at both ends.
    trip = mix(1.0, smoothstep(0.0, 0.1, way) * (1.0 - smoothstep(0.55, 1.0, way)), dust);
    vec3 away = vec3(
      uStreamReach * drift,
      uStreamSway * drift * (sin(position.y * 7.0 + h * 2.0 + drift * 1.5) + 0.9 * (h - 0.5)),
      // Away from the viewer at rest; once the head goes, past the viewer, as the flight does.
      mix(-0.26, 1.1, uGone) * drift
    );
    mvPosition.xyz += away * scale;
  }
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

  float luma = clamp((luminance - uLumaLow) / max(uLumaHigh - uLumaLow, 0.001), 0.0, 1.0);

  // Light (P1.FACE.14), in view space. The view direction is from the point at rest, so the
  // silhouette stays where it is while points scatter or drift.
  vec3 n = normalize(normalMatrix * normal);
  vec3 toEye = normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz);
  float key = pow(max(dot(n, uLightDir), 0.0), uLightPower);
  float lit = mix(uLumaMin, 1.0, pow(luma, 1.25)) * (uAmbient + uLightGain * key);
  float edge = pow(1.0 - clamp(dot(n, toEye), 0.0, 1.0), uRimPower);
  float rimLight = uRimStrength * edge * smoothstep(0.0, 0.8, dot(n, uRimDir));

  // Placement fade (P1.FACE.10): on the model's own y, so it follows the head when it is scaled.
  float fade = uFadeHigh > uFadeLow ? smoothstep(uFadeLow, uFadeHigh, position.y) : 1.0;

  // Size in model units, so the grain of the portrait is the same on every breakpoint.
  float depth = max(-mvPosition.z, 0.001);
  float pxPerUnit = projectionMatrix[1][1] * 0.5 * uViewport.y * scale / depth;
  float size = (uDotSize + uDotSizeLuma * luma) * (1.0 + 0.15 * h2) * uDensityScale * pxPerUnit *
    (1.0 + uShimmerSize * wave);
  float drawn = clamp(size, uMinDotSize, uMaxDotSize);
  // A dot drawn larger than it should be spreads the same light over its area.
  float energy = min(size * size / (drawn * drawn), 1.0);
  gl_PointSize = max(drawn * uPixelRatio, 1.0);

  vec3 portrait = uColorWhite * lit + uColorAccent * rimLight;
  vec3 stream = mix(uColorAccent, uColorWhite, 0.18) * 0.6 * (1.0 - 0.35 * min(drift, 1.5)) * trip *
    (1.0 - smoothstep(0.55, 1.0, uGone));
  vColor = mix(portrait, stream, dust) * (1.0 + uShimmerAlpha * wave) * energy * fade * (1.0 - uDim);
}
