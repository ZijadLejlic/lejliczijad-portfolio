// Home Orbit (P1.FX.22, depth since P1.FX.23). Every particle keeps its identity (two sets of
// random numbers) across the Home sections. Each section is a pure function of identity and time,
// in CSS px around the middle of the viewport: x right, y up, z towards the viewer, with the page
// at z = 0. The FX camera projects them, so the hero's stream (P1.FACE.16) starts behind the head,
// hidden by the head's own depth shell (face-occluder).
//
// Between two sections every lane of a ring leaves a little after the previous one, and all of them
// swing to the same side on the way, so the change reads as one turn of the vortex. Blending the
// positions of all sections at once (P1.FX.22) pulled the particles through one point.
//
// The pages other than Home draw one shape with the same pass (page-shapes.glsl, P5.UP.15). That is a
// second program with PAGE_SHAPE defined, so each of the two compiles without the other's code.
//
// Uniforms: uOrbit (1 = Orbit, 0 = the simulation, for a route transition), uOrbitTime,
//           uOrbitSize (viewport, CSS px), uOrbitMouse (px, z = strength), uOrbitGain (brightness
//           for tiers with fewer particles), uFrames (centre and size of each section's anchor,
//           CSS px), uFrom, uTo, uMix (the two sections on screen and the way between them),
//           uNodes (process markers, CSS px), uProgress (0..4, where the light is), uSignFrom, uSignTo,
//           uSignMix (sign of the open service and its change into the next one), uButton (centre and
//           half size of the last button, CSS px), uButtonGap (px between its edge and the ring),
//           uGather (0 = one ring around the copy, 1 = part of it circles the button), uProject (selected project), uFlight (screens scrolled since the hero, moves
//           the tunnel of the flight), uClients (centre and radii of the ring of client logos,
//           CSS px), uClientWay (angle of the first logo, number of logos, half width of one),
//           uTrail (x of the trail's lane, y where it starts, heights of its first and last bend,
//           CSS px). The project pictures (P1.FX.25, src/fx/pictures): uPictures (1 = panel ring), uPictureA, uPictureB, uPictureChange (wipe),
//           uPictureShown (edge progress), uPicturePanel (plane px → page px), uPictureSize (px).
//           With PAGE_SHAPE: uFrom is the shape's index in PAGE_SHAPES (src/fx/shapes/anchor.ts),
//           uScatter how much of it is dust, uCalm 1 on the low tier (hardly any movement).
uniform float uOrbit;
uniform float uOrbitTime;
uniform vec2 uOrbitSize;
uniform vec3 uOrbitMouse;
uniform float uOrbitGain;
uniform vec4 uFrames[5];
uniform int uFrom;
uniform int uTo;
uniform float uMix;
uniform vec2 uNodes[5];
uniform float uProgress;
uniform int uSignFrom;
uniform int uSignTo;
uniform float uSignMix;
uniform vec4 uButton;
uniform float uButtonGap;
uniform float uGather;
uniform float uProject;
uniform float uFlight;
uniform vec4 uClients;
uniform vec3 uClientWay;
uniform vec4 uTrail;
uniform float uPictures;
uniform float uPictureShown;
uniform float uPictureChange;
uniform vec2 uPictureSize;
uniform mat4 uPicturePanel;
uniform sampler2D uPictureA;
uniform sampler2D uPictureB;
uniform float uScatter;
uniform float uCalm;

varying float vSoft;
// A colour of its own instead of white, grey and blue: rgb premultiplied by a.
varying vec4 vTint;

const float TURN = 6.2831853;
// Height of the head's model unit against its place on the page (hero.ts: FACE_ANCHOR_FILL
// over the head's height down to CHIN_Y).
const float HEAD_UNIT = 0.82;
const float LANES = 20.0;
// Share of the change that the last lane waits, and the extra random wait of single particles.
const float LANE_DELAY = 0.3;
const float GRAIN_DELAY = 0.1;
// Most a particle may grow on its way past the viewer (only the flight comes that close).
const float NEAREST = 5.0;
// Share of the particles reserved for the picture edges; the others stay in the ring around it.
const float PICTURE_SHARE = 0.5;
// The points are a few px wide, so they read a smaller copy of the picture (its third mip level).
const float PICTURE_LOD = 2.0;
// Share of the particles that draw the service sign; the others are the ring below it.
const float SIGN_SHARE = 0.72;
// Unit of the sign against the height of its place on the page: sign and ring together fill it.
const float SIGN_UNIT = 0.33;
// Share of the last ring that gathers around the button.
const float BUTTON_SHARE = 0.3;
// Share of the process particles that stay in the trail above the first step (P5.UP.17).
const float TRAIL_SHARE = 0.35;
// How far the particles swing on their way into the trail and out of it: it runs beside text.
const float TRAIL_SWING = 0.25;

struct Grain {
  vec3 pos;
  float white; // 0 = grey, 1 = white
  float blue; // 0 = neutral, 1 = accent
  float alpha;
  float size; // px at the page's depth, before DPR
  vec4 tint; // premultiplied, see vTint
};

vec4 orbitHash(vec2 p) {
  vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}

mat2 orbitTurn(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, s, -s, c);
}

// Uniform 0..1 → −0.5..0.5, dense in the middle.
float spread(float u) {
  return (u - 0.5) * 2.0 * abs(u - 0.5);
}

