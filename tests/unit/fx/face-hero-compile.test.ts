import { PerspectiveCamera, Scene, type Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RenderLoop } from '@/fx/core/loop';
import { attachHeroFace } from '@/fx/face/hero';

// P5.UP.22: the head's programs compile in the background. Compiling them in the first drawn frame
// froze the page transition to About for 300 ms on Direct3D.
vi.mock('@/fx/face/loader', () => ({
  loadFace: () =>
    Promise.resolve({
      positions: new Float32Array([-0.4, -0.4, 0, 0.4, 0.8, 0]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1]),
      luminance: new Uint8Array([40, 200]),
      count: 2,
    }),
}));

const BOX = { left: 0, top: 0, width: 400, height: 600 };

function setup(compile?: (object: Object3D) => Promise<unknown>) {
  const attributes = new Map<string, string>();
  const anchor = {
    getBoundingClientRect: () => BOX,
    closest: () => null,
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => attributes.set(name, value),
  };
  const root = {
    querySelector: () => anchor,
    documentElement: { hasAttribute: () => false },
  } as unknown as Document;
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));

  let tick: (frame: { delta: number; time: number }) => void = () => undefined;
  const loop = {
    subscribe: (callback: typeof tick) => {
      tick = callback;
      return () => undefined;
    },
  } as unknown as RenderLoop;
  const onShow = vi.fn();
  const onReady = vi.fn();
  attachHeroFace({
    loop,
    scene: new Scene(),
    camera: new PerspectiveCamera(40, 1, 0.1, 100),
    quality: 'high',
    mobile: false,
    url: '/face.bin',
    viewport: () => ({ width: 1000, height: 800 }),
    onShow,
    onReady,
    compile,
    root,
  });
  const frame = async (): Promise<void> => {
    tick({ delta: 0.016, time: 1 });
    // Lets the loader and the compile promises settle before the next frame.
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { frame, onShow, onReady };
}

afterEach(() => vi.unstubAllGlobals());

describe('the first frame of the head', () => {
  it('waits until its programs have compiled', async () => {
    const finish: (() => void)[] = [];
    const compile = vi.fn(() => new Promise<void>((resolve) => finish.push(resolve)));
    const { frame, onShow, onReady } = setup(compile);

    await frame();
    await frame();
    expect(compile).toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
    expect(onShow).not.toHaveBeenCalled();

    for (const done of finish) done();
    await frame();
    await frame();
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onShow).toHaveBeenCalledWith(true);
  });

  it('does not wait for a program that cannot compile: three reports it when it draws', async () => {
    const { frame, onShow } = setup(() => Promise.reject(new Error('lost')));
    await frame();
    await frame();
    expect(onShow).toHaveBeenCalledWith(true);
  });
});
