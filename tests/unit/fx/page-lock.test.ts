import { Mesh, Scene, ShaderMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';

import { FX_PAGE_LOCK_ATTRIBUTE } from '@/components/layout/fx-canvas';
import {
  attachPageLock,
  drawObjectPastScreen,
  drawPastScreen,
  PAGE_LOCK_MARGIN,
  shrinkToScreen,
} from '@/fx/core/page-lock';

// The lock itself, on a fake canvas. That the page keeps its height and the canvas its place on a
// real touch screen is covered by tests/e2e/fx-page-lock.spec.ts.
function setup(touch: boolean, scrollY = 0) {
  const attributes = new Map<string, string>();
  const canvas = {
    style: { transform: '' },
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
  };
  const listeners = new Set<() => void>();
  const view = {
    scrollY,
    addEventListener: vi.fn((_: string, listener: () => void) => void listeners.add(listener)),
    removeEventListener: vi.fn(
      (_: string, listener: () => void) => void listeners.delete(listener),
    ),
  };
  const clock = { now: 0 };
  const lock = attachPageLock(canvas, touch, view as never, () => clock.now);
  const scroll = (to: number): void => {
    view.scrollY = to;
    for (const listener of listeners) listener();
  };
  return { lock, canvas, view, listeners, attributes, clock, scroll };
}

describe('attachPageLock', () => {
  it('leaves the canvas fixed without a touch screen', () => {
    const { lock, canvas, attributes, listeners } = setup(false, 300);
    lock.update();
    expect(canvas.style.transform).toBe('');
    expect(attributes.size).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it('keeps the canvas over the screen, also on a page that opens scrolled', () => {
    const { lock, canvas, view, attributes } = setup(true, 300);
    expect(attributes.get(FX_PAGE_LOCK_ATTRIBUTE)).toBe('page');
    expect(canvas.style.transform).toBe('translate3d(0, 300px, 0)');
    view.scrollY = 120.5;
    lock.update();
    expect(canvas.style.transform).toBe('translate3d(0, 120.5px, 0)');
    // Rubber band at the top of the page: the canvas stays on the screen, not on the page.
    view.scrollY = -40;
    lock.update();
    expect(canvas.style.transform).toBe('translate3d(0, -40px, 0)');
  });

  it('is fixed to the screen while the drawing stands still on it', () => {
    const { lock, canvas, attributes } = setup(true, 300);
    lock.update(true);
    expect(attributes.get(FX_PAGE_LOCK_ATTRIBUTE)).toBe('screen');
    expect(canvas.style.transform).toBe('');
    lock.update(false);
    expect(attributes.get(FX_PAGE_LOCK_ATTRIBUTE)).toBe('page');
    expect(canvas.style.transform).toBe('translate3d(0, 300px, 0)');
  });

  it('follows scroll events only while nobody draws', () => {
    const { lock, canvas, clock, scroll } = setup(true);
    clock.now = 1000;
    lock.update();
    clock.now = 1016;
    scroll(500);
    expect(canvas.style.transform).toBe('translate3d(0, 0px, 0)');
    clock.now = 2000;
    scroll(900);
    expect(canvas.style.transform).toBe('translate3d(0, 900px, 0)');
  });

  it('goes back to a fixed canvas on dispose', () => {
    const { lock, canvas, listeners, attributes } = setup(true, 300);
    lock.dispose();
    expect(canvas.style.transform).toBe('');
    expect(attributes.size).toBe(0);
    expect(listeners.size).toBe(0);
  });
});

describe('drawPastScreen', () => {
  const vertexShader = 'void main() {\n  if (a) { gl_Position = b; }\n}\n';

  it('shrinks the picture by as much as the canvas is taller, as the last step', () => {
    expect(shrinkToScreen(vertexShader)).toBe(
      `void main() {\n  if (a) { gl_Position = b; }\n  gl_Position.y /= ${(1 + 2 * PAGE_LOCK_MARGIN).toFixed(4)};\n}`,
    );
  });

  it('covers everything added later, children included', () => {
    const scene = new Scene();
    drawPastScreen(scene);
    const parent = new Mesh(undefined, new ShaderMaterial({ vertexShader }));
    const child = new Mesh(undefined, new ShaderMaterial({ vertexShader }));
    parent.add(child);
    scene.add(parent);
    for (const mesh of [parent, child]) {
      expect(mesh.material.vertexShader).toBe(shrinkToScreen(vertexShader));
      expect(mesh.frustumCulled).toBe(false);
    }
  });

  it('does it once, also for a material that compiles before it is in the scene', () => {
    const scene = new Scene();
    drawPastScreen(scene);
    const mesh = new Mesh(undefined, new ShaderMaterial({ vertexShader }));
    drawObjectPastScreen(mesh);
    scene.add(mesh);
    expect(mesh.material.vertexShader).toBe(shrinkToScreen(vertexShader));
  });
});
