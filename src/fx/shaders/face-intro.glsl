// Face intro, shared by the face points and the occluder vertex stages (P1.FACE.06). Prepended to
// both, so a point's flight window is the same in the visible pass and in the depth shell: a splat
// of the shell only appears once its point has landed.
//
// Each point gets its own window inside the intro: the start time follows its height (top of the
// head first), with a little per-point jitter, and every point lands by uForm = 1. Mirrors
// introPointForm() in src/fx/face/intro.ts.
//
// Uniforms: uForm (intro progress 0..1; 1 = formed, the shaders skip the intro work),
//           uIntroStagger (share of the intro over which start times spread),
//           uIntroJitter (share of a start time that is random),
//           uIntroTop (model y of the top of the head), uIntroBottom (model y where the visible part
//           of the head ends; below it points start last).

uniform float uForm;
uniform float uIntroStagger;
uniform float uIntroJitter;
uniform float uIntroTop;
uniform float uIntroBottom;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

// The point's own progress (0..1, not eased); `random` is its hash (0..1).
float introPointForm(vec3 p, float random) {
  float span = max(uIntroTop - uIntroBottom, 0.001);
  float top = clamp((uIntroTop - p.y) / span, 0.0, 1.0);
  float delay = (top * (1.0 - uIntroJitter) + random * uIntroJitter) * uIntroStagger;
  return clamp((uForm - delay) / (1.0 - uIntroStagger), 0.0, 1.0);
}

float easeInOutCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}
