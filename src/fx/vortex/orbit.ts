// Home uses the existing draw pass (P1.FX.22). This module reads where the sections are; the vertex
// shader (home-orbit.glsl) places the particles around them in CSS px and projects them with the FX
// camera, so the ring shares its depth with the hero head (P1.FX.23).
// The same pass draws the shape of any other page (P5.UP.15, src/fx/shapes): one box, one shape and
// how much of it is dust. A page without a shape has no particles, except during a page transition.
import { Vector2, Vector3, Vector4 } from 'three';

import type { PointerSnapshot } from '../core/input';
import type { FrameInfo } from '../core/loop';
import type { StageBox } from '../flight/stage';
import { createPictureMorph } from '../pictures/morph';
import {
  PAGE_SHAPES,
  parsePageShape,
  SHAPE_ANCHOR_ATTRIBUTE,
  type PageShapeName,
} from '../shapes/anchor';
import { createPageLogo } from '../shapes/logo';
import { createPageShapeMotion, shapeScatter } from '../shapes/page-shape';
import type { VortexParticles } from './particles';
import type { ViewportSize } from './shields';

const SECTIONS = ['hero', 'work', 'services', 'process', 'contact'] as const;
const WORK = SECTIONS.indexOf('work');
const SERVICES = SECTIONS.indexOf('services');
const PROCESS = SECTIONS.indexOf('process');
/** The flight between the hero and the work (P1.FX.24); a shape of its own, without an anchor. */
const FLIGHT = SECTIONS.length;
/** The ring of client logos between the hero and the flight (P1.HOME.04). */
const CLIENTS = FLIGHT + 1;
/** The trail beside Estimate, Testimonials and About, from the service sign to the process path. */
const TRAIL = CLIENTS + 1;
// Keep the same indices as orbitShape in home-orbit.glsl.
const INTENSITY = {
  hero: 0.75,
  work: 0.85,
  services: 0.65,
  process: 0.55,
  contact: 0.8,
  flight: 0.7,
  clients: 0.6,
  trail: 0.3,
} as const;
const GAINS = [
  ...SECTIONS.map((name) => INTENSITY[name]),
  INTENSITY.flight,
  INTENSITY.clients,
  INTENSITY.trail,
];
const PAGE_SHAPE_GAIN: Readonly<Record<PageShapeName, number>> = {
  head: INTENSITY.hero,
  windows: 0.8,
  layers: 0.8,
  path: 0.9,
  bars: 0.8,
  calendar: 0.8,
  logo: 0.8,
  vortex: 1,
};
/** On a page without a shape the vortex of a page transition is at full brightness from here on. */
const TRANSITION_FULL = 0.5;
/** Shapes move this much slower on the low tier. */
const CALM_SPEED = 0.35;
const MOBILE_WIDTH = 375;
const TABLET_WIDTH = 768;
const MOBILE_GAIN = 0.8;
const STEPS = 5;
/** How fast values follow the page (1/s), independent of the frame rate. */
const FOLLOW = 9;
/** The light on the process path takes its time, so the eye can follow it to the active step. */
const LIGHT_FOLLOW = 4.5;
/** Below this distance a followed value lands on its target, so the light rests on the step. */
const SNAP = 0.001;
const CROSSOVER = 0.3;
const CONTACT = SECTIONS.indexOf('contact');
/** Part of the last ring gathers around the button once the vortex has come this close to it... */
const GATHER_FROM = 0.95;
/** ...and takes this long (s), also on the way back. */
const GATHER_S = 1.6;
/** Px between the button's edge and the ring; with keyboard focus the ring clears the outline. */
const BUTTON_GAP = 2;
const FOCUS_GAP = 10;

/**
 * The flight in shares of the viewport height: the ring opens into a tunnel while the top of the
 * work section moves between the OPEN lines, and closes into the work ring while the bottom of the
 * stage (where the project rows start) moves between the CLOSE lines. The stage is short, so the
 * lines leave just enough scroll between them for the tunnel to open fully before it closes.
 */
export const FLIGHT_LINES = {
  OPEN_FROM: 0.9,
  OPEN_TO: 0.55,
  CLOSE_FROM: 0.85,
  CLOSE_TO: 0.5,
} as const;
/**
 * The sign of the services comes apart into the trail while its bottom edge moves between these
 * shares of the viewport height: it is whole for as long as all of it is on screen.
 */
