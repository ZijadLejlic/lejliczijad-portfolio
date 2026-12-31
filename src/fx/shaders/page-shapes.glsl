// Shapes of the pages other than Home (P5.UP.15). They use the same pass as the Home Orbit: this
// file is joined to home-orbit.glsl, which declares Grain, the frames and the helpers and, in the
// program with PAGE_SHAPE defined, calls pageShape() and scatterGrain(). A shape is a function of the
// particle's random numbers and time, in CSS px around the middle of the viewport, drawn in the box
// of the page's anchor (uFrames[0]).
//
// Uniforms (declared in home-orbit.glsl): uScatter (0 = the finished shape, 1 = all of it is gone;
//           src/fx/shapes/page-shape.ts), uCalm (1 on the low tier: the shape stays still and fades).

// Units of the windows against the box: as seen, the group is about 2.5 wide and 1.9 high, and its
// middle is not where the windows turn. The still has the same proportions (capture-shape.ts).
const vec2 WINDOWS_FIT = vec2(2.7, 2.04);
const vec3 WINDOWS_SHIFT = vec3(-0.13, 0.04, 0.0);
const float TITLE_BAR = 0.13;

// One part of a window: a rectangle around `mid`, drawn as a rounded outline (round > 0) or filled
// (round = 0; with no height it is a line). Every part is only data, so the outline is worked out
// once and the shader stays quick to compile.
struct Mark {
  vec2 mid;
  vec2 size; // half of it
  float round;
  float light;
  float blue;
};

// Middle and half size of the three windows, front to back in z: the app, a website, a phone.
vec3 paneMiddle(int pane) {
  return pane == 0 ? vec3(-0.16, -0.08, 0.0)
    : pane == 1 ? vec3(0.4, 0.38, -0.5) : vec3(0.95, -0.38, 0.42);
}

vec2 paneHalf(int pane) {
  return pane == 0 ? vec2(0.98, 0.64) : pane == 1 ? vec2(0.82, 0.5) : vec2(0.24, 0.48);
}

// A point `f` (0..1) of the way around a rectangle, evenly along its length, with round corners.
vec2 frameLine(float f, vec2 h, float radius) {
  float d = f * 4.0 * (h.x + h.y);
  float back = step(2.0 * (h.x + h.y), d);
  d -= back * 2.0 * (h.x + h.y);
  vec2 p = d < 2.0 * h.x ? vec2(d - h.x, h.y) : vec2(h.x, h.y - (d - 2.0 * h.x));
  p *= 1.0 - 2.0 * back;
  vec2 inner = clamp(p, radius - h, h - radius);
  return inner + normalize(p - inner + 1e-5) * radius;
}

// The frame, the title bar and its three dots, which make a rectangle read as a window.
Mark windowFrame(float pick, float u, vec2 h) {
  Mark m = Mark(vec2(0.0), h, 0.06, 1.0, 0.15);
  if (pick > 0.8) {
    float item = floor(u * 3.0);
    m = Mark(vec2(0.085 + 0.075 * item - h.x, h.y - 0.5 * TITLE_BAR), vec2(0.02), 0.02, 1.3,
      step(item, 0.5));
  } else if (pick > 0.6) m = Mark(vec2(0.0, h.y - TITLE_BAR), vec2(h.x, 0.0), 0.0, 0.6, 0.15);
  return m;
}