vec3 onPage(vec2 px) {
  return vec3(px.x - 0.5 * uOrbitSize.x, 0.5 * uOrbitSize.y - px.y, 0.0);
}

// A disk of fine lanes and dust between radius r0 and r1, tilted towards the viewer (0 = edge on)
// and rolled on screen. `stretch` widens it, `speed` is the inner edge in rad/s.
Grain diskRing(vec4 a, vec4 b, vec3 center, float r0, float r1, float tilt, float roll,
  float stretch, float speed) {
  float dust = step(0.66, b.x);
  float lane = floor(a.y * LANES) / LANES;
  float across = mix(lane + spread(a.z) * 0.013, pow(a.y, 1.1), dust);
  float r = mix(r0, r1, across);
  float th = TURN * a.x + uOrbitTime * speed * pow(r0 / r, 1.3) + across * 2.2;
  float n1 = sin(2.0 * th - uOrbitTime * 0.55 + across * 4.0);
  float n2 = sin(3.0 * th + uOrbitTime * 0.42 - across * 7.0 + 1.7);
  float n3 = sin(7.0 * th - uOrbitTime * 0.8 + across * 17.0);
  float w = r1 - r0;
  // The wave grows outwards, so the inner edge (next to the face) stays a clean curve.
  r += w * across * (0.075 * n1 + 0.07 * n2 + 0.012 * n3);
  float h = w * (0.1 * n2 * (0.25 + across) + 0.09 * n1 * across + 0.012 * n3) +
    spread(a.w) * w * mix(0.02, 0.42, dust * b.y);
  vec3 q = vec3(cos(th) * r * stretch, h, sin(th) * r);
  q.yz = orbitTurn(tilt) * q.yz;
  q.xy = orbitTurn(roll) * q.xy;

  float filament = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(th * 2.0 + lane * 31.0 + uOrbitTime * 0.3), 2.0);
  float glint = pow(max(0.0, sin(th - uOrbitTime * 1.1 + floor(lane * 7.0) * 2.1)), 26.0) *
    (1.0 - dust);
  float edge = smoothstep(-0.03, 0.02, across) * (1.0 - smoothstep(0.55, 1.05, across));
  float inner = 1.0 - smoothstep(0.1, 0.34, across);
  Grain g;
  g.pos = center + q;
  g.white = max(filament, glint);
  g.blue = mix(max(inner * 0.95, 0.1), 0.35, glint);
  g.alpha = mix(0.95 * filament, 0.27, dust) * edge + 0.55 * glint;
  g.size = mix(1.55, 1.35, dust) + 1.2 * glint;
  g.tint = vec4(0.0);
  return g;
}

// The dust behind the hero head (P1.FACE.16): particles leave the back of the head and drift to the
// right, along the same path as the points that come loose from the head (face-points.vert.glsl).
// Most of them are too faint to see one by one; they are there for the flight that follows.
Grain heroStream(vec4 a, vec4 b) {
  vec4 head = uFrames[0];
  float unit = HEAD_UNIT * head.w;
  // Denser towards the crown, sparse below the ear.
  float y = mix(0.56, -0.42, pow(a.y, 1.6));
  float way = fract(a.x + uOrbitTime * (0.012 + 0.03 * b.w));
  float drift = way * (0.3 + 0.7 * way) * (0.75 + 1.1 * b.z);
  float lift = sin(y * 7.0 + 2.0 * a.w + drift * 1.5 - uOrbitTime * 0.25) + 0.9 * (a.w - 0.5);
  // The same dust on every breakpoint: a small head gets fewer and smaller grains.
  float close = clamp(unit / 500.0, 0.6, 1.4);
  float grain = step(b.x, 0.24 * close * close);
  Grain g;
  g.pos = onPage(head.xy) + unit * vec3(
    0.26 * sqrt(max(1.0 - y * y * 3.2, 0.0)) + 0.06 * (a.z - 0.5) + drift,
    y - 0.09 + 0.18 * drift * lift,
    -0.3 * a.z - 0.1 - 0.26 * drift
  );
  g.white = 1.0;
  g.blue = 0.85;
  g.alpha = mix(0.02, 0.8, grain) * smoothstep(0.0, 0.12, way) * (1.0 - smoothstep(0.45, 1.0, way));
  g.size = mix(1.2, 2.2 * close, grain);
  g.tint = vec4(0.0);
  return g;
}

// The flight between the hero and the work (P1.FX.24): the lanes run past the viewer as the wall of
// a tunnel around the middle of the screen, where the title of the next section is.
Grain flightTunnel(vec4 a, vec4 b) {
  float unit = uOrbitSize.y / 720.0;
  // A tall screen gets a rounder opening, so the walls stay inside its width.
  vec2 opening = vec2(min(1.25, 0.95 * uOrbitSize.x / uOrbitSize.y), 0.9);
  float lane = floor(a.y * 30.0) / 30.0;
  float z = mod(a.z * 4200.0 + uOrbitTime * 260.0 + uFlight * 2400.0, 4200.0) - 3100.0;
  float loose = step(0.8, b.y);
  float th = TURN * lane + spread(a.w) * mix(0.07, 1.0, loose) + z * 0.0009 + uOrbitTime * 0.12 +
    0.16 * sin(z * 0.002 + lane * 20.0);
  float r = 330.0 + 150.0 * fract(lane * 17.3) + 34.0 * sin(z * 0.003 + th * 2.0);
  Grain g;
  g.pos = vec3(vec2(cos(th), sin(th)) * opening * r, z) * unit;
  g.white = b.x;
  g.blue = step(0.72, fract(lane * 7.3));
  // Spread over the whole length of the tunnel, each particle has to be brighter than in a ring.
  // The far end gets more, because distance already darkens it (applyOrbit).
  g.alpha = mix(2.8, 1.5, loose) * mix(2.4, 1.0, smoothstep(-1500.0, 200.0, z)) *
    smoothstep(-2800.0, -900.0, z) * (1.0 - smoothstep(620.0, 880.0, z));
  g.size = 1.7;
  g.tint = vec4(0.0);
  return g;
}