const TRAIL_FROM = 0.42;
const TRAIL_TO = 0.05;
/** Px from the content to the middle of the trail; a narrower margin is halved instead. */
const TRAIL_GAP = 40;
/** The trail turns into its lane and out of it over this share of the way to the side... */
const TRAIL_BEND = 0.5;
/** ...and never more sharply than over this many px. */
const TRAIL_MIN_BEND = 48;
/** The process steps stand in a column of their own when they start this far into the page. */
const COLUMN_START = 1 / 3;
/** The tunnel stops moving with the scroll this many screens in; it is long closed by then. */
const MAX_FLIGHT = 4;

const between = (value: number, from: number, to: number): number =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

/** Sections passed during the flight: 0 = the hero, 1 = in the tunnel, 2 = at the work. */
export function flightProgress(sectionTop: number, stageBottom: number, height: number): number {
  const screen = Math.max(1, height);
  const { OPEN_FROM, OPEN_TO, CLOSE_FROM, CLOSE_TO } = FLIGHT_LINES;
  return (
    between(sectionTop / screen, OPEN_FROM, OPEN_TO) +
    between(stageBottom / screen, CLOSE_FROM, CLOSE_TO)
  );
}

/** 0 while a section is still below the middle of the viewport, 1 once it has taken over. */
export function sectionProgress(top: number, height: number): number {
  const t = (0.5 + CROSSOVER - top / Math.max(1, height)) / (2 * CROSSOVER);
  return Math.min(1, Math.max(0, t));
}

/**
 * X of the trail (P5.UP.17): the middle of the page margin on the side of the process steps, so it
 * passes the text instead of crossing it.
 */
export function trailLane(steps: { left: number; right: number }, width: number): number {
  if (steps.left > width * COLUMN_START)
    return steps.right + Math.min((width - steps.right) / 2, TRAIL_GAP);
  return steps.left - Math.min(steps.left / 2, TRAIL_GAP);
}

/** Height of a bend that takes the trail `way` px to the side, at most `room`. */
export function trailBend(way: number, room = Infinity): number {
  return Math.min(Math.max(Math.abs(way) * TRAIL_BEND, TRAIL_MIN_BEND), Math.max(room, 1));
}

/**
 * The two sections on screen and the way between them (0..1). `position` counts the sections passed
 * (1.25 = a quarter of the way from the second to the third), `present` lists the ones on the page.
 */
export function orbitLeg(
  position: number,
  present: readonly number[],
): { from: number; to: number; mix: number } {
  const last = Math.max(present.length - 1, 0);
  const at = Math.min(Math.max(position, 0), last);
  const leg = Math.floor(at);
  const from = present[leg] ?? 0;
  return { from, to: present[leg + 1] ?? from, mix: at - leg };
}

function follow(value: number, target: number, rate: number, delta: number): number {
  const next = value + (target - value) * (1 - Math.exp(-rate * delta));
  return Math.abs(target - next) < SNAP ? target : next;
}

