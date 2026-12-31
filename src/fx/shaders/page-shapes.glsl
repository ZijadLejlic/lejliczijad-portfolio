// Shapes of the pages other than Home (P5.UP.15). They use the same pass as the Home Orbit: this
// file is joined to home-orbit.glsl, which declares Grain, the frames and the helpers and, in the
// program with PAGE_SHAPE defined, calls pageShape() and scatterGrain(). A shape is a function of the
// particle's random numbers and time, in CSS px around the middle of the viewport, drawn in the box
// of the page's anchor (uFrames[0]).
//
// Work, Services, Estimate and Contact are line drawings: a function says which mark a particle
// belongs to (Sketch), and drawingShape() alone puts it into space. The path of Process and the logo
// of a case study place their points themselves.
//
// Uniforms (declared in home-orbit.glsl): uScatter (0 = the finished shape, 1 = all of it is gone;
//           src/fx/shapes/page-shape.ts), uCalm (1 on the low tier: the shape stays still and fades).
//           Here: uLogo (points of the client's logo, src/fx/shapes/logo.ts: xy in units of its
//           height around its middle, z = brightness), uLogoSize (its width in those units, and the
//           brightness that makes a full logo and a thin one look alike).
uniform highp sampler2D uLogo;
uniform vec2 uLogoSize;

// Keep the same indices as PAGE_SHAPES in src/fx/shapes/anchor.ts.
const int HEAD = 0;
const int WINDOWS = 1;
const int LAYERS = 2;
const int PATH = 3;
const int BARS = 4;
const int CALENDAR = 5;

// Units of every shape against the box: as seen, the windows are about 2.5 wide and 1.9 high, and
// their middle is not where they turn (the shift). The stills have the same proportions
// (STILLS in capture-shape.ts, the aspect ratios in PageShape.astro).
const vec2 WINDOWS_FIT = vec2(2.7, 2.04);
const vec3 WINDOWS_SHIFT = vec3(-0.13, 0.04, 0.0);
const vec2 LAYERS_FIT = vec2(2.7, 2.25);
const vec2 BARS_FIT = vec2(2.8, 2.3);
const vec2 CALENDAR_FIT = vec2(2.5, 2.15);
const vec2 PATH_WIDE_FIT = vec2(2.8, 1.7);
const vec2 PATH_TALL_FIT = vec2(1.3, 1.0);
// Px from the ends of a tall path's box to its first and last stop: half a step marker (process.astro).
const float STOP_INSET = 24.0;
const float TITLE_BAR = 0.13;
// Between two layers of Services.
const float LAYER_GAP = 0.64;
// Half of the plan of one column of Estimate.
const float BAR_HALF = 0.15;
// The path of Process has six stops, so five legs.
const float LEGS = 5.0;
// Side of uLogo in texels (LOGO_GRID in src/fx/shapes/logo.ts).
const float LOGO_GRID = 128.0;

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

