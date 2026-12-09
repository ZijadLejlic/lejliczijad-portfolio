// Face occluder, fragment stage (P1.FACE.07): a round splat that only writes depth (the material
// has colorWrite off), so the shell of the head is invisible and only hides what lies behind it.
// The depth falls away from the centre like a cone: at the rim the splat is uSlope × its radius
// further from the camera, so a neighbouring point on a surface tilted up to atan(uSlope) away from
// the viewer still lies in front of it. The far side of the head is much further back than that.
//
// Uniforms: uSlope (extra push per unit of distance from the centre, view units).
// Varyings: vViewZ, vRadius, vDepthA, vDepthB (see the vertex stage).

uniform float uSlope;

varying float vViewZ;
varying float vRadius;
varying float vDepthA;
varying float vDepthB;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  float z = vViewZ - uSlope * sqrt(r2) * 2.0 * vRadius;
  // View z → window depth for a perspective projection (default depth range 0..1).
  float ndc = (vDepthA * z + vDepthB) / -z;
  gl_FragDepth = ndc * 0.5 + 0.5;
  gl_FragColor = vec4(0.0);
}
