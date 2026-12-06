// Text shield, fragment stage (P1.FX.12). Writes a grey ceiling that the MIN blend equation applies
// to what the vortex already drew: every channel ends at or below the ceiling inside the padded box,
// and eases back to 1 (no change) over the feather. Alpha is 1, so MIN leaves the alpha untouched.
// Overlapping shields combine on their own, because MIN keeps the darker ceiling.
//
// Uniforms: uFeather (CSS px). Varyings: vPx, vRect, vCeiling (see the vertex stage).

uniform float uFeather;

varying vec2 vPx;
varying vec4 vRect;
varying float vCeiling;

void main() {
  vec2 outside = max(max(vRect.xy - vPx, vPx - vRect.zw), 0.0);
  float fade = smoothstep(0.0, uFeather, length(outside));
  gl_FragColor = vec4(vec3(mix(vCeiling, 1.0, fade)), 1.0);
}
