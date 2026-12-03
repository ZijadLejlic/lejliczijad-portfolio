// Text shield, vertex stage (P1.FX.12). One instanced quad per shielded text block, placed in CSS
// px over the canvas: the element box grown by the pad (full ceiling) and the feather (fade back).
//
// Attributes: position (unit quad corner, 0..1), aRect (element box: left, top, right, bottom in
//             CSS px of the viewport), aCeiling (framebuffer ceiling for the block's tone, 0..1).
// Uniforms: uViewport (canvas size in CSS px), uPad, uFeather (CSS px).
// Varyings: vPx (this corner in CSS px), vRect (box with pad), vCeiling.

uniform vec2 uViewport;
uniform float uPad;
uniform float uFeather;

attribute vec4 aRect;
attribute float aCeiling;

varying vec2 vPx;
varying vec4 vRect;
varying float vCeiling;

void main() {
  vec4 inner = aRect + vec4(-uPad, -uPad, uPad, uPad);
  vec4 outer = inner + vec4(-uFeather, -uFeather, uFeather, uFeather);
  vec2 px = mix(outer.xy, outer.zw, position.xy);
  vPx = px;
  vRect = inner;
  vCeiling = aCeiling;
  // CSS px (y down) → clip space (y up). The canvas covers the viewport from its top-left corner.
  gl_Position = vec4(px.x / uViewport.x * 2.0 - 1.0, 1.0 - px.y / uViewport.y * 2.0, 0.0, 1.0);
}