// Keep the original picture colours and left-to-right motion, but form only the perimeter.
// Sample the same wipe as project-picture.frag.glsl and drift outwards, away from the copy.
Grain pictureGrain(vec4 a, vec4 b) {
  vec2 uv = a.xy;
  vec2 edge = min(uv, 1.0 - uv);
  float rimWeight = 1.0 - smoothstep(0.0, 0.055, min(edge.x, edge.y));
  float next = smoothstep(uv.x - 0.08, uv.x + 0.08, 1.16 * uPictureChange - 0.08);
  float burst = max(1.0 - uPictureShown, 4.0 * next * (1.0 - next));
  vec2 offset = (uv - 0.5) * uPictureSize;
  vec3 q = vec3(offset * (1.0 + burst * (0.04 + 0.16 * a.z)), 3.0);
  Grain g;
  g.pos = (uPicturePanel * vec4(q, 1.0)).xyz;
  g.white = 1.0;
  g.blue = step(0.6, b.w);
  g.alpha = rimWeight * burst;
  g.size = 2.5 * sqrt(uPictureSize.x * uPictureSize.y / 231000.0);
  g.tint = vec4(0.0);
  if (g.alpha > 0.0) {
    vec3 color = mix(textureLod(uPictureA, uv, PICTURE_LOD).rgb,
      textureLod(uPictureB, uv, PICTURE_LOD).rgb, next);
    g.tint = vec4(color, 1.0);
  }
  return g;
}

Grain workRing(vec4 a, vec4 b) {
  vec4 box = uFrames[1];
  Grain g;
  if (uPictures > 0.5) {
    if (b.y < PICTURE_SHARE) g = pictureGrain(a, b);
    else {
      // Flatter than below: it runs behind the picture and in front of its lower edge.
      vec4 seat = vec4(a.x + 0.41 * uProject, a.yzw);
      vec4 kind = vec4(b.x, (b.y - PICTURE_SHARE) / (1.0 - PICTURE_SHARE), b.zw);
      vec3 center = onPage(box.xy) - vec3(0.0, 0.02 * box.z, 0.0);
      // The camera sees a ring above the middle of the screen from below, which would lift its front
      // onto the middle of the picture; the tilt grows by that angle, so it looks the same anywhere.
      float cameraPx = 0.5 * uOrbitSize.y * projectionMatrix[1][1];
      float tilt = 0.34 + atan(center.y, cameraPx);
      g = diskRing(seat, kind, center, 0.58 * box.z, 0.855 * box.z, tilt, -0.13, 1.0, 0.5);
      // Fewer particles, the same light.
      g.alpha *= 0.75 / (1.0 - PICTURE_SHARE);
    }
  } else {
    float roll = 0.39 - 0.8 * sin(uProject * 1.8);
    g = diskRing(a, b, onPage(box.xy), 0.52 * box.z, 0.76 * box.z, 0.9, roll, 1.0, 0.5);
    g.alpha *= 0.75;
  }
  return g;
}

// A point `f` (0..1) of the way around a rectangle with half size `h`.
vec2 rim(float f, vec2 h) {
  float side = floor(f * 4.0);
  float u = fract(f * 4.0) * 2.0 - 1.0;
  return side < 1.0 ? vec2(u * h.x, h.y) : side < 2.0 ? vec2(h.x, -u * h.y)
    : side < 3.0 ? vec2(-u * h.x, -h.y) : vec2(-h.x, u * h.y);
}

