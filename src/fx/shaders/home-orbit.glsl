// Home Orbit (P1.FX.22, depth since P1.FX.23). Every particle keeps its identity (two sets of
// random numbers) across the Home sections. Each section is a pure function of identity and time,
// in CSS px around the middle of the viewport: x right, y up, z towards the viewer, with the page
// at z = 0. The FX camera projects them, so a ring passes behind the hero head through the head's
// own depth shell (face-occluder) and in front of its shoulders.
//
// Between two sections every lane of a ring leaves a little after the previous one, and all of them
// swing to the same side on the way, so the change reads as one turn of the vortex. Blending the
// positions of all sections at once (P1.FX.22) pulled the particles through one point.
//
// Uniforms: uOrbit (1 = Orbit, 0 = the simulation, for a route transition), uOrbitTime,
//           uOrbitSize (viewport, CSS px), uOrbitMouse (px, z = strength), uOrbitGain (brightness
//           for tiers with fewer particles), uFrames (centre and size of each section's anchor,
//           CSS px), uFrom, uTo, uMix (the two sections on screen and the way between them),
//           uNodes (process markers, CSS px), uProgress (0..4, where the light is), uSymbols (open
//           service), uProject (selected project), uFlight (screens scrolled since the hero, moves
//           the tunnel of the flight). The project pictures (P1.FX.25, src/fx/pictures): uPictures
//           (1 = drawn on the canvas), uPictureA, uPictureB, uPictureChange, uPictureShown (see
//           project-picture.frag.glsl), uPicturePanel (plane px → page px), uPictureSize (px).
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
uniform float uSymbols[6];
uniform float uProject;
uniform float uFlight;
uniform float uPictures;
uniform float uPictureShown;
uniform float uPictureChange;
uniform vec2 uPictureSize;
uniform mat4 uPicturePanel;
uniform sampler2D uPictureA;
uniform sampler2D uPictureB;

varying float vSoft;
// A colour of its own instead of white, grey and blue: rgb premultiplied by a.
varying vec4 vTint;

const float TURN = 6.2831853;
const float LANES = 20.0;
// Share of the change that the last lane waits, and the extra random wait of single particles.
const float LANE_DELAY = 0.3;
const float GRAIN_DELAY = 0.1;
// Most a particle may grow on its way past the viewer (only the flight comes that close).
const float NEAREST = 5.0;
// Share of the particles that build the project picture; the others stay in the ring around it.
const float PICTURE_SHARE = 0.5;
// The points are a few px wide, so they read a smaller copy of the picture (its third mip level).
const float PICTURE_LOD = 2.0;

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

vec2 serviceShape(float f, float strand, float layer, vec2 circle) {
  // Three rotating planes, a globe, a play button, a waveform, a lens and a spark.
  float yaw = 0.28*sin(uOrbitTime*0.6);
  vec2 diamond = abs(fract(f+vec2(0.0,0.25))*4.0-2.0)-1.0;
  vec2 planes = mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*diamond;
  planes.y = planes.y*0.5+layer*0.4;
  vec2 globe = vec2(circle.x*cos(strand*0.45+uOrbitTime*0.48),circle.y);
  float lat = strand*0.26;
  if(layer==0.0) globe=vec2(circle.x*sqrt(1.0-lat*lat),lat);
  vec2 play = f<0.33 ? mix(vec2(-0.47,-0.72),vec2(-0.47,0.72),f/0.33)
    : vec2(0.85-1.32*abs(2.0*(f-0.33)/0.67-1.0),0.72-1.44*(f-0.33)/0.67);
  if(strand<0.0) play=circle*1.08;
  vec2 wave=vec2(2.0*f-1.0, strand*0.18+0.25*sin(f*TURN*1.5+uOrbitTime*1.5+strand*0.5)*sin(f*TURN*0.5));
  vec2 lens=strand<-1.0?vec2(0.28+f*0.67):circle*0.69-0.21;
  vec2 spark=circle*(0.76+0.3*cos(4.0*f*TURN))*(layer==0.0?0.45:1.0);
  return planes*uSymbols[0]+globe*uSymbols[1]+play*uSymbols[2]+wave*uSymbols[3]+lens*uSymbols[4]+spark*uSymbols[5];
}

