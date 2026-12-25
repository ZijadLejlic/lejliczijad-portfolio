// The stream behind the hero head, shared by the face points and the occluder vertex stages
// (P1.FACE.16). Prepended to both, so a splat of the depth shell only exists while its point is on
// the head: a splat left behind would be an invisible wall in front of the dust.
//
// The head comes apart from the back: points behind an edge at depth uStreamEdge are loose. At rest
// the edge is behind the ears; the intro (P1.FACE.06) and the scroll dissolve (P1.FACE.09) move it
// over the nose and back. Mirrors loosePoint() in src/fx/face/stream.ts.
//
// Uniforms: uStreamEdge (model z of the edge), uStreamSoft (depth over which a point comes loose),
//           uStreamWave, uStreamJitter (raggedness of the edge), uStreamLeft (a point this loose has
//           left the head).

uniform float uStreamEdge;
uniform float uStreamSoft;
uniform float uStreamWave;
uniform float uStreamJitter;
uniform float uStreamLeft;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

// 0 = on the head, 1 = in the stream; `random` is the point's hash (0..1).
float loosePoint(vec3 p, float random) {
  float depth = p.z + uStreamWave * sin(p.y * 9.0) + uStreamJitter * (random - 0.5);
  return smoothstep(0.0, uStreamSoft, uStreamEdge - depth);
}