// The app: a menu on the left, three cards and a growing chart.
Mark dashboardMark(float pick, float u, float v) {
  Mark m = Mark(vec2(0.175, -0.52), vec2(0.735, 0.0), 0.0, 0.6, 0.15);
  if (pick < 0.03) m = Mark(vec2(-0.63, -0.065), vec2(0.0, 0.575), 0.0, 0.6, 0.15);
  else if (pick < 0.14) {
    float row = floor(u * 5.0);
    float open = step(row, 0.5);
    float wide = mix(0.065 + 0.04 * fract(row * 0.618), 0.105, open);
    m = Mark(vec2(-0.9 + wide, 0.38 - 0.15 * row), vec2(wide, mix(0.011, 0.035, open)), 0.0,
      mix(0.6, 1.1, open), open);
  } else if (pick < 0.36) {
    vec2 card = vec2(-0.34 + 0.51 * floor(u * 3.0), 0.32);
    float item = fract(u * 3.0);
    m = Mark(card, vec2(0.22, 0.12), 0.03, 0.75, 0.2);
    if (item > 0.85) m = Mark(card + vec2(-0.025, -0.055), vec2(0.135, 0.008), 0.0, 0.5, 0.3);
    else if (item > 0.6) m = Mark(card + vec2(-0.075, 0.03), vec2(0.085, 0.025), 0.0, 1.2, 0.1);
  } else if (pick < 0.95) {
    float bar = floor(u * 8.0);
    float high = 0.085 + 0.024 * bar + 0.025 * sin(bar * 2.3) +
      0.006 * sin(1.1 * uOrbitTime + bar) * (1.0 - uCalm);
    float top = step(0.72, v);
    m = Mark(vec2(-0.47 + 0.188 * bar, -0.52 + high * (1.0 + top)), vec2(0.055, high * (1.0 - top)),
      0.0, mix(0.75, 1.6, top), step(3.5, bar));
  }
  return m;
}

// The website behind it: only its top and its right side are seen.
Mark websiteMark(float pick, float u, vec2 h) {
  Mark m = Mark(vec2(0.05, h.y - 0.5 * TITLE_BAR), vec2(0.34, 0.032), 0.03, 0.6, 0.2);
  if (pick > 0.55) {
    float row = floor(u * 7.0);
    m = Mark(vec2(0.56 + 0.06 * fract(row * 0.618), 0.28 - 0.1 * row), vec2(0.08, 0.004), 0.0, 0.6,
      0.3);
  } else if (pick > 0.25) {
    m = Mark(vec2(-0.31, 0.29), vec2(0.41, 0.022), 0.0, 1.0, 0.1);
    if (u > 0.5) m = Mark(vec2(-0.41, 0.19), vec2(0.31, 0.022), 0.0, 1.0, 0.1);
  }
  return m;
}

// The phone in front: a header, a list and a button.
Mark phoneMark(float pick, float u, vec2 h) {
  Mark m = Mark(vec2(0.0), h, 0.075, 1.2, 0.1);
  if (pick > 0.92) m = Mark(vec2(0.0, 0.425), vec2(0.05, 0.007), 0.0, 0.9, 0.1);
  else if (pick > 0.8) m = Mark(vec2(0.0, -0.385), vec2(0.17, 0.042), 0.04, 1.1, 1.0);
  else if (pick > 0.6) m = Mark(vec2(0.0, 0.27), vec2(0.18, 0.085), 0.0, 0.65, 1.0);
  else if (pick > 0.4) {
    float row = floor(u * 4.0);
    float wide = 0.09 + 0.035 * fract(row * 0.618);
    m = Mark(vec2(-0.08 + wide, 0.1 - 0.115 * row), vec2(wide, 0.008), 0.0, 0.7, 0.1);
    if (fract(u * 4.0) < 0.45) m = Mark(vec2(-0.145, m.mid.y), vec2(0.03), 0.0, 0.9, 0.5);
  }
  return m;
}

// 1 where window `pane` stands between the point and the viewer (all windows are parallel).
float behindPane(vec3 p, vec3 eye, int pane) {
  vec3 middle = paneMiddle(pane);
  vec3 hit = p + (eye - p) * (middle.z - p.z) / (eye.z - p.z);
  vec2 inside = step(abs(hit.xy - middle.xy), paneHalf(pane));
  return inside.x * inside.y;
}