// The service signs (P1.FX.26) as lines in space: xyz in units of the sign (about -1..1, y up) and
// w = brightness. a.x runs along a line, a.y, b.z and b.w pick the line.
vec4 signShape(int sign, vec4 a, vec4 b) {
  float f = a.x;
  float th = TURN * f;
  float t = uOrbitTime;
  vec3 q = vec3(0.0);
  float light = 1.0;
  float yaw = 0.0;
  float pitch = 0.3;
  if (sign == 0) {
    // Web apps: three layers of an interface, one above the other.
    float layer = floor(a.y * 3.0);
    float part = floor(b.w * 6.0);
    vec2 v = rim(f, vec2(1.05, 0.68));
    if (b.z > 0.42) {
      light = 0.6;
      if (layer < 1.0) v = vec2(mix(-0.9, part < 3.0 ? 0.9 : 0.2, f), 0.45 - 0.18 * part);
      else if (layer < 2.0) v = part > 4.0 ? vec2(mix(-0.9, 0.9, f), 0.48)
        : rim(f, vec2(0.24, 0.36)) + vec2((mod(part, 3.0) - 1.0) * 0.64, -0.12);
      else v = part < 2.0 ? vec2(-0.5, mix(-0.68, 0.68, f))
        : part < 4.0 ? rim(f, vec2(0.55, 0.2)) + vec2(0.25, 0.28)
        : vec2(mix(-0.3, 0.8, f), -0.15 - 0.2 * (part - 4.0));
    }
    q = vec3(v.x, (layer - 1.0) * (0.52 + 0.06 * sin(t * 1.4)), -v.y);
    light *= layer > 1.0 ? 1.25 : 0.75;
    yaw = 0.62 + 0.22 * sin(t * 0.8);
    pitch = 0.55;
  } else if (sign == 1) {
    // Websites: a globe with a signal that circles it.
    if (b.z < 0.42) {
      float lat = (floor(a.y * 7.0) - 3.0) * 0.4;
      q = vec3(cos(th) * cos(lat), sin(lat), sin(th) * cos(lat));
    } else if (b.z < 0.9) {
      float lon = floor(a.y * 9.0) * TURN / 18.0 + t * 0.35;
      q = vec3(sin(th) * cos(lon), cos(th), sin(th) * sin(lon));
    } else {
      q = vec3(cos(th) * 1.32, 0.0, sin(th) * 1.32);
      q.xy = orbitTurn(0.42) * q.xy;
      light = 1.3 * pow(0.5 + 0.5 * sin(th - t * 2.0), 6.0);
    }
  } else if (sign == 2) {
    // Promo videos: a solid play button in a ring.
    if (b.z < 0.55) {
      float side = floor(f * 3.0);
      float u = fract(f * 3.0);
      vec2 top = vec2(-0.42, 0.62);
      vec2 tip = vec2(0.68, 0.0);
      vec2 low = vec2(-0.42, -0.62);
      q.xy = side < 1.0 ? mix(top, tip, u) : side < 2.0 ? mix(tip, low, u) : mix(low, top, u);
      q.z = (floor(a.y * 4.0) - 1.5) * 0.13;
      light = a.y > 0.75 ? 1.3 : 0.55;
    } else {
      float tick = step(0.86, b.z);
      q = vec3(vec2(cos(th), sin(th)) * mix(1.08, 1.18 + 0.05 * step(0.5, fract(f * 60.0)), tick),
        (a.y - 0.5) * 0.06);
      light = mix(0.45 + 1.2 * pow(0.5 + 0.5 * sin(th + t * 2.0), 8.0), 0.35, tick);
    }
    yaw = -0.35 + 0.45 * sin(t * 0.7);
    pitch = 0.1;
  } else if (sign == 3) {
    // Educational videos: a graduation cap with a swinging tassel.
    if (b.z < 0.5) {
      q.xz = orbitTurn(TURN / 8.0) * rim(f, vec2(0.86));
      q.y = 0.42 - 0.09 * step(0.6, a.y);
      light = 1.2;
    } else if (b.z < 0.62) {
      // The seams from the button on top to the corners.
      float arm = floor(a.y * 4.0) * TURN / 4.0;
      q = vec3(cos(arm) * f * 1.2, 0.42, sin(arm) * f * 1.2);
      light = 0.35;
    } else if (b.z < 0.86) {
      float level = floor(a.y * 5.0) / 4.0;
      float r = mix(0.6, 0.66, level);
      q = vec3(cos(th) * r, mix(0.3, -0.3, level) - 0.12 * level * sin(th), sin(th) * r);
      light = level < 0.1 || level > 0.9 ? 0.9 : 0.4;
    } else {
      float sway = 0.1 * sin(t * 1.5);
      if (f < 0.4) q = vec3(mix(0.0, 1.0, f / 0.4), 0.45, mix(0.0, 0.26, f / 0.4));
      else {
        float drop = (f - 0.4) / 0.6;
        float tuft = smoothstep(0.7, 1.0, drop);
        q = vec3(1.0 + sway * drop + (a.z - 0.5) * 0.2 * tuft, 0.45 - 0.95 * drop,
          0.26 + (a.y - 0.5) * 0.2 * tuft);
      }
      light = 1.3;
    }
    yaw = 0.35 + 0.35 * sin(t * 0.6);
    pitch = 0.42;
  } else if (sign == 4) {
    // SEO: a lens with a check mark, and a glint that runs around its rim.
    if (b.z < 0.55) {
      float tube = floor(a.y * 6.0) * TURN / 6.0;
      float r = 0.76 + 0.07 * cos(tube);
      q = vec3(cos(th) * r, sin(th) * r, 0.1 * sin(tube));
      light = 0.6 + 1.2 * pow(0.5 + 0.5 * sin(th - t * 1.6), 8.0);
    } else if (b.z < 0.78) {
      float edge = floor(a.y * 8.0) * TURN / 8.0;
      float girth = f < 0.18 ? 0.05 : 0.1;
      float reach = mix(0.84, 1.62, f);
      q = vec3(vec2(0.7071, -0.7071) * reach + vec2(0.7071) * girth * cos(edge), girth * sin(edge));
      light = 0.8;
    } else {
      q = vec3(f < 0.33 ? mix(vec2(-0.36, 0.0), vec2(-0.1, -0.26), f / 0.33)
        : mix(vec2(-0.1, -0.26), vec2(0.38, 0.27), (f - 0.33) / 0.67), (floor(a.y * 3.0) - 1.0) * 0.06);
      light = 1.2;
    }
    q.xy += vec2(-0.25, 0.25);
    yaw = 0.45 * sin(t * 0.7);
    pitch = 0.12;
  } else {
    // AI: a spark with six points and two small ones around it.
    float small = step(0.8, b.z);
    float c = cos(th);
    float s = sin(th);
    vec2 star = vec2(c * c * c, s * s * s);
    float plane = floor(a.y * 3.0);
    q = plane < 1.0 ? vec3(star * vec2(0.92, 1.05), 0.0)
      : plane < 2.0 ? vec3(0.0, star.yx * vec2(1.05, 0.92)) : vec3(star.x, 0.0, star.y) * 0.92;
    light = plane < 1.0 ? 1.1 : 0.7;
    if (small > 0.5) {
      float other = step(0.5, b.w);
      q = q * mix(0.26, 0.18, other) + mix(vec3(0.85, 0.75, 0.2), vec3(-0.8, -0.62, -0.3), other);
      light *= 0.8;
    } else if (b.z > 0.62) {
      // Light from the middle to the points.
      q *= a.z * a.z;
      light = 0.5;
    }
    yaw = t * 0.5;
    pitch = 0.2;
  }
  q.xz = orbitTurn(yaw) * q.xz;
  q.yz = orbitTurn(pitch) * q.yz;
  // The near side is brighter, or the lines behind it would confuse the shape.
  return vec4(q, light * mix(0.45, 1.2, smoothstep(-0.9, 0.9, q.z)));
}