export function createOrbit(
  pointer: PointerSnapshot,
  /** The flight's stage on screen; null while the page has no flight. */
  flightBox: () => StageBox | null = () => null,
  onError?: (error: unknown) => void,
) {
  const frames = SECTIONS.map(() => new Vector4());
  const nodes = Array.from({ length: STEPS }, () => new Vector2());
  // The same rules as for the project pictures: a change that has begun also ends.
  const sign = createPictureMorph();
  const logo = createPageLogo(onError);
  const uniforms = {
    uOrbit: { value: 0 },
    uOrbitTime: { value: 0 },
    uOrbitSize: { value: new Vector2() },
    uOrbitMouse: { value: new Vector3() },
    // Set by the particles, which know how many there are (orbitGain in particles.ts).
    uOrbitGain: { value: 1 },
    uFrames: { value: frames },
    uFrom: { value: 0 },
    uTo: { value: 0 },
    uMix: { value: 0 },
    uNodes: { value: nodes },
    uProgress: { value: 0 },
    uSignFrom: { value: 0 },
    uSignTo: { value: 0 },
    uSignMix: { value: 0 },
    uButton: { value: new Vector4() },
    uButtonGap: { value: BUTTON_GAP },
    uGather: { value: 0 },
    uProject: { value: 0 },
    uFlight: { value: 0 },
    uClients: { value: new Vector4(0, 0, 1, 1) },
    uClientWay: { value: new Vector3(0, 1, 0) },
    uTrail: { value: new Vector4(0, 0, 1, 1) },
    uScatter: { value: 0 },
    uCalm: { value: 0 },
    ...logo.uniforms,
  };
  function readPage() {
    const button = document.querySelector('[data-orbit="contact"] [data-magnetic]');
    const clients = document.querySelector('[data-orbit="clients"]');
    const anchors = SECTIONS.map((id) => document.querySelector(`[data-orbit="${id}"]`));
    const shapeAnchor = document.querySelector(`[${SHAPE_ANCHOR_ATTRIBUTE}]`);
    return {
      body: document.body,
      anchors,
      shapeAnchor,
      sections: anchors.map((a) => a?.closest('section')),
      clients,
      clientSection: clients?.closest('section'),
      logos: [...(clients?.querySelectorAll('[data-client]') ?? [])],
      steps: [...document.querySelectorAll('[data-process-steps] i')],
      services: [...document.querySelectorAll('[data-services] [data-service]')],
      projects: [...document.querySelectorAll('[data-selected-work] a')],
      button,
      // The part that leans towards the mouse (magnetic.ts); the button itself stays put.
      label: button?.querySelector('[data-magnetic-inner]'),
    };
  }
  let page = readPage();
  // Sections passed so far; null until the first frame on a page, which starts in place.
  let position: number | null = null;
  let flying = false;
  let intensity = 1;
  let brightness = 1;
  let calm = false;
  const shapeMotion = createPageShapeMotion();
  /** No shape: the particles only show as the vortex of a page transition. */
  function updateBare(attract: number) {
    uniforms.uOrbit.value = 0;
    brightness = Math.min(attract / TRANSITION_FULL, 1);
  }
  /** The shape of a page that is not Home, if it has one. */
  function updateShape(delta: number, attract: number) {
    const { shapeAnchor } = page;
    const name = parsePageShape(shapeAnchor?.getAttribute(SHAPE_ANCHOR_ATTRIBUTE));
    if (!shapeAnchor || !name) {
      updateBare(attract);
      return;
    }
    if (name === 'vortex') {
      uniforms.uOrbit.value = 0;
      brightness = 1;
      return;
    }
    if (name === 'logo' && !logo.read(shapeAnchor)) {
      // It forms from the start once it has been read.
      updateBare(attract);
      return;
    }
    const box = shapeAnchor.getBoundingClientRect();
    frames[0]?.set(box.left + box.width / 2, box.top + box.height / 2, box.width, box.height);
    const { scrollY } = window;
    const scatter = shapeMotion.step(shapeScatter(scrollY, box.bottom + scrollY), delta);
    uniforms.uScatter.value = scatter;
    uniforms.uCalm.value = Number(calm);
    uniforms.uFrom.value = PAGE_SHAPES.indexOf(name);
    uniforms.uOrbit.value = 1 - attract;
    const gone = scatter >= 1 && attract <= 0;
    brightness = gone ? 0 : 1 + (PAGE_SHAPE_GAIN[name] - 1) * (1 - attract);
  }
  /** Reads the ring from its first logo, which CSS moves (Clients.astro), so both stay together. */
  function updateClients(ring: Element) {
    const [first] = page.logos;
    const inner = first?.firstElementChild;
    if (!first || !inner) return;
    const box = ring.getBoundingClientRect();
    const place = first.getBoundingClientRect();
    const logo = inner.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radiusX = Math.max((box.width - place.width) / 2, 1);
    const radiusY = Math.max((box.height - place.height) / 2, 1);
    uniforms.uClients.value.set(x, y, radiusX, radiusY);
    const phase = Math.atan2(
      (logo.top + logo.height / 2 - y) / radiusY,
      (place.left + place.width / 2 - x) / radiusX,
    );
    uniforms.uClientWay.value.set(phase, page.logos.length, place.width / 2);
  }
  /** Reads the way from the sign of the services, down the page margin, to the first process step. */
  function updateTrail(steps: DOMRect, sectionTop: number, signBottom: number, width: number) {
    const first = page.steps[0]?.getBoundingClientRect() ?? steps;
    nodes[0]?.set(first.left + first.width / 2, first.top + first.height / 2);
    const lane = trailLane({ left: steps.left, right: steps.left + steps.width }, width);
    const y = first.top + first.height / 2;
    uniforms.uTrail.value.set(
      lane,
      signBottom,
      trailBend(lane - (frames[SERVICES]?.x ?? lane)),
      // The last bend stays below the section before it.
      trailBend(lane - first.left - first.width / 2, y - sectionTop),
    );
  }
  /** Follow the magnetic label while the contact ring is in use. */
  function updateButton(delta: number, height: number, arrived: boolean) {
    const { button, label } = page;
    let near = false;
    if (button) {
      const box = button.getBoundingClientRect();
      const lean = label?.getBoundingClientRect() ?? box;
      uniforms.uButton.value.set(
        lean.left + lean.width / 2,
        lean.top + lean.height / 2,
        box.width / 2,
        box.height / 2,
      );
      near = arrived && box.top > 0 && box.bottom < height;
      const gap = button.matches(':focus-visible') ? FOCUS_GAP : BUTTON_GAP;
      uniforms.uButtonGap.value = follow(uniforms.uButtonGap.value, gap, FOLLOW, delta);
    }
    const gather = uniforms.uGather.value + ((near ? 1 : -1) * delta) / GATHER_S;
    uniforms.uGather.value = Math.min(1, Math.max(0, gather));
  }
  function readFrame(i: number, anchor: Element) {
    const box = anchor.getBoundingClientRect();
    frames[i]?.set(box.left + box.width / 2, box.top + box.height / 2, box.width, box.height);
    return box;
  }

  function update(
    { delta }: FrameInfo,
    { width, height }: ViewportSize,
    scroll: number,
    attract: number,
    use: VortexParticles['use'] = () => true,
  ) {
    if (page.body !== document.body) {
      // A case study can be followed by a page that never calls logo.read().
      logo.dispose();
      page = readPage();
      position = null;
      shapeMotion.reset();
    }
    const home = Boolean(page.anchors[0]);
    const blend = 1 - Math.exp(-FOLLOW * delta);
    uniforms.uOrbitTime.value += delta * (1 + scroll * 2) * (calm && !home ? CALM_SPEED : 1);
    uniforms.uOrbitSize.value.set(width, height);
    const mouse = uniforms.uOrbitMouse.value;
    if (pointer.present) {
      const lag = mouse.z < 0.01 ? 1 : blend;
      mouse.x += (((1 + pointer.ndcX) * width) / 2 - mouse.x) * lag;
      mouse.y += (((1 - pointer.ndcY) * height) / 2 - mouse.y) * lag;
    }
    mouse.z += (Number(pointer.present) - mouse.z) * blend;
    if (!use(home ? 'home' : 'page')) {
      // The shapes of this page still compile; they come in from the dark once they can be drawn.
      updateBare(attract);
      intensity = 0;
      return;
    }
    if (!home) {
      updateShape(delta, attract);
      return;
    }
    uniforms.uOrbit.value = 1 - attract;
    // A page without projects has no Work section; the ring then goes straight to Services.
    const present: number[] = [];
    let target = 0;
    let signBottom: number | null = null;
    let processTop = 0;
    let reading = 0;
    const stage = flightBox();
    page.sections.forEach((section, i) => {
      const anchor = page.anchors[i];
      if (!section || !anchor) return;
      const top = i === 0 ? 0 : section.getBoundingClientRect().top;
      // Only the service anchor itself affects scroll progress, even when off screen.
      if (i === SERVICES) {
        const box = readFrame(i, anchor);
        signBottom = box.height > 0 ? box.top + box.height : top;
      }
      if (i === PROCESS && signBottom !== null) {
        processTop = top;
        const started = 1 - between(signBottom / height, TRAIL_TO, TRAIL_FROM);
        reading = started - sectionProgress(top, height);
        target += started;
        present.push(TRAIL);
      }
      if (i === WORK && stage) {
        target += flightProgress(top, stage.bottom, height);
        present.push(FLIGHT);
        // The tunnel moves with the page, so scrolling back flies backwards.
        const flown = Math.min(Math.max(1 - top / height, 0), MAX_FLIGHT);
        uniforms.uFlight.value =
          position === null ? flown : follow(uniforms.uFlight.value, flown, FOLLOW, delta);
      } else if (present.length > 0) target += sectionProgress(top, height);
      present.push(i);
      if (i === 0 && page.clients && page.clientSection) {
        target += sectionProgress(page.clientSection.getBoundingClientRect().top, height);
        present.push(CLIENTS);
      }
    });
    // The flight is one more section on the way: keep the place on screen when it comes or goes.
    if (flying !== Boolean(stage)) {
      flying = Boolean(stage);
      const before = present.includes(CLIENTS) ? 2 : 1;
      if (position !== null && position >= before) position += flying ? 1 : -1;
    }
    // A jump (End, an anchor link) travels through the sections instead of teleporting.
    const initial = position === null;
    position = position === null ? target : follow(position, target, FOLLOW, delta);
    const leg = orbitLeg(position, present);
    const from = GAINS[leg.from] ?? 1;
    const to = GAINS[leg.to] ?? from;
    const mix = leg.mix * leg.mix * (3 - 2 * leg.mix);
    const scale = MOBILE_GAIN + (1 - MOBILE_GAIN) * between(width, MOBILE_WIDTH, TABLET_WIDTH);
    const shape = from + (to - from) * mix;
    // From where the page is, not from where the particles are: a jump to text dims them at once.
    const goal = (shape + (INTENSITY.trail - shape) * reading) * scale;
    intensity = initial && intensity > 0 ? goal : follow(intensity, goal, FOLLOW, delta);
    // Give the shared page transition its normal brightness as the orbit collapses.
    brightness = 1 + (intensity - 1) * uniforms.uOrbit.value;
    uniforms.uFrom.value = leg.from;
    uniforms.uTo.value = leg.to;
    uniforms.uMix.value = leg.mix;
    // Match orbitShape in home-orbit.glsl: the second shape is sampled only during a mix.
    // Use the eased leg so a jump and a reversal still measure every intermediate shape.
    const active = (id: number) => leg.from === id || (leg.mix > 0 && leg.to === id);
    if (active(CLIENTS) && page.clients) updateClients(page.clients);
    const process = active(PROCESS);
    const trail = process || active(TRAIL);
    page.anchors.forEach((anchor, i) => {
      if (!anchor || i === SERVICES) return;
      if (i === PROCESS && trail && signBottom !== null) {
        updateTrail(readFrame(i, anchor), processTop, signBottom, width);
      } else if (active(i)) readFrame(i, anchor);
    });
    page.steps.forEach((marker, i) => {
      // The trail already measured the first node. Keep the light's easing alive off screen.
      if (process && (i > 0 || signBottom === null)) {
        const box = marker.getBoundingClientRect();
        nodes[i]?.set(box.left + box.width / 2, box.top + box.height / 2);
      }
      if (marker.parentElement?.hasAttribute('aria-current'))
        uniforms.uProgress.value = follow(uniforms.uProgress.value, i, LIGHT_FOLLOW, delta);
    });
    // Until the visitor picks a service the last sign stays.
    const open = page.services.findIndex((s) => s.hasAttribute('data-active'));
    sign.update(delta, open < 0 ? sign.to : open, true);
    uniforms.uSignFrom.value = sign.from;
    uniforms.uSignTo.value = sign.to;
    uniforms.uSignMix.value = sign.change;
    const last = present.indexOf(CONTACT);
    if (active(CONTACT) || uniforms.uGather.value > 0)
      updateButton(delta, height, last > 0 && position > last - 1 + GATHER_FROM);
    const selected = page.projects.findIndex((a) => a.hasAttribute('data-active'));
    uniforms.uProject.value += (selected - uniforms.uProject.value) * blend;
  }
  /** How much of the vortex is at the work section: 1 = all of it, 0 = none. */
  function workShare(): number {
    const { uFrom, uTo, uMix } = uniforms;
    if (uFrom.value === WORK) return uTo.value === WORK ? 1 : 1 - uMix.value;
    return uTo.value === WORK ? uMix.value : 0;
  }
  /** True while most of the vortex is the tunnel, which stands still on the screen. */
  function inFlight(): boolean {
    const { uOrbit, uFrom, uTo, uMix } = uniforms;
    return uOrbit.value > 0 && (uMix.value < 0.5 ? uFrom : uTo).value === FLIGHT;
  }
  return {
    uniforms,
    update,
    workShare,
    inFlight,
    /** Brightness of the particles; 0 = there is nothing to draw. */
    intensity: () => brightness,
    /** The low tier: shapes stay almost still and fade instead of flying apart. */
    setCalm: (next: boolean) => {
      calm = next;
    },
    dispose: () => {
      logo.dispose();
    },
  };
}