// Work: three application windows that hang in space, one in front of the other.
Grain windowsShape(vec4 a, vec4 b) {
  vec4 box = uFrames[0];
  float unit = min(box.z / WINDOWS_FIT.x, box.w / WINDOWS_FIT.y);
  float move = 1.0 - uCalm;
  vec3 center = onPage(box.xy) + WINDOWS_SHIFT * unit;
  float yaw = -0.42 + 0.07 * sin(0.5 * uOrbitTime) * move;
  float pitch = 0.17 + 0.025 * sin(0.37 * uOrbitTime + 1.0) * move;
  mat3 turn = mat3(1.0, 0.0, 0.0, 0.0, cos(pitch), sin(pitch), 0.0, -sin(pitch), cos(pitch)) *
    mat3(cos(yaw), 0.0, -sin(yaw), 0.0, 1.0, 0.0, sin(yaw), 0.0, cos(yaw));

  int pane = b.y < 0.56 ? 0 : b.y < 0.74 ? 1 : 2;
  vec2 h = paneHalf(pane);
  // Shares of the particles: a tenth is glass, the rest draws lines.
  float part = b.z / 0.91;
  float outline = pane == 0 ? 0.3 : 0.6;
  Mark m = Mark(vec2(0.0), h, 0.0, 0.22, 0.6);
  if (part < 1.0) {
    float inner = (part - outline) / (1.0 - outline);
    if (pane == 2) m = phoneMark(part, a.y, h);
    else if (part < outline) m = windowFrame(part / outline, a.y, h);
    else if (pane == 0) m = dashboardMark(inner, a.y, b.w);
    else m = websiteMark(inner, a.y, h);
  }
  vec2 spread = 2.0 * vec2(a.x, fract(b.w * 37.0)) - 1.0;
  vec2 at = m.round > 0.0 ? frameLine(a.x, m.size, m.round) : spread * m.size;
  vec3 p = paneMiddle(pane) + vec3(m.mid + at, 0.0);

  // From the viewer's place, so a window hides exactly what is behind it.
  vec3 eye = (vec3(0.0, 0.0, 0.5 * uOrbitSize.y * projectionMatrix[1][1]) - center) * turn / unit;
  float hidden = 0.0;
  if (pane < 2) hidden = behindPane(p, eye, 2);
  if (pane == 1) hidden = max(hidden, behindPane(p, eye, 0));

  // Fine lines with a few loose points around them.
  float dust = step(0.95, b.x);
  p += (a.wzy - 0.5) * mix(1.6 / unit, 0.22, dust);
  Grain g;
  g.pos = center + turn * p * unit;
  g.white = 1.0;
  g.blue = mix(m.blue, 0.8, dust);
  g.alpha = m.light * (pane == 1 ? 0.6 : 1.0) * mix(0.3, 0.2, dust) * (1.0 - hidden);
  g.size = 1.35;
  g.tint = vec4(0.0);
  return g;
}

// Keep the same indices as PAGE_SHAPES in src/fx/shapes/anchor.ts.
Grain pageShape(int shape, vec4 a, vec4 b) {
  Grain g;
  if (shape == 0) g = heroStream(a, b);
  else g = windowsShape(a, b);
  return g;
}

// The first scroll takes the shape apart: every particle leaves in its own time, outwards and a
// little around the middle, and fades on the way. The page opens with the same path backwards.
void scatterGrain(inout Grain g, vec4 a, vec4 b) {
  float e = smoothstep(0.0, 1.0, clamp(1.45 * uScatter - 0.45 * b.w, 0.0, 1.0));
  vec3 from = g.pos - onPage(uFrames[0].xy);
  float reach = uFrames[0].w;
  vec3 way = vec3(0.5 * from.xy + 0.35 * vec2(-from.y, from.x), 0.0) +
    reach * (a.wzy - 0.5) * vec3(0.7, 0.7, 1.3);
  // Away from the text, which stands to the left.
  way.x += 0.22 * reach;
  g.pos += way * e * mix(1.0, 0.12, uCalm);
  // Loose dust covers more ground than a line, so it needs more light on the way.
  g.alpha *= (1.0 + 1.6 * sin(0.5 * TURN * e)) * (1.0 - smoothstep(0.55, 1.0, e));
}
