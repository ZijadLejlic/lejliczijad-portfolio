// Home uses the existing draw pass. Positions stay in CSS pixels until the vertex shader
// projects them, so the clear area follows the face even when the disk tilts or dissolves.
import { Vector2, Vector3, Vector4 } from 'three';

import type { PointerSnapshot } from '../core/input';
import type { FrameInfo } from '../core/loop';
import type { ViewportSize } from './shields';

const SECTIONS = ['hero', 'work', 'services', 'process', 'contact'] as const;
const STEPS = 5;
const SERVICES = 6;
const FOLLOW = 9;
const CROSSOVER = 0.3;

/** Smoothly transfer the particles as a section crosses the middle of the viewport. */
export function sectionWeight(top: number, height: number): number {
  const t = Math.min(
    1,
    Math.max(0, (0.5 + CROSSOVER - top / Math.max(1, height)) / (2 * CROSSOVER)),
  );
  return t * t * (3 - 2 * t);
}

export function createOrbit(pointer: PointerSnapshot) {
  const frames = SECTIONS.map(() => new Vector4());
  const weights = new Float32Array(SECTIONS.length);
  const nodes = Array.from({ length: STEPS }, () => new Vector2());
  const symbols = new Float32Array(SERVICES);
  symbols[0] = 1;
  const uniforms = {
    uOrbit: { value: 0 },
    uOrbitTime: { value: 0 },
    uOrbitSize: { value: new Vector2() },
    uOrbitMouse: { value: new Vector3() },
    uFrames: { value: frames },
    uWeights: { value: weights },
    uNodes: { value: nodes },
    uProgress: { value: 0 },
    uSymbols: { value: symbols },
    uProject: { value: 0 },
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
  function update(
    { delta }: FrameInfo,
    { width, height }: ViewportSize,
    scroll: number,
    attract: number,
  ) {
    if (page.body !== document.body) page = readPage();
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
    // Scan backwards so an omitted Work section needs no placeholder.
    let available = 1;
    for (let i = frames.length - 1; i >= 0; i--) {
      const section = page.sections[i],
        frame = frames[i],
        anchor = page.anchors[i];
      if (!section || !frame || !anchor) {
        weights[i] = 0;
        continue;
      }
      const box = anchor.getBoundingClientRect();
      frame.set(box.left + box.width / 2, box.top + box.height / 2, box.width, box.height);
      const weight =
        i === 0
          ? available
          : available * sectionWeight(section.getBoundingClientRect().top, height);
      weights[i] = weight;
      available -= weight;
    }
    page.steps.forEach((marker, i) => {
      const box = marker.getBoundingClientRect();
      nodes[i]?.set(box.left + box.width / 2, box.top + box.height / 2);
      if (marker.parentElement?.hasAttribute('aria-current'))
        uniforms.uProgress.value += (i - uniforms.uProgress.value) * blend;
    });
    const open = page.services.findIndex((d) => d.open);
    if (open >= 0)
      symbols.forEach((value, i) => {
        symbols[i] = value + (Number(i === open) - value) * blend;
      });
    const selected = page.projects.findIndex((a) => a.hasAttribute('data-active'));
    uniforms.uProject.value += (selected - uniforms.uProject.value) * blend;
  }
  return { uniforms, update };
}