// The sign of the open service above a small ring. Another service turns it into its own sign.
Grain serviceSign(vec4 a, vec4 b) {
  vec4 box = uFrames[2];
  float unit = SIGN_UNIT * box.w;
  vec3 center = onPage(box.xy) + vec3(0.0, 0.08 * box.w, 0.0);
  // As for the ring around the work: the same view from above anywhere on the screen.
  float view = atan(center.y, 0.5 * uOrbitSize.y * projectionMatrix[1][1]);
  Grain g;
  if (b.y > SIGN_SHARE) {
    vec4 kind = vec4(b.x, (b.y - SIGN_SHARE) / (1.0 - SIGN_SHARE), b.zw);
    g = diskRing(a, kind, center - vec3(0.0, 1.22 * unit, 0.0), 0.85 * unit, 1.6 * unit,
      0.27 + view, 0.0, 1.0, 0.6);
    g.alpha *= 0.8;
  } else {
    vec4 q = signShape(uSignFrom, a, b);
    if (uSignMix > 0.0) {
      float e = smoothstep(0.0, 1.0, clamp((uSignMix - 0.45 * a.w) / 0.55, 0.0, 1.0));
      float mid = sin(0.5 * TURN * e);
      q = mix(q, signShape(uSignTo, a, b), e);
      q.xz = orbitTurn(1.8 * mid) * q.xz;
      q.xyz *= 1.0 + mid * (0.2 + 0.4 * b.w);
    }
    q.yz = orbitTurn(view) * q.yz;
    // Fine lines with a few loose points around them.
    g.pos = center + q.xyz * unit + (a.wzy - 0.5) * unit * mix(0.016, 0.07, step(0.93, b.x));
    g.white = 1.0;
    g.blue = mix(0.18, 0.85, step(0.55, fract(b.x * 7.0)));
    g.alpha = 0.3 * q.w;
    g.size = 1.35;
    g.tint = vec4(0.0);
  }
  return g;
}

// The process path through the markers; u is in steps (0..4). It swings in depth between them.
vec3 processCurve(float u) {
  float s = clamp(u, 0.0, 4.0);
  int i = min(3, int(s));
  float f = s - float(i);
  vec2 px = mix(uNodes[i], uNodes[i + 1], vec2(smoothstep(0.0, 1.0, f), f));
  return onPage(px) + vec3(0.0, 0.0, 0.07 * uFrames[3].z * sin(f * TURN * 0.5) * (mod(float(i), 2.0) * 2.0 - 1.0));
}