// What a particle draws: a mark on a plane around `mid`, drawn out along the plane's normal by up to
// `tall`, with the light of the whole plane.
struct Sketch {
  Mark mark;
  vec3 mid;
  float tall;
  float light;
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

// Services, middle layer: the logic, as steps that split and come together again.
Mark logicMark(float pick, float u, float v) {
  float side = 2.0 * step(0.5, v) - 1.0;
  float item = floor(u * 9.0);
  // The links; the upright ones are longer, so they get more of the particles.
  Mark m = Mark(vec2(0.18, 0.0), vec2(0.0, 0.33), 0.0, 0.9, 0.8);
  if (item < 1.0) m = Mark(vec2(-0.5, 0.0), vec2(0.07, 0.0), 0.0, 0.9, 0.8);
  else if (item < 3.0) m.mid.x = -0.43;
  else if (item < 4.0) m = Mark(vec2(-0.36, 0.33 * side), vec2(0.07, 0.0), 0.0, 0.9, 0.8);
  else if (item < 5.0) m = Mark(vec2(0.1, 0.33 * side), vec2(0.08, 0.0), 0.0, 0.9, 0.8);
  else if (item < 6.0) m = Mark(vec2(0.24, 0.0), vec2(0.06, 0.0), 0.0, 0.9, 0.8);
  else if (item < 7.0) m = Mark(vec2(0.62, 0.0), vec2(0.06, 0.0), 0.0, 0.9, 0.8);
  if (pick > 0.35) {
    float stage = floor(u * 5.0);
    vec2 mid = stage < 1.0 ? vec2(-0.7, 0.0) : stage < 3.0 ? vec2(-0.13, 0.66 * stage - 0.99)
      : vec2(0.43 + 0.37 * (stage - 3.0), 0.0);
    // The step where the ways meet is a circle.
    float corner = stage == 3.0 ? 0.13 : 0.03;
    m = Mark(mid, vec2(stage == 1.0 || stage == 2.0 ? 0.155 : 0.13, 0.13), corner, 1.1, 0.1);
    if (pick > 0.78) m = Mark(mid, vec2(0.07), 0.0, 0.7, stage == 3.0 ? 1.0 : 0.3);
  }
  return m;
}

// Work: three application windows that hang in space, one in front of the other. Services: the
// layers of an app lie one above the other, the screen, the logic and the database, with the data
// that runs between them.
Sketch panesSketch(bool layers, int pane, vec4 a, vec4 b) {
  vec2 h = layers ? vec2(0.98, 0.64) : paneHalf(pane);
  // Shares of the particles: a tenth is glass, the rest draws lines.
  float part = b.z / 0.91;
  float outline = pane == 0 ? 0.3 : layers ? 0.35 : 0.6;
  Sketch s = Sketch(Mark(vec2(0.0), h, 0.0, 0.22, 0.6), paneMiddle(pane), 0.0,
    pane == 1 ? 0.6 : 1.0);
  if (layers) {
    s.mid = vec3(0.0, 0.0, LAYER_GAP * (1.0 - float(pane)));
    s.light = pane == 0 ? 1.3 : 1.15;
  }
  if (part < 1.0) {
    float inner = (part - outline) / (1.0 - outline);
    if (!layers && pane == 2) s.mark = phoneMark(part, a.y, h);
    else if (part < outline) {
      s.mark = windowFrame(layers && pane > 0 ? 0.0 : part / outline, a.y, h);
    } else if (pane == 0) s.mark = dashboardMark(inner, a.y, b.w);
    else if (!layers) s.mark = websiteMark(inner, a.y, h);
    else if (pane == 1) s.mark = logicMark(inner, a.y, b.w);
    else {
      // The database: a drum of three disks, and rows of a table next to it.
      float disk = floor(a.y * 4.0);
      s.mark = Mark(vec2(-0.36, 0.0), vec2(0.42), 0.42, disk > 2.0 ? 1.3 : 0.8, 0.15);
      s.mid.z += 0.11 * disk;
      if (inner > 0.86) {
        float row = floor(a.y * 5.0);
        s.mark = Mark(vec2(0.52, 0.36 - 0.18 * row), vec2(0.3, 0.012), 0.0, 0.7, 0.3);
        s.mid.z = -LAYER_GAP;
      } else if (inner > 0.6) {
        // Its side.
        s.mark.light = 0.45;
        s.mark.blue = 0.8;
        s.mid.z = -LAYER_GAP;
        s.tall = 0.33;
      }
    }
  }
  if (layers && b.y > 0.93) {
    // Data on its way up and down at the corners.
    vec2 corner = vec2(2.0 * step(0.5, a.y) - 1.0, 2.0 * step(0.5, b.w) - 1.0);
    s = Sketch(Mark(corner * h, vec2(0.0), 0.0, 0.45, 0.9), vec3(0.0, 0.0, -LAYER_GAP),
      2.0 * LAYER_GAP, 1.0);
  }
  return s;
}

// Estimate: five columns on a floor. They grow with the shape itself.
Sketch barsSketch(vec4 a, vec4 b) {
  float pick = b.z;
  // The walls of a tall column need more particles.
  float bar = floor(5.0 * (pick < 0.42 ? a.y : pow(a.y, 0.65)));
  float high = (0.26 + 0.2 * bar + 0.035 * bar * bar) * (1.0 - uScatter) *
    (1.0 + 0.03 * sin(0.9 * uOrbitTime + 1.3 * bar) * (1.0 - uCalm));
  vec2 at = vec2(0.48 * (bar - 2.0), 0.0);
  float blue = bar > 3.0 ? 1.0 : 0.12;
  Sketch s = Sketch(Mark(at, vec2(BAR_HALF), 0.01, 0.7, max(blue, 0.45)), vec3(0.0), high, 1.0);
  if (pick < 0.1) s = Sketch(Mark(vec2(0.0), vec2(1.2, 0.34), 0.02, 0.8, 0.3), vec3(0.0), 0.0, 1.0);
  else if (pick < 0.42) {
    // The top: its edge, then its face.
    s.mark = Mark(at, vec2(BAR_HALF), pick < 0.28 ? 0.01 : 0.0, pick < 0.28 ? 1.5 : 0.8, blue);
    s.mid.z = high;
    s.tall = 0.0;
  } else if (pick < 0.68) {
    vec2 corner = vec2(2.0 * step(0.5, b.w) - 1.0, 2.0 * step(0.5, fract(b.w * 2.0)) - 1.0);
    s.mark = Mark(at + corner * BAR_HALF, vec2(0.0), 0.0, 1.0, blue);
  }
  return s;
}

// Contact: a month with the day of the call picked, and the next sheet behind it.
Sketch calendarSketch(vec4 a, vec4 b) {
  float pick = b.z;
  float u = a.y;
  vec2 h = vec2(1.0, 0.84);
  float pulse = fract(0.4 * uOrbitTime);
  vec2 picked = vec2(0.27, -0.2);
  Sketch s = Sketch(Mark(vec2(0.0), h, 0.1, 1.1, 0.12), vec3(0.0), 0.0, 1.0);
  if (pick < 0.08) s = Sketch(Mark(vec2(0.0), h, 0.1, 0.55, 0.5), vec3(0.09, 0.07, -0.3), 0.0, 1.0);
  else if (pick < 0.27) s.mark.light = 1.1;
  else if (pick < 0.31) s.mark = Mark(vec2(0.0, 0.5), vec2(h.x, 0.0), 0.0, 0.7, 0.2);
  else if (pick < 0.39) s.mark = Mark(vec2(0.0, 0.67), vec2(0.96, 0.15), 0.0, 0.35, 1.0);
  else if (pick < 0.44) {
    // The rings on top.
    s.mark = Mark(vec2(u < 0.5 ? -0.55 : 0.55, h.y), vec2(0.04, 0.12), 0.04, 1.3, 0.1);
    s.mid.z = 0.04;
  } else if (pick < 0.48) s.mark = Mark(vec2(-0.45, 0.65), vec2(0.35, 0.03), 0.0, 1.2, 0.1);
  else if (pick < 0.51) {
    s.mark = Mark(vec2(0.27 * (floor(u * 7.0) - 3.0), 0.39), vec2(0.05, 0.008), 0.0, 0.9, 0.2);
  } else if (pick < 0.62) {
    // The picked day, and a ring that opens around it.
    s.mark = Mark(picked, vec2(0.11, 0.085), 0.0, 1.0, 1.0);
    s.mid.z = 0.05;
    if (pick > 0.59) {
      s.mark = Mark(picked, vec2(0.13, 0.105) + 0.12 * pulse, 0.05, 2.0 * (1.0 - pulse), 1.0);
      s.light = 1.0 - uCalm;
    }
  } else {
    vec2 cell = vec2(floor(u * 7.0), floor(b.w * 5.0));
    // The month starts on a Wednesday and ends on a Friday.
    float day = cell.x + 7.0 * cell.y;
    float inside = step(2.0, day) * step(day, 32.0);
    float weekend = step(5.0, cell.x);
    s.mark = Mark(vec2(0.27 * (cell.x - 3.0), 0.24 - 0.22 * cell.y), vec2(0.095, 0.072), 0.025,
      mix(0.75, 0.35, weekend) * inside, 0.15);
  }
  return s;
}

// The line drawings in space. The outline of a mark is worked out here and nowhere else.
Grain drawingShape(int shape, vec4 a, vec4 b) {
  vec4 box = uFrames[0];
  float move = 1.0 - uCalm;
  vec2 fit = WINDOWS_FIT;
  vec3 shift = WINDOWS_SHIFT;
  // Yaw and pitch.
  vec2 view = vec2(-0.42, 0.17);
  int pane = b.y < 0.56 ? 0 : b.y < 0.74 ? 1 : 2;
  Sketch s;
  if (shape == BARS) {
    fit = BARS_FIT;
    shift = vec3(-0.06, -0.8, -0.2);
    view = vec2(-0.32, 0.3);
    s = barsSketch(a, b);
  } else if (shape == CALENDAR) {
    fit = CALENDAR_FIT;
    shift = vec3(-0.05, -0.03, 0.0);
    view = vec2(-0.4, 0.14);
    s = calendarSketch(a, b);
  } else {
    bool layers = shape == LAYERS;
    if (layers) {
      fit = LAYERS_FIT;
      shift = vec3(0.0);
      view = vec2(0.6, 0.5);
      pane = b.y < 0.4 ? 0 : b.y < 0.68 ? 1 : 2;
    }
    s = panesSketch(layers, pane, a, b);
  }
  float unit = min(box.z / fit.x, box.w / fit.y);
  vec3 center = onPage(box.xy) + shift * unit;
  float yaw = view.x + 0.07 * sin(0.5 * uOrbitTime) * move;
  float pitch = view.y + 0.025 * sin(0.37 * uOrbitTime + 1.0) * move;
  mat3 turn = mat3(1.0, 0.0, 0.0, 0.0, cos(pitch), sin(pitch), 0.0, -sin(pitch), cos(pitch)) *
    mat3(cos(yaw), 0.0, -sin(yaw), 0.0, 1.0, 0.0, sin(yaw), 0.0, cos(yaw));

  Mark m = s.mark;
  vec2 spread = 2.0 * vec2(a.x, fract(b.w * 37.0)) - 1.0;
  vec2 at = m.round > 0.0 ? frameLine(a.x, m.size, m.round) : spread * m.size;
  float along = fract(b.w * 61.0);
  vec3 p = s.mid + vec3(m.mid + at, s.tall * along);
  float light = m.light * s.light;
  float hidden = 0.0;
  if (shape == WINDOWS) {
    // From the viewer's place, so a window hides exactly what is behind it.
    vec3 eye = (vec3(0.0, 0.0, 0.5 * uOrbitSize.y * projectionMatrix[1][1]) - center) * turn / unit;
    if (pane < 2) hidden = behindPane(p, eye, 2);
    if (pane == 1) hidden = max(hidden, behindPane(p, eye, 0));
  } else if (shape != CALENDAR) {
    // Planes that lie on the floor instead of standing.
    p = vec3(p.x, p.z, -p.y);
    // The data between the layers runs in short pieces.
    if (shape == LAYERS && b.y > 0.93) {
      light *= 0.25 + 2.0 * pow(0.5 + 0.5 * sin(TURN * (2.0 * along - 0.35 * uOrbitTime * move)), 4.0);
    }
    // The near side is brighter, or the lines behind it would confuse the shape.
    light *= mix(0.55, 1.15, smoothstep(-0.8, 0.8, (turn * p).z));
  }

  // Fine lines with a few loose points around them.
  float dust = step(0.95, b.x);
  p += (a.wzy - 0.5) * mix(1.6 / unit, 0.22, dust);
  Grain g;
  g.pos = center + turn * p * unit;
  g.white = 1.0;
  g.blue = mix(m.blue, 0.8, dust);
  g.alpha = light * mix(0.3, 0.2, dust) * (1.0 - hidden);
  // On a phone the same particles share a much smaller drawing, and the blue would burn out.
  if (shape != WINDOWS) g.alpha *= clamp(pow(unit / 150.0, 0.8), 0.35, 1.0);
  g.size = 1.35;
  g.tint = vec4(0.0);
  return g;
}

// The way through the six stops, `s` in legs (0..5): down in a tall box, across in a wide one.
// `leg` is the height of one leg of a tall path in units, so its stops stand next to the steps.
vec3 stopsCurve(float s, bool tall, float leg) {
  float bend = cos(0.5 * TURN * s);
  float depth = 0.32 * sin(0.5 * TURN * s);
  return tall ? vec3(0.42 * bend, leg * (0.5 * LEGS - s), depth)
    : vec3(0.44 * s - 1.1, 0.07 * (s - 2.5) - 0.42 * bend, depth);
}

// Process: a rope of light through the six steps. A comet runs along it and lights every stop.
Grain stopsShape(vec4 a, vec4 b) {
  vec4 box = uFrames[0];
  bool tall = box.z < box.w;
  vec2 fit = tall ? PATH_TALL_FIT : PATH_WIDE_FIT;
  float unit = min(box.z / fit.x, box.w / fit.y);
  float leg = (box.w - 2.0 * STOP_INSET) / (LEGS * unit);
  // There, a rest at the end, and from the start again.
  float t = mod(0.8 * uOrbitTime, LEGS + 3.0);
  float head = mix(min(t, LEGS), LEGS, uCalm);
  float shown = mix(1.0 - smoothstep(LEGS + 2.0, LEGS + 3.0, t), 1.0, uCalm);

  float th = TURN * a.x;
  float stop = floor(a.y * (LEGS + 1.0));
  float s = LEGS * a.x;
  vec3 off = vec3(0.0);
  float light = 0.0;
  float size = 1.35;
  float blue = 0.0;
  if (b.y < 0.44) {
    // A stop: a ring, a dot in it, and a wave once the comet is there.
    s = stop;
    float reached = smoothstep(-0.1, 0.05, head - stop) * shown;
    float age = clamp(1.4 * (head - stop), 0.0, 1.0);
    float kind = b.z;
    float r = kind < 0.6 ? 0.125 + 0.01 * a.z : kind < 0.85 ? 0.055 * sqrt(a.z)
      : 0.13 + 0.16 * age;
    off = vec3(cos(th) * r, sin(th) * r, 0.0);
    light = kind < 0.85 ? mix(0.5, 1.2, reached) : 1.6 * reached * (1.0 - age);
    blue = kind < 0.6 ? 0.1 : 1.0;
  } else if (b.y < 0.54) {
    float back = a.x * a.x;
    s = max(head - 0.7 * back, 0.0);
    off = (a.wzy - 0.5) * (0.03 + 0.12 * back);
    light = 1.5 * (1.0 - a.x) * shown * (1.0 - uCalm);
    blue = smoothstep(0.1, 0.8, a.x);
    size = 1.7;
  } else {
    float strand = floor(a.y * 5.0) * TURN / 5.0;
    float dust = step(0.9, b.x);
    float r = 0.035 * (1.0 + 4.0 * dust * a.w);
    float turn = 5.0 * s + strand + 0.8 * uOrbitTime * (1.0 - uCalm);
    off = r * vec3(0.7 * cos(turn), cos(turn), sin(turn));
    float lit = (1.0 - smoothstep(head - 0.05, head + 0.1, s)) * shown;
    light = mix(0.32, 0.85, lit) * mix(1.0, 0.5, dust);
    blue = mix(0.2, 0.75, lit * step(0.4, fract(strand * 1.7)));
    // The rope ends at the edge of every stop.
    float gap = abs(s - floor(s + 0.5));
    light *= smoothstep(0.09, 0.14, gap);
  }
  vec3 p = stopsCurve(s, tall, leg) + off;
  // A small turn shows the depth of the bends.
  p.xz = orbitTurn(0.22 * sin(0.45 * uOrbitTime) * (1.0 - uCalm)) * p.xz;
  Grain g;
  g.pos = onPage(box.xy) + unit * p + 1.2 * (a.wzy - 0.5);
  g.white = 1.0;
  g.blue = blue;
  g.alpha = 0.3 * light;
  g.size = size;
  g.tint = vec4(0.0);
  return g;
}

// Case study: the client's logo as a sign with some depth, whose front is the brightest.
Grain logoShape(vec4 a, vec4 b) {
  vec4 box = uFrames[0];
  float move = 1.0 - uCalm;
  vec4 ink = texelFetch(uLogo, ivec2(a.xy * LOGO_GRID), 0);
  float unit = min(box.z / (1.14 * uLogoSize.x), box.w / 1.1);
  float layer = b.z < 0.55 ? 0.0 : ceil((b.z - 0.55) / 0.15);
  float dust = step(0.96, b.x);
  vec3 p = vec3(ink.xy, 0.08 - 0.055 * layer);
  p += (a.wzy - 0.5) * mix(0.8 / unit, 0.3, dust);
  p.xz = orbitTurn(0.2 - 0.12 * sin(0.5 * uOrbitTime) * move) * p.xz;
  p.yz = orbitTurn(0.08 + 0.03 * sin(0.37 * uOrbitTime + 1.0) * move) * p.yz;
  // The same light on every size: a small logo gets as many particles as a large one.
  float room = clamp(pow(unit * unit * uLogoSize.x / 55000.0, 0.8), 0.08, 1.0);
  // A glint runs over the front.
  float glint = pow(0.5 + 0.5 * sin(2.2 * p.x + 1.1 * p.y - 0.9 * uOrbitTime), 10.0) * move;
  Grain g;
  g.pos = onPage(box.xy) + unit * p;
  g.white = 1.0;
  g.blue = max(layer > 0.0 ? 0.9 : 0.06, dust);
  g.alpha = room * uLogoSize.y * ink.z * (layer > 0.0 ? 0.5 : 1.7 + 1.2 * glint) * mix(0.3, 0.12, dust);
  g.size = 1.35;
  g.tint = vec4(0.0);
  return g;
}

Grain pageShape(int shape, vec4 a, vec4 b) {
  Grain g;
  if (shape == HEAD) g = heroStream(a, b);
  else if (shape == PATH) g = stopsShape(a, b);
  else if (shape <= CALENDAR) g = drawingShape(shape, a, b);
  else g = logoShape(a, b);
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
