// Face occluder, vertex stage (P1.FACE.07). A depth-only pre-pass that hides the far side of the
// head: every face point is drawn again as a larger round splat that writes depth but no colour,
// pushed a little away from the camera. Together the splats form a closed "shell" of the side that
// faces the camera; the visible face points then pass the depth test only where nothing nearer
// covers them, so the other ear, the inside of the neck and the back of the head no longer show
// through when the head turns. The push keeps the front points from hiding behind their own shell.
//
// Attributes: position (model units, as face-points.vert.glsl).
// Uniforms: uSplatSize (splat diameter, model units), uDepthBias (push away from the camera, model
//           units), uViewportHeight (drawing buffer height, device px).

uniform float uSplatSize;
uniform float uDepthBias;
uniform float uViewportHeight;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  // Model units → view units, so the shell keeps its shape when the head is scaled per breakpoint.
  float scale = length(modelViewMatrix[0].xyz);
  mvPosition.z -= uDepthBias * scale;
  gl_Position = projectionMatrix * mvPosition;
  float depth = max(-mvPosition.z, 0.001);
  // Device px per view unit at this depth: projectionMatrix[1][1] is 1 / tan(fov / 2).
  float pxPerUnit = projectionMatrix[1][1] * 0.5 * uViewportHeight / depth;
  gl_PointSize = max(uSplatSize * scale * pxPerUnit, 1.0);
}
