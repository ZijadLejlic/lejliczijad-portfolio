// Face occluder, vertex stage (P1.FACE.07). A depth-only pre-pass that hides the far side of the
// head: every face point is drawn again as a larger round splat that writes depth but no colour,
// pushed a little away from the camera. Together the splats form a closed "shell" of the side that
// faces the camera; the visible face points then pass the depth test only where nothing nearer
// covers them, so the other ear, the inside of the neck and the back of the head no longer show
// through when the head turns. The fragment stage pushes each splat further back towards its rim
// (a cone), so on a surface seen nearly edge-on (the side of the head) neighbouring front points
// are not hidden by each other's splats.
// Intro (P1.FACE.06): face-intro.glsl is prepended, and a splat is drawn only once its point has
// landed, so the shell grows with the head instead of hiding points that are still in flight.
// Scroll dissolve (P1.FACE.09): a splat goes as soon as its point starts to leave, so the shell
// shrinks with the head and never hides points on their way into the vortex.
//
// Attributes: position (model units, as face-points.vert.glsl).
// Uniforms: the intro and dissolve uniforms of face-intro.glsl, uSplatSize (splat diameter, model
//           units), uDepthBias (push away from the camera at the splat's centre, model units),
//           uViewportHeight (drawing buffer height, device px).
// Varyings: vViewZ (view-space z of the pushed centre), vRadius (splat radius, view units),
//           vDepthA, vDepthB (projectionMatrix[2][2] and [3][2], for the fragment depth).

uniform float uSplatSize;
uniform float uDepthBias;
uniform float uViewportHeight;

varying float vViewZ;
varying float vRadius;
varying float vDepthA;
varying float vDepthB;

// Outside the clip volume on every axis, so the point is dropped before rasterising.
const vec4 CULLED = vec4(2.0, 2.0, 2.0, 1.0);

void main() {
  float h = hash13(position * 1000.0);
  bool flying = (uForm < 1.0 && introPointForm(position, h) < 1.0) ||
    (uDissolve > 0.0 && dissolvePointForm(position, h) > 0.0);
  if (flying) {
    gl_Position = CULLED;
    gl_PointSize = 0.0;
    vViewZ = 0.0;
    vRadius = 0.0;
    vDepthA = 0.0;
    vDepthB = 0.0;
    return;
  }
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  // Model units → view units, so the shell keeps its shape when the head is scaled per breakpoint.
  float scale = length(modelViewMatrix[0].xyz);
  mvPosition.z -= uDepthBias * scale;
  gl_Position = projectionMatrix * mvPosition;
  float depth = max(-mvPosition.z, 0.001);
  // Device px per view unit at this depth: projectionMatrix[1][1] is 1 / tan(fov / 2).
  float pxPerUnit = projectionMatrix[1][1] * 0.5 * uViewportHeight / depth;
  gl_PointSize = max(uSplatSize * scale * pxPerUnit, 1.0);

  vViewZ = mvPosition.z;
  vRadius = 0.5 * uSplatSize * scale;
  vDepthA = projectionMatrix[2][2];
  vDepthB = projectionMatrix[3][2];
}
