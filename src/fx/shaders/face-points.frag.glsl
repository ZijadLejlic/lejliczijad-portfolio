// Face points, fragment stage (P1.FACE.05, look since P1.FACE.16). A round dot, nearly flat with a
// soft rim, so the lit side of the portrait stays crisp; additive blending builds the skin where
// dots overlap. Colours arrive as sRGB values and are written as is, because this ShaderMaterial
// skips three's colour-space conversion.
//
// Uniforms: uOpacity (peak alpha of one dot).
// Varyings: vColor (see the vertex stage).

uniform float uOpacity;

varying vec3 vColor;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0; // 0 at the centre, 1 at the edge
  if (d > 1.0) discard;
  float shape = (1.0 - 0.6 * d) * (1.0 - smoothstep(0.7, 1.0, d));
  vec3 light = min(vColor * shape * uOpacity, 1.0);
  // Alpha is the light itself, so a dark dot leaves the page behind the canvas as it is.
  float alpha = max(max(light.r, light.g), max(light.b, 0.0001));
  gl_FragColor = vec4(light / alpha, alpha);
}
