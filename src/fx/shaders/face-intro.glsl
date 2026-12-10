// Face intro and scroll dissolve, shared by the face points and the occluder vertex stages
// (P1.FACE.06, P1.FACE.09). Prepended to both, so a point's flight window is the same in the
// visible pass and in the depth shell: a splat of the shell only exists while its point is home.
//
// Each point gets its own window inside the intro: the start time follows its height (top of the
// head first), with a little per-point jitter, and every point lands by uForm = 1. Mirrors
// introPointForm() in src/fx/face/intro.ts.
// The dissolve runs the other way (the neck leaves first) over the same height range and mirrors
// dissolvePointForm() in src/fx/face/dissolve.ts.
//
// Uniforms: uForm (intro progress 0..1; 1 = formed, the shaders skip the intro work),
//           uIntroStagger (share of the intro over which start times spread),
//           uIntroJitter (share of a start time that is random),
//           uIntroTop (model y of the top of the head), uIntroBottom (model y where the visible part
//           of the head ends; below it points start last),
//           uDissolve (scroll dissolve progress 0..1; 0 = whole, the shaders skip the work),
//           uDissolveStagger, uDissolveJitter (as the intro's, for the dissolve).

uniform float uForm;
uniform float uIntroStagger;
uniform float uIntroJitter;
uniform float uIntroTop;
uniform float uIntroBottom;
uniform float uDissolve;
uniform float uDissolveStagger;
uniform float uDissolveJitter;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

// 0 at the top of the head, 1 at the bottom of its visible part.
float headHeightShare(vec3 p) {
  float span = max(uIntroTop - uIntroBottom, 0.001);
  return clamp((uIntroTop - p.y) / span, 0.0, 1.0);
}

// The point's own progress (0..1, not eased); `random` is its hash (0..1).
float introPointForm(vec3 p, float random) {
  float delay = (headHeightShare(p) * (1.0 - uIntroJitter) + random * uIntroJitter) * uIntroStagger;
  return clamp((uForm - delay) / (1.0 - uIntroStagger), 0.0, 1.0);
}

// The point's own dissolve progress (0..1, not eased): the bottom leaves first.
float dissolvePointForm(vec3 p, float random) {
  float delay = ((1.0 - headHeightShare(p)) * (1.0 - uDissolveJitter) + random * uDissolveJitter) *
    uDissolveStagger;
  return clamp((uDissolve - delay) / (1.0 - uDissolveStagger), 0.0, 1.0);
}

float easeInOutCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}