// One return at the end, here and in orbitShape: the Windows (Direct3D) shader compiler reports a
// potentially uninitialized value for functions that return early.
Grain processPath(vec4 a, vec4 b) {
  // The rope is thinner next to the phone's narrow column.
  float girth = clamp(uFrames[3].z / 620.0, 0.5, 1.0);
  Grain g;
  g.tint = vec4(0.0);
  if (b.y < 0.1) {
    // The light: a comet whose head rests exactly on the active step.
    float back = a.x;
    vec3 scatter = (a.yzw - 0.5) * (7.0 + 60.0 * back * back) * girth;
    g.pos = processCurve(max(0.0, uProgress - 0.52 * back * back)) + scatter;
    g.white = 1.0;
    g.blue = smoothstep(0.05, 0.7, back);
    g.alpha = 0.5 * (1.0 - back);
    g.size = 1.9;
  } else if (b.y < 0.18) {
    // A small ring around every step; it lights up and sends out a wave once the light is there.
    float stop = floor(a.y * 5.0);
    float reached = smoothstep(-0.25, 0.0, uProgress - stop);
    float age = clamp((uProgress - stop) * 1.6, 0.0, 1.0);
    float far = step(0.45, a.z);
    float open = 14.0 + 80.0 * (1.0 - pow(1.0 - age, 3.0));
    float r = (mix(12.0, mix(14.0, open, far), reached) + spread(a.w) * 6.0) * girth;
    float th = TURN * a.x;
    g.pos = processCurve(stop) + vec3(cos(th) * r, sin(th) * r, 0.0);
    g.white = 0.7;
    g.blue = 0.65 * reached;
    g.alpha = mix(0.22, mix(0.55, 1.1 * (1.0 - age), far), reached);
    g.size = 1.6;
  } else {
    float u = fract(a.x + uOrbitTime * 0.018);
    float strand = floor(a.y * 8.0);
    float dust = step(0.86, b.x);
    float th = u * 17.0 + strand * TURN / 8.0 + uOrbitTime * 1.1;
    float r = (9.0 + 5.0 * sin(u * 11.0 - uOrbitTime * 1.3)) * (1.0 + dust * 5.0 * a.w) * girth;
    g.pos = processCurve(u * 4.0) + vec3(cos(th) * r, spread(a.z) * 4.0, sin(th) * r) +
      (a.wzy - 0.5) * 2.0 * girth;
    float lit = 1.0 - smoothstep(uProgress - 0.02, uProgress + 0.08, u * 4.0);
    g.white = mix(0.3, 1.0, lit);
    g.blue = lit * mix(0.35, 1.0, step(4.0, strand));
    g.alpha = mix(0.075, 0.24, lit) * mix(1.0, 0.35, dust) * (0.6 + 0.4 * sin(th));
    g.size = 1.4;
  }
  return g;
}

// The trail between the services and the process (P5.UP.17): a thin rope in the page margin, beside
// the sections that have no shape of their own. The particles are fixed to the page and drift down
// it, but only the part around the screen has any, so its density does not depend on the length of
// the page. It ends at the first step, where the process path starts.
Grain pageTrail(vec4 a, vec4 b) {
  float span = 1.6 * uOrbitSize.y;
  float y = mod(a.x * span + uTrail.y + 46.0 * uOrbitTime, span) - 0.3 * uOrbitSize.y;
  float along = y - uTrail.y;
  float left = uNodes[0].y - y;
  // From under the service sign into the lane, and out of it to the first step (smoothsteps with
  // their slope, which is cheaper to compile than three points of the curve).
  vec2 way = vec2(uTrail.x - uFrames[2].x, uNodes[0].x - uTrail.x);
  vec2 turn = clamp(vec2(along / uTrail.z, 1.0 - left / uTrail.w), 0.0, 1.0);
  float x = uFrames[2].x + dot(way, turn * turn * (3.0 - 2.0 * turn));
  float slope = dot(way / uTrail.zw, 6.0 * turn * (1.0 - turn));
  float stretch = length(vec2(slope, 1.0));
  // Room to the side of the screen; the rope is thinner in the narrow margin of a phone.
  float girth = min(0.5 * min(uTrail.x, uOrbitSize.x - uTrail.x), 11.0);
  float strand = floor(a.y * 5.0);
  float dust = step(0.86, b.x);
  float th = along * 0.011 + strand * TURN / 5.0;
  float r = girth * (0.62 + 0.3 * sin(along * 0.0063 + strand)) * (1.0 + dust * a.w);
  vec2 off = vec2(cos(th) * r, 0.0) + (a.wz - 0.5) * 1.6;
  // Lights that run ahead of the particles, one strand after the other.
  float light = pow(0.5 + 0.5 * sin(along * 0.009 - uOrbitTime * 1.5 + strand * 2.4), 14.0) *
    (1.0 - dust);
  Grain g;
  g.pos = onPage(vec2(x, y + off.y) + off.x * vec2(1.0, -slope) / stretch) +
    vec3(0.0, 0.0, sin(th) * r);
  g.white = mix(0.45 + 0.4 * b.w, 1.0, light);
  g.blue = mix(step(3.0, strand), 0.6, light);
  // A bend spreads the same particles over a longer way.
  g.alpha = (mix(0.19, 0.1, dust) * (0.65 + 0.35 * sin(th)) + 0.42 * light) * min(stretch, 3.0) *
    smoothstep(-40.0, 40.0, along) * smoothstep(-6.0, 6.0, left);
  g.size = 1.4 + 0.5 * light;
  g.tint = vec4(0.0);
  return g;
}

// The edge of the last button (P1.FX.26), drawn by particles that circle it. The button is a pill
// on top of the canvas, so only what lies outside its edge is seen.
Grain buttonRing(vec4 a) {
  float cap = uButton.w;
  float side = max(uButton.z - cap, 0.0);
  float arc = 0.5 * TURN * cap;
  float around = 4.0 * side + 2.0 * arc;
  float s = fract(a.x + uOrbitTime * 0.1);
  float d = s * around;
  float r = cap + uButtonGap + 24.0 * pow(a.y, 4.0) + 0.8 * sin(3.0 * TURN * a.x + 2.0 * uOrbitTime);
  // Clockwise from the left end of the top edge; the second half mirrors the first.
  float back = step(0.5 * around, d);
  d -= back * 0.5 * around;
  float angle = max(d - 2.0 * side, 0.0) / cap;
  vec2 v = d < 2.0 * side ? vec2(d - side, r) : vec2(side + sin(angle) * r, cos(angle) * r);
  float glint = pow(0.5 + 0.5 * sin(2.0 * TURN * s - 2.4 * uOrbitTime), 5.0);
  Grain g;
  g.pos = onPage(uButton.xy) + vec3(v * (1.0 - 2.0 * back), 0.0);
  g.white = 1.0;
  g.blue = 1.0 - 0.8 * glint;
  g.alpha = (0.1 + 0.42 * glint) * (1.0 - 0.7 * a.y);
  g.size = 1.6;
  g.tint = vec4(0.0);
  return g;
}

