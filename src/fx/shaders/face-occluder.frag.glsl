// Face occluder, fragment stage (P1.FACE.07): a round splat that only writes depth (the material
// has colorWrite off), so the shell of the head is invisible and only hides what lies behind it.
//
// Uniforms: none.

void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (dot(c, c) > 0.25) discard;
  gl_FragColor = vec4(0.0);
}
