// Home uses the existing draw pass (P1.FX.22). This module reads where the sections are; the vertex
// shader (home-orbit.glsl) places the particles around them in CSS px and projects them with the FX
// camera, so the ring shares its depth with the hero head (P1.FX.23).
import { Vector2, Vector3, Vector4 } from 'three';

import type { PointerSnapshot } from '../core/input';
import type { FrameInfo } from '../core/loop';
import type { StageBox } from '../flight/stage';
import type { ViewportSize } from './shields';

const SECTIONS = ['hero', 'work', 'services', 'process', 'contact'] as const;
const WORK = SECTIONS.indexOf('work');
/** The flight between the hero and the work (P1.FX.24); a shape of its own, without an anchor. */
const FLIGHT = SECTIONS.length;
const STEPS = 5;
const SERVICES = 6;
/** How fast values follow the page (1/s), independent of the frame rate. */
const FOLLOW = 9;
/** The light on the process path takes its time, so the eye can follow it to the active step. */
const LIGHT_FOLLOW = 4.5;
/** Below this distance a followed value lands on its target, so the light rests on the step. */
const SNAP = 0.001;
const CROSSOVER = 0.3;

/**
 * The flight in shares of the viewport height: the ring opens into a tunnel while the top of the
 * work section moves between the OPEN lines, and closes into the work ring while the bottom of the
 * stage (where the project rows start) moves between the CLOSE lines.
 */
export const FLIGHT_LINES = {
  OPEN_FROM: 0.9,
  OPEN_TO: 0.4,
  CLOSE_FROM: 1,
  CLOSE_TO: 0.45,
} as const;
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
) {
  const frames = SECTIONS.map(() => new Vector4());
  const nodes = Array.from({ length: STEPS }, () => new Vector2());
  const symbols = new Float32Array(SERVICES);
  symbols[0] = 1;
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
    uSymbols: { value: symbols },
    uProject: { value: 0 },
    uFlight: { value: 0 },
  };
  function readPage() {
    const anchors = SECTIONS.map((id) => document.querySelector(`[data-orbit="${id}"]`));
    return {
      body: document.body,
      anchors,
      sections: anchors.map((a) => a?.closest('section')),
      steps: [...document.querySelectorAll('[data-process-steps] i')],
      services: [...document.querySelectorAll<HTMLDetailsElement>('[data-services] details')],
      projects: [...document.querySelectorAll('[data-selected-work] a')],
    };
  }
  let page = readPage();
  // Sections passed so far; null until the first frame on a page, which starts in place.
  let position: number | null = null;
  let flying = false;
  function update(
    { delta }: FrameInfo,
    { width, height }: ViewportSize,
    scroll: number,
    attract: number,
  ) {
    if (page.body !== document.body) {
      page = readPage();
      position = null;
    }
    if (!page.anchors[0]) {
      uniforms.uOrbit.value = 0;
      return;
    }
    const blend = 1 - Math.exp(-FOLLOW * delta);
    uniforms.uOrbit.value = 1 - attract;
    uniforms.uOrbitTime.value += delta * (1 + scroll * 2);
    uniforms.uOrbitSize.value.set(width, height);
    const mouse = uniforms.uOrbitMouse.value;
    if (pointer.present) {
      const lag = mouse.z < 0.01 ? 1 : blend;
      mouse.x += (((1 + pointer.ndcX) * width) / 2 - mouse.x) * lag;
      mouse.y += (((1 - pointer.ndcY) * height) / 2 - mouse.y) * lag;
    }
    mouse.z += (Number(pointer.present) - mouse.z) * blend;
    // A page without projects has no Work section; the ring then goes straight to Services.
    const present: number[] = [];
    let target = 0;
    const stage = flightBox();
    frames.forEach((frame, i) => {
      const section = page.sections[i];
      const anchor = page.anchors[i];
      if (!section || !anchor) return;
      const box = anchor.getBoundingClientRect();
      frame.set(box.left + box.width / 2, box.top + box.height / 2, box.width, box.height);
      const { top } = section.getBoundingClientRect();
      if (i === WORK && stage) {
        target += flightProgress(top, stage.bottom, height);
        present.push(FLIGHT);
        // The tunnel moves with the page, so scrolling back flies backwards.
        const flown = Math.min(Math.max(1 - top / height, 0), MAX_FLIGHT);
        uniforms.uFlight.value =
          position === null ? flown : follow(uniforms.uFlight.value, flown, FOLLOW, delta);
      } else if (present.length > 0) target += sectionProgress(top, height);
      present.push(i);
    });
    // The flight is one more section on the way: keep the place on screen when it comes or goes.
    if (flying !== Boolean(stage)) {
      flying = Boolean(stage);
      if (position !== null && position >= 1) position += flying ? 1 : -1;
    }
    // A jump (End, an anchor link) travels through the sections instead of teleporting.
    position = position === null ? target : follow(position, target, FOLLOW, delta);
    const leg = orbitLeg(position, present);
    uniforms.uFrom.value = leg.from;
    uniforms.uTo.value = leg.to;
    uniforms.uMix.value = leg.mix;
    page.steps.forEach((marker, i) => {
      const box = marker.getBoundingClientRect();
      nodes[i]?.set(box.left + box.width / 2, box.top + box.height / 2);
      if (marker.parentElement?.hasAttribute('aria-current'))
        uniforms.uProgress.value = follow(uniforms.uProgress.value, i, LIGHT_FOLLOW, delta);
    });
    const open = page.services.findIndex((d) => d.open);
    if (open >= 0)
      symbols.forEach((value, i) => {
        symbols[i] = value + (Number(i === open) - value) * blend;
      });
    const selected = page.projects.findIndex((a) => a.hasAttribute('data-active'));
    uniforms.uProject.value += (selected - uniforms.uProject.value) * blend;
  }
  /** How much of the vortex is at the work section: 1 = all of it, 0 = none. */
  function workShare(): number {
    const { uFrom, uTo, uMix } = uniforms;
    if (uFrom.value === WORK) return uTo.value === WORK ? 1 : 1 - uMix.value;
    return uTo.value === WORK ? uMix.value : 0;
  }
  return { uniforms, update, workShare };
}
