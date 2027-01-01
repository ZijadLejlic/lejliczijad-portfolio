import { describe, expect, it, vi } from 'vitest';

import {
  bootStaticReason,
  FX_IDLE_TIMEOUT_MS,
  FX_IMPORT_MARK,
  startFx,
  whenLoadedAndIdle,
  type BootDeps,
  type FxModule,
} from '@/fx/boot';

const context = {} as WebGL2RenderingContext;
const NONE = { search: '', prefersReducedMotion: false, saveData: false };

/** A canvas stand-in with just the attribute methods the boot uses. */
function fakeCanvas(attributes: Record<string, string> = {}): HTMLCanvasElement {
  const attrs = new Map(Object.entries(attributes));
  return {
    setAttribute: (name: string, value: string) => attrs.set(name, value),
    getAttribute: (name: string) => attrs.get(name) ?? null,
    hasAttribute: (name: string) => attrs.has(name),
  } as unknown as HTMLCanvasElement;
}

function deps(overrides: Partial<BootDeps> = {}): BootDeps {
  return {
    readyState: () => 'complete',
    onLoad: vi.fn(),
    requestIdle: vi.fn((callback: () => void) => callback()),
    canvas: () => fakeCanvas(),
    signals: () => NONE,
    load: vi.fn(() => Promise.resolve<FxModule>({ initFx: () => Promise.resolve() })),
    probeContext: () => context,
    mark: vi.fn(),
    report: vi.fn(),
    ...overrides,
  };
}

describe('bootStaticReason', () => {
  it('stops at the poster for ?fx=off, reduced motion and save-data', () => {
    expect(bootStaticReason({ ...NONE, search: '?fx=off' })).toBe('override');
    expect(bootStaticReason({ ...NONE, search: '?fx=static' })).toBe('override');
    expect(bootStaticReason({ ...NONE, prefersReducedMotion: true })).toBe('reduced-motion');
    expect(bootStaticReason({ ...NONE, saveData: true })).toBe('save-data');
    expect(bootStaticReason(NONE)).toBeNull();
  });

  it('loads for a forced tier and for the debug panel, as the capability check does', () => {
    const preferences = { prefersReducedMotion: true, saveData: true };
    expect(bootStaticReason({ ...preferences, search: '?fx=low' })).toBeNull();
    expect(bootStaticReason({ ...preferences, search: '?fx=debug' })).toBeNull();
  });
});

describe('whenLoadedAndIdle', () => {
  it('waits for load, then for idle with the 2 s timeout', () => {
    let fireLoad = (): void => undefined;
    const requestIdle = vi.fn();
    const callback = vi.fn();
    whenLoadedAndIdle(
      deps({
        readyState: () => 'interactive',
        onLoad: (listener) => (fireLoad = listener),
        requestIdle,
      }),
      callback,
    );

    expect(requestIdle).not.toHaveBeenCalled();
    fireLoad();
    expect(requestIdle).toHaveBeenCalledWith(callback, FX_IDLE_TIMEOUT_MS);
    expect(callback).not.toHaveBeenCalled();
  });

  it('goes straight to idle when the page has already loaded', () => {
    const onLoad = vi.fn();
    const requestIdle = vi.fn();
    whenLoadedAndIdle(deps({ onLoad, requestIdle }), () => undefined);
    expect(onLoad).not.toHaveBeenCalled();
    expect(requestIdle).toHaveBeenCalledOnce();
  });
});

describe('startFx', () => {
  it('imports the FX chunk and starts it on the canvas', async () => {
    const canvas = fakeCanvas();
    const initFx = vi.fn(() => {
      canvas.setAttribute('data-fx-status', 'running');
      return Promise.resolve();
    });
    const d = deps({ canvas: () => canvas, load: vi.fn(() => Promise.resolve({ initFx })) });

    await expect(startFx(d)).resolves.toBe('running');
    expect(d.mark).toHaveBeenCalledWith(FX_IMPORT_MARK);
    expect(initFx).toHaveBeenCalledWith({ canvas, probeContext: context });
  });

  it('never downloads the chunk when the poster is the answer', async () => {
    const canvas = fakeCanvas();
    const d = deps({ canvas: () => canvas, signals: () => ({ ...NONE, search: '?fx=off' }) });

    await expect(startFx(d)).resolves.toBe('static');
    expect(d.load).not.toHaveBeenCalled();
    expect(canvas.getAttribute('data-fx-status')).toBe('static');
  });

  it('never downloads the chunk without WebGL2 or on a software rasterizer', async () => {
    const canvas = fakeCanvas();
    const d = deps({ canvas: () => canvas, probeContext: () => null });

    await expect(startFx(d)).resolves.toBe('static');
    expect(d.load).not.toHaveBeenCalled();
    expect(d.mark).not.toHaveBeenCalled();
    expect(canvas.getAttribute('data-fx-status')).toBe('static');
  });

  it('keeps ?fx=debug loading even when the probe finds no hardware WebGL2', async () => {
    const canvas = fakeCanvas();
    const d = deps({
      canvas: () => canvas,
      signals: () => ({ ...NONE, search: '?fx=debug' }),
      probeContext: () => null,
    });

    await startFx(d);
    expect(d.load).toHaveBeenCalledOnce();
  });

  it('does not create a WebGL context when a cheaper reason already answers', async () => {
    const probeContext = vi.fn(() => null);
    await startFx(deps({ signals: () => ({ ...NONE, search: '?fx=off' }), probeContext }));
    await startFx(deps({ signals: () => ({ ...NONE, saveData: true }), probeContext }));
    expect(probeContext).not.toHaveBeenCalled();
  });

  it('leaves manual canvases and pages without a canvas alone', async () => {
    const manual = deps({ canvas: () => fakeCanvas({ 'data-fx-manual': '' }) });
    const missing = deps({ canvas: () => null });

    await expect(startFx(manual)).resolves.toBe('skipped');
    await expect(startFx(missing)).resolves.toBe('skipped');
    expect(manual.load).not.toHaveBeenCalled();
    expect(missing.load).not.toHaveBeenCalled();
  });

  it('keeps the poster and reports when the chunk fails to load', async () => {
    const canvas = fakeCanvas();
    const error = new Error('chunk failed');
    const d = deps({ canvas: () => canvas, load: () => Promise.reject(error) });

    await expect(startFx(d)).resolves.toBe('failed');
    expect(canvas.getAttribute('data-fx-status')).toBe('failed');
    expect(d.report).toHaveBeenCalledWith(error);
  });
});
