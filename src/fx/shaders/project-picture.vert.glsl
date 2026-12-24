// Project picture, vertex stage (P1.FX.25). A plane in page px, projected by the FX camera exactly
// like the Home Orbit's particles (applyOrbit in home-orbit.glsl), so both share one depth buffer
// and the ring passes behind the picture and in front of its lower edge.
//
// Attributes: position (unit plane), uv.
// Uniforms: uPicturePanel (plane px → page px), uPictureSize (plane size, px), uOrbitSize
//           (viewport, CSS px). Varyings: vUv.

uniform mat4 uPicturePanel;
uniform vec2 uPictureSize;
uniform vec2 uOrbitSize;

varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 place = uPicturePanel * vec4(position.xy * uPictureSize, 0.0, 1.0);
  float cameraPx = 0.5 * uOrbitSize.y * projectionMatrix[1][1];
  gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz * cameraPosition.z / cameraPx, 1.0);
}
