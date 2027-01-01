// Selected Work (P6.REF.23). A narrow, reversible wipe between two complete sRGB screenshots.
// Uniforms: uPictureA (current), uPictureB (target), uPictureChange (0..1),
//           uPictureOpacity (1, lower only while the page around it fades). Varyings: vUv.
// At rest only the outside pixel fades. The orbit may still be in the tunnel or changing pages.
uniform sampler2D uPictureA;
uniform sampler2D uPictureB;
uniform float uPictureChange;
uniform float uPictureOpacity;

varying vec2 vUv;

void main() {
  float front = 1.16 * uPictureChange - 0.08;
  float next = smoothstep(vUv.x - 0.08, vUv.x + 0.08, front);
  vec3 color = mix(texture2D(uPictureA, vUv).rgb, texture2D(uPictureB, vUv).rgb, next);

  // The canvas has no MSAA, so the turned edges are smoothed here, over one device px.
  vec2 inside = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-5));
  float alpha = clamp(min(inside.x, inside.y), 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha * uPictureOpacity);
}