Grain heroRing(vec4 a, vec4 b) {
  vec4 head = uFrames[0];
  // Lengths are shares of the anchor's height: the inner edge clears the ears, and its front half
  // crosses under the chin.
  vec3 center = onPage(head.xy) - vec3(0.0, 0.12 * head.w, 0.0);
  return diskRing(a, b, center, 0.47 * head.w, 0.92 * head.w, 0.42, 0.22, 1.0, 0.42);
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

// One point of the project picture (P1.FX.25). A front from left to right (the same one as in
// project-picture.frag.glsl) lifts the points off the old picture, lets them swirl and sets them down
// in the colours of the next one. Where the sharp picture stands, its points are dark.
Grain pictureGrain(vec4 a, vec4 b) {
  vec2 uv = a.xy;
  float front = 0.62 * uv.x + 0.38 * b.z;
  float e = smoothstep(0.0, 1.0, clamp((uPictureChange - 0.5 * front) / 0.5, 0.0, 1.0));
  float burst = sin(0.5 * TURN * e);
  float unit = uPictureSize.x / 608.0;
  vec3 q = vec3((uv - 0.5) * uPictureSize, 3.0);
  q.xy = orbitTurn(burst * (0.35 + 0.75 * b.w)) * q.xy * (1.0 + 0.22 * burst * a.w);
  q.z += burst * unit * (40.0 + 330.0 * a.z * a.z +
    70.0 * sin((q.x * 0.016 + q.y * 0.012) / unit + 2.0 * uOrbitTime));
  q.xy += 30.0 * unit * burst * vec2(sin(q.y * 0.022 / unit + 2.0 * uOrbitTime),
    cos(q.x * 0.018 / unit + uOrbitTime));
  float covered = smoothstep(0.05, 0.2, 1.1 * uPictureShown - 0.9 * front) *
    (1.0 - smoothstep(0.0, 0.25, burst));
  vec3 color = mix(textureLod(uPictureA, uv, PICTURE_LOD).rgb,
    textureLod(uPictureB, uv, PICTURE_LOD).rgb, step(0.5, e));
  Grain g;
  g.pos = (uPicturePanel * vec4(q, 1.0)).xyz;
  g.white = 1.0;
  g.blue = step(0.6, b.w);
  g.alpha = 1.6 * (1.0 - covered);
  g.size = (2.5 - 0.35 * burst) * sqrt(uPictureSize.x * uPictureSize.y / 231000.0);
  g.tint = vec4(color, 1.0) * (1.0 - 0.55 * burst);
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

Grain serviceSymbol(vec4 a, vec4 b) {
  vec4 box = uFrames[2];
  float strand = floor(a.y * 7.0) - 3.0;
  float phase = fract(a.x + uOrbitTime * (0.037 + strand * 0.001));
  vec2 circle = vec2(cos(phase * TURN), sin(phase * TURN));
  float wave = sin(2.0 * phase * TURN + 0.51 * uOrbitTime + 0.45 * strand);
  vec2 dust = (a.zw - 0.5) * mix(0.021, 0.25, pow(b.w, 4.0));
  vec2 shape = serviceShape(phase, strand, floor(b.z * 3.0) - 1.0, circle) + dust;
  Grain g;
  g.pos = onPage(box.xy + shape * box.w * 0.42);
  g.white = b.x;
  g.blue = float(strand < -1.0);
  g.alpha = 0.12 * (0.38 + 0.56 * wave * wave);
  g.size = 1.3 + 0.65 * b.y;
  g.tint = vec4(0.0);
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

Grain contactRing(vec4 a, vec4 b) {
  vec4 box = uFrames[4];
  float r = 0.62 * box.w;
  float stretch = min(0.5 * box.z, 0.9 * box.w) / r;
  Grain g = diskRing(a, b, onPage(box.xy), 0.94 * r, 1.22 * r, 1.0, 0.05, stretch, 0.4);
  g.alpha *= 0.85;
  return g;
}

Grain orbitShape(int section, vec4 a, vec4 b) {
  Grain g;
  if (section == 0) g = heroRing(a, b);
  else if (section == 1) g = workRing(a, b);
  else if (section == 2) g = serviceSymbol(a, b);
  else if (section == 3) g = processPath(a, b);
  else if (section == 4) g = contactRing(a, b);
  else g = flightTunnel(a, b);
  return g;
}

void applyOrbit(vec2 id, float life, float pixelRatio, float quiet, inout float white, inout float accent, inout float alpha) {
  vec4 a = orbitHash(id + 3.7);
  vec4 b = orbitHash(id.yx + 71.9);
  Grain g = orbitShape(uFrom, a, b);
  g.alpha *= uFrom == 0 ? 1.0 - quiet : 1.0;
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

  // CSS px → world: the camera looks down −z at the page's plane through the origin.
  float cameraZ = cameraPosition.z;
  float cameraPx = 0.5 * uOrbitSize.y * projectionMatrix[1][1];
  vec4 clip = projectionMatrix * viewMatrix * vec4(g.pos * cameraZ / cameraPx, 1.0);
  // View depth against the page's: 1 on the page, below 1 closer to the viewer.
  float range = max(1.0 - g.pos.z / cameraPx, 0.05);

  vec2 px = (clip.xy / max(clip.w, 0.001) * vec2(0.5, -0.5) + 0.5) * uOrbitSize;
  vec2 offset = px - uOrbitMouse.xy;
  // The process path never opens under the mouse: it has to lead to the steps.
  float still = uFrom == 3 ? 1.0 - uMix : (uTo == 3 ? uMix : 0.0);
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
  vSoft = clamp(blur, 0.0, 1.0) * uOrbit;
  vTint = g.tint * uOrbit;
}