Grain contactRing(vec4 a, vec4 b) {
  vec4 box = uFrames[4];
  float r = 0.62 * box.w;
  float stretch = min(0.5 * box.z, 0.9 * box.w) / r;
  Grain g = diskRing(a, b, onPage(box.xy), 0.94 * r, 1.22 * r, 1.0, 0.05, stretch, 0.4);
  g.alpha *= 0.85;
  if (uGather > 0.0 && b.y < BUTTON_SHARE) {
    Grain edge = buttonRing(a);
    float e = smoothstep(0.0, 1.0, clamp((uGather - 0.4 * a.w) / 0.6, 0.0, 1.0));
    float mid = sin(0.5 * TURN * e);
    vec3 way = edge.pos - g.pos;
    // They fall in along a curve, like the changes between the sections.
    g.pos += way * e + vec3(-way.y, way.x, 0.0) * 0.3 * mid;
    g.white = mix(g.white, edge.white, e);
    g.blue = mix(g.blue, edge.blue, e);
    g.alpha = mix(g.alpha, edge.alpha, e);
    g.size = mix(g.size, edge.size, e);
  }
  return g;
}

// The ring under the client logos (P1.HOME.04), flat on the page so it runs exactly where CSS moves
// them. Part of it is a tail of dust behind every logo; the light stops short of the logos.
Grain clientRing(vec4 a, vec4 b) {
  float tail = step(b.y, 0.5);
  float gap = TURN / uClientWay.y;
  float back = a.x * sqrt(a.x);
  float th = mix(TURN * a.x + uOrbitTime * 0.06,
    uClientWay.x + (floor(b.z * uClientWay.y) - 1.25 * back) * gap, tail);
  float near = 0.5 + 0.5 * sin(th);
  float lane = floor(a.y * 9.0) / 9.0 - 0.45 + spread(a.z) * 0.05;
  float across = mix(lane * 0.2, spread(a.y) * mix(0.02, 0.3, back), tail) +
    0.012 * sin(3.0 * th - uOrbitTime * 0.5) + step(0.93, b.x) * (a.w - 0.5) * 0.3;
  // The near side is wider, like a disk seen from above.
  across *= mix(0.45, 1.5, near);
  vec2 way = vec2(cos(th), sin(th)) * uClients.zw;
  // Px along the ring to the nearest logo.
  float beside = abs(fract((th - uClientWay.x) / gap + 0.5) - 0.5) * gap *
    length(vec2(way.y * uClients.z / uClients.w, way.x * uClients.w / uClients.z));
  float room = uClientWay.z * mix(0.5, 1.3, near);
  Grain g;
  g.pos = onPage(uClients.xy) + vec3(way.x, -way.y, 0.0) * (1.0 + across);
  g.white = mix(0.4 + 0.6 * b.w, 1.0, tail);
  g.blue = mix(0.3, smoothstep(0.0, 0.45, back), tail);
  g.alpha = mix(0.42, 0.8 * pow(1.0 - back, 1.5), tail) * mix(0.35, 1.2, near) *
    smoothstep(0.7 * room, 1.3 * room, beside);
  g.size = mix(1.1, 1.9, near);
  g.tint = vec4(0.0);
  return g;
}

Grain orbitShape(int section, vec4 a, vec4 b) {
  Grain g;
  // Particles that are in the trail in both sections do not move when one takes over.
  bool trail = section == 7 || (section == 3 && b.y > 1.0 - TRAIL_SHARE);
  if (trail) g = pageTrail(a, b);
  else if (section == 0) g = heroStream(a, b);
  else if (section == 1) g = workRing(a, b);
  else if (section == 2) g = serviceSign(a, b);
  else if (section == 3) {
    g = processPath(a, vec4(b.x, b.y / (1.0 - TRAIL_SHARE), b.zw));
    // Fewer particles, the same light.
    g.alpha /= 1.0 - TRAIL_SHARE;
  }
  else if (section == 4) g = contactRing(a, b);
  else if (section == 5) g = flightTunnel(a, b);
  else g = clientRing(a, b);
  return g;
}

// How much of the vortex is at a section.
float atSection(int section) {
  return uFrom == section ? 1.0 - uMix : (uTo == section ? uMix : 0.0);
}

// The shapes of the other pages and how they come apart (page-shapes.glsl). They are a program of
// their own (PAGE_SHAPE): both sets together would take the graphics driver twice as long to compile.
Grain pageShape(int shape, vec4 a, vec4 b);
void scatterGrain(inout Grain g, vec4 a, vec4 b);

void applyOrbit(vec2 id, float life, float pixelRatio, inout float white, inout float accent, inout float alpha) {
  vec4 a = orbitHash(id + 3.7);
  vec4 b = orbitHash(id.yx + 71.9);
#ifdef PAGE_SHAPE
  Grain g = pageShape(uFrom, a, b);
  if (uScatter > 0.0) scatterGrain(g, a, b);
#else
  Grain g = orbitShape(uFrom, a, b);
  if (uMix > 0.0) {
    Grain next = orbitShape(uTo, a, b);
    float wait = LANE_DELAY * a.y + GRAIN_DELAY * b.w * b.w;
    float e = smoothstep(0.0, 1.0, (uMix - wait) / (1.0 - LANE_DELAY - GRAIN_DELAY));
    float mid = sin(0.5 * TURN * e);
    vec3 way = next.pos - g.pos;
    float len = length(way) + 1.0;
    // Everything swings to the same side of its own way, and a little towards the viewer.
    vec3 side = normalize(vec3(-way.y, way.x, 0.35 * len));
    vec3 pos = mix(g.pos, next.pos, e);
    mid *= mix(1.0, TRAIL_SWING, step(6.5, float(max(uFrom, uTo))));
    pos += side * mid * min(0.34 * len, 0.24 * uOrbitSize.y) * (0.85 + 0.25 * a.y);
    pos += mid * 0.045 * uOrbitSize.y * vec3(sin(pos.y * 0.011 + uOrbitTime * 1.3),
      cos(pos.x * 0.01 - uOrbitTime), sin(pos.x * 0.012 + uOrbitTime));
    g.pos = pos;
    g.white = mix(g.white, next.white, e);
    g.blue = mix(g.blue, next.blue, e);
    g.alpha = mix(g.alpha, next.alpha, e) * (1.0 + 0.8 * mid);
    g.size = mix(g.size, next.size, e);
    g.tint = mix(g.tint, next.tint, e);
  }
#endif

  // CSS px → world: the camera looks down −z at the page's plane through the origin.
  float cameraZ = cameraPosition.z;
  float cameraPx = 0.5 * uOrbitSize.y * projectionMatrix[1][1];
  vec4 clip = projectionMatrix * viewMatrix * vec4(g.pos * cameraZ / cameraPx, 1.0);
  // View depth against the page's: 1 on the page, below 1 closer to the viewer.
  float range = max(1.0 - g.pos.z / cameraPx, 0.05);

  vec2 px = (clip.xy / max(clip.w, 0.001) * vec2(0.5, -0.5) + 0.5) * uOrbitSize;
  vec2 offset = px - uOrbitMouse.xy;
#ifdef PAGE_SHAPE
  // Nor does a drawing; on the low tier it does not move at all.
  float still = mix(0.7, 1.0, uCalm);
#else
  // The process path never opens under the mouse, because it has to lead to the steps. Neither does
  // the ring around the button, where the mouse is on its way to a click.
  float still = atSection(3);
  // A sign gives way only a little, or its straight lines would bend out of shape. So does the
  // trail, which has text beside it.
  still = max(still, 0.75 * (atSection(2) + atSection(7)));
  still = max(still, uGather * step(b.y, BUTTON_SHARE));
#endif
  float push = uOrbitMouse.z * exp(-dot(offset, offset) / 11200.0) * (1.0 - still);
  vec2 shift = push * (offset + vec2(offset.y, -offset.x)) * 0.64;
  clip.xy += shift / uOrbitSize * vec2(2.0, -2.0) * clip.w;

  // Closer particles are larger and softer, farther ones smaller and darker. A larger dot spreads
  // the same light over its area.
  float blur = clamp((1.0 - range) * 2.0 - 0.3, 0.0, 1.0) * (0.35 + 1.5 * b.w * b.w);
  // Tiers with fewer particles also draw them a little larger.
  float size = (g.size * min(pow(range, -1.4), NEAREST) + 3.0 * blur) * pow(uOrbitGain, 0.35);
  float energy = min(g.size * g.size / (size * size) * pow(uOrbitGain, 0.7), 1.0);
  float shade = clamp(pow(range, -2.6), 0.3, 1.0);
  float glow = g.alpha * energy * (1.0 + 1.6 * min(blur, 1.0)) * shade;
  glow *= smoothstep(0.06, 0.25, range) * (1.0 + push);

  gl_Position = mix(gl_Position, clip, uOrbit);
  gl_PointSize = mix(gl_PointSize, max(size * pixelRatio, 1.0), uOrbit);
  white = mix(white, g.white, uOrbit);
  accent = mix(accent, g.blue, uOrbit);
  alpha = mix(alpha, life * glow * uOrbitGain, uOrbit);
#ifndef PAGE_SHAPE
  // During a jump the tunnel can still be in front of the panel. Protect the centre even
  // from those nearer particles, using the final position after the pointer displacement.
  if (uPictures > 0.5) {
    vec2 screen = 0.5 * uOrbitSize * gl_Position.xy / max(gl_Position.w, 0.001);
    vec2 distanceToCenter = abs(screen - uPicturePanel[3].xy) / uPictureSize;
    alpha *= smoothstep(0.39, 0.49, max(distanceToCenter.x, distanceToCenter.y));
  }
#endif
  vSoft = clamp(blur, 0.0, 1.0) * uOrbit;
  vTint = g.tint * uOrbit;
}
