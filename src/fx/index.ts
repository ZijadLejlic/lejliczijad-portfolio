// Public FX API (AGENTS.md §6.4, tech.md §7.1): pages reach WebGL only through initFx(),
// fx.setState() and fx.dispose(). This module is the root of the lazily loaded FX chunk: the boot
// script (./boot.ts) imports it dynamically after `load` and idle (P1.FX.04), so it and everything
// it pulls in (three.js, the simulation, detect-gpu) stay out of the initial bundle. Nothing outside
// src/fx may import it statically (scripts/checks/initial-js.ts fails the build check if three.js
// shows up in a page's initial scripts).
//
// initFx decides the tier (capabilities), and for a live tier builds the vortex on the site canvas:
// renderer, render loop, FX state, simulation, particles, text shields, mouse field, scroll reaction,
// adaptive quality, the hero head (drawn only on a page with a face anchor: Home and About), the
// particle glyphs (only on a page with a glyph anchor, the 404 page, P1.FX.20) and the particle page
// transition (P1.FX.14). The poster stays until the first frame with particles is drawn; it comes
// back when the context is lost, when adaptive quality falls to `static`, and when FX fails or is
// disposed.

import { Scene, type Object3D } from 'three';

import faceUrl from '@/assets/fx/face.bin?url';

import { FX_HEAD_ATTRIBUTE, setFxStatus, type FxStatus } from '@/components/layout/fx-canvas';
import { setFxPosterVisible } from '@/components/layout/fx-poster';

import { browserEnv } from './core/browser-env';
import {
  detectCapabilities,
  type CapabilityEnv,
  type FxCapabilities,
  type Quality,
} from './core/capabilities';
import { createPointerInput } from './core/input';
import { disposeLoop, initLoop } from './core/loop';
import {
  attachPageLock,
  drawObjectPastScreen,
  drawPastScreen,
  PAGE_LOCK_MARGIN,
} from './core/page-lock';
import { attachAdaptiveQuality, type QualityChange } from './core/quality';
import { disposeRenderer, initRenderer, type RenderQuality } from './core/renderer';
import {
  createStateController,
  type FxState,
  type SetStateOptions,
  type TransitionResult,
} from './core/state';
import { createFlightStage } from './flight/stage';
import { isDebugRequested, mountDebugPanel } from './debug/mount';
import type { DebugPanel, DebugSources } from './debug/panel';
import { attachHeroFace } from './face/hero';
import { parseIntroOverride } from './face/intro';
import { attachGlyphs } from './glyphs/glyphs';
import { attachMouseField } from './vortex/mouse';
import { createProjectPictures } from './pictures/pictures';
import { createOrbit } from './vortex/orbit';
import { createVortexParticles } from './vortex/particles';
import { attachScrollReaction } from './vortex/scroll';
import { browserPageTransitions } from './transitions/controller';
import { createShieldLayer, createShieldTracker } from './vortex/shields';
import { createVortexSimulation } from './vortex/simulation';
import { createVortexCamera, fitVortexCamera, poseVortex } from './vortex/view';

/** Loop order of the FX state tween: before the mouse field (−150) and the simulation (−100). */
const STATE_UPDATE_ORDER = -200;
/** Seconds of running after which the other particle program compiles too; the intro is over then. */
const PREPARE_AFTER_S = 5;

/**
 * Tiers with the particle page transition (P1.FX.14), the flight to the projects (P1.FX.24) and the
 * project pictures from particles (P1.FX.25); `low` keeps Astro's fade, the plain change of sections
 * and the HTML pictures.
 */
const FULL_TIERS: ReadonlySet<Quality> = new Set<Quality>(['high', 'medium']);

export type { FxStatus } from '@/components/layout/fx-canvas';

export interface Fx {
  readonly status: FxStatus;
  /** The tier in use; `static` once FX runs no WebGL (detected, adapted down, failed, disposed). */
  readonly quality: Quality;
  /** Moves the vortex to a page or section state (tech.md §7.1 step 6). No-op without WebGL. */
  setState: (state: FxState, options?: SetStateOptions) => Promise<TransitionResult>;
  /** Stops all FX, frees the GPU resources and brings the poster back. */
  dispose: () => void;
}

export interface InitFxOptions {
  /** Reuse boot's hardware probe. Direct callers and the debug panel can omit it. */
  probeContext?: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  /** Browser probes for the capability check; tests may inject fakes. */
  env?: CapabilityEnv;
}

type LiveCapabilities = FxCapabilities & {
  quality: RenderQuality;
  floatRenderTarget: 'float' | 'half';
};

let current: Promise<Fx> | null = null;

/**
 * Starts FX on the site canvas. Idempotent: the canvas persists across navigation, so a second
 * call returns the running instance until `dispose()`.
 */
export function initFx(options: InitFxOptions): Promise<Fx> {
  current ??= start(options);
  return current;
}

function report(error: unknown): void {
  if (import.meta.env.DEV) console.error(error);
}

function isLive(capability: FxCapabilities): capability is LiveCapabilities {
  return capability.quality !== 'static' && capability.floatRenderTarget !== 'none';
}

async function mountDebug(sources: DebugSources): Promise<DebugPanel | null> {
  if (!isDebugRequested(location.search)) return null;
  try {
    return await mountDebugPanel(sources);
  } catch (error) {
    report(error);
    return null;
  }
}

function staticFx(
  canvas: HTMLCanvasElement,
  status: FxStatus,
  panel: Promise<DebugPanel | null>,
): Fx {
  setFxPosterVisible(true);
  setFxStatus(canvas, status);
  return {
    status,
    quality: 'static',
    setState: () => Promise.resolve('completed'),
    dispose: () => {
      void panel.then((debug) => debug?.dispose());
      current = null;
    },
  };
}

async function start({
  canvas,
  probeContext,
  env = browserEnv(probeContext),
}: InitFxOptions): Promise<Fx> {
  let capability: FxCapabilities;
  try {
    capability = await detectCapabilities(env);
  } catch (error) {
    report(error);
    return staticFx(canvas, 'failed', Promise.resolve(null));
  }

  if (!isLive(capability)) {
    return staticFx(canvas, 'static', mountDebug({ capability }));
  }

  try {
    return runVortex(canvas, capability);
  } catch (error) {
    // WebGL context creation failed (it can, even after a good probe) or a resource threw.
    report(error);
    disposeLoop();
    disposeRenderer();
    return staticFx(canvas, 'failed', Promise.resolve(null));
  }
}

function runVortex(canvas: HTMLCanvasElement, capability: LiveCapabilities): Fx {
  const { quality, floatRenderTarget } = capability;
  // A forced `?fx=high|medium|low` measures FPS but never changes the tier (tech.md §7.2).
  const adaptiveOn = capability.reason !== 'override';

  const isMobile = matchMedia('(pointer: coarse)').matches;

  setFxStatus(canvas, 'loading');
  // Before the renderer, which reads the size of the canvas.
  const pageLock = attachPageLock(canvas, isMobile);
  const renderer = initRenderer({
    canvas,
    quality,
    touch: isMobile,
    margin: isMobile ? PAGE_LOCK_MARGIN : 0,
  });
  const loop = initLoop({ canvas });
  const state = createStateController();
  const scene = new Scene();
  if (isMobile) drawPastScreen(scene);
  const camera = createVortexCamera();

  const pointer = createPointerInput();
  const flight = createFlightStage();
  const orbit = createOrbit(pointer, flight.box, report);
  const simulation = createVortexSimulation({
    renderer,
    loop,
    quality,
    floatRenderTarget,
    state,
    idle: () => orbit.intensity() === 0,
  });
  const pictures = createProjectPictures({
    three: renderer.three,
    camera,
    orbit,
    onError: report,
  });
  scene.add(pictures.mesh);
  const compile = (object: Object3D): Promise<unknown> => {
    if (isMobile) drawObjectPastScreen(object);
    // Without the extension nothing can compile in the background and three warns in the console,
    // so the program compiles when it first draws.
    if (!renderer.three.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve();
    return renderer.three.compileAsync(object, camera, scene);
  };
  const particles = createVortexParticles({
    simulation,
    state,
    orbit: orbit.uniforms,
    pictures: pictures.uniforms,
    compile,
  });
  poseVortex(particles.points);
  scene.add(particles.points);
  // Text shields (P1.FX.12): drawn after the particles, they cap the vortex behind text.
  const shields = createShieldLayer();
  const shieldTracker = createShieldTracker();
  scene.add(shields.mesh);

  // The hero head (P1.HOME.02): loads once a page with a face anchor is shown (Home, About).
  const heroFace = attachHeroFace({
    loop,
    scene,
    camera,
    quality,
    mobile: isMobile,
    url: faceUrl,
    viewport: () => renderer.size,
    pointer,
    onShow: (shown) => particles.setBehindHead(shown),
    onReady: () => canvas.setAttribute(FX_HEAD_ATTRIBUTE, ''),
    compile,
    introOverride: parseIntroOverride(location.search),
    onError: report,
  });
  // The particle "404" (P1.FX.20): built once a page with a glyph anchor is shown.
  const glyphs = attachGlyphs({
    loop,
    scene,
    camera,
    quality,
    mobile: isMobile,
    viewport: () => renderer.size,
    vortex: particles.points,
    introOverride: parseIntroOverride(location.search),
    onError: report,
  });

  const mouse = attachMouseField({
    pointer,
    loop,
    camera,
    object: particles.points,
    inputs: simulation.inputs,
    viewportHeight: () => renderer.size.height,
  });
  const scroll = attachScrollReaction({ loop, target: simulation.inputs.uScrollVel });
  const stopState = loop.subscribe(({ delta }) => state.update(delta), {
    order: STATE_UPDATE_ORDER,
  });

  let status: FxStatus = 'loading';
  let stopped = false;
  // The poster hides only once the particles can be drawn, so there is never an empty frame.
  let posterHidden = false;
  // A page without a shape (P5.UP.15) is cleared once and then costs no drawing.
  let blank = false;

  const setStatus = (next: FxStatus): void => {
    status = next;
    setFxStatus(canvas, next);
    syncFullTier();
  };
  const isFull = (): boolean =>
    !stopped && status === 'running' && FULL_TIERS.has(renderer.quality);
  const syncFullTier = (): void => {
    flight.setLive(isFull());
    pictures.setLive(isFull());
    orbit.setCalm(renderer.quality === 'low');
  };

  // The particle page transition (P1.FX.14); it also applies the page state from <main>.
  const transitions = browserPageTransitions({
    setState: (next, options) => state.setState(next, options),
    live: isFull,
  });

  const stopDrawing = loop.subscribe((frame) => {
    orbit.update(frame, renderer.size, scroll.tracker.value, state.values.uAttract, particles.use);
    if (loop.time > PREPARE_AFTER_S) particles.prepare();
    pageLock.update(orbit.inFlight());
    pictures.update(frame, renderer.size);
    particles.setBehindPicture(pictures.mesh.visible);
    particles.update(renderer.size.pixelRatio, orbit.intensity());
    heroFace.update({
      pixelRatio: renderer.size.pixelRatio,
      time: loop.time,
      viewportWidth: renderer.size.width,
      viewportHeight: renderer.size.height,
    });
    glyphs.update({ pixelRatio: renderer.size.pixelRatio, time: loop.time });
    const wasBlank = blank;
    blank = scene.children.every((child) => child === shields.mesh || !child.visible);
    if (!blank) shields.update(shieldTracker.collect(renderer.size), renderer.size);
    if (!blank || !wasBlank) renderer.three.render(scene, camera);
    if (!posterHidden && particles.ready) {
      posterHidden = true;
      setFxPosterVisible(false);
      setStatus('running');
    }
  });

  const tierChanges: Quality[] = [];
  const adaptive = attachAdaptiveQuality({
    loop,
    renderer,
    initial: quality,
    isMobile,
    adaptive: adaptiveOn,
    idle: () => blank,
    onChange: (change: QualityChange) => {
      tierChanges.push(change.to);
      if (change.to === 'static') stop('static');
      else {
        simulation.setQuality(change.to);
        heroFace.setQuality(change.to);
      }
      syncFullTier();
    },
  });

  const fit = (): void => fitVortexCamera(camera, renderer.size.width, renderer.size.height);
  const offRenderer = [
    renderer.on('resize', fit),
    renderer.on('lost', () => {
      setFxPosterVisible(true);
      posterHidden = false;
      loop.pause('context');
      setStatus('loading');
    }),
    // The simulation rebuilds on `restored`; the poster hides again with the first drawn frame.
    renderer.on('restored', () => loop.resume('context')),
    renderer.on('failed', () => stop('failed')),
  ];
  fit();

  const panel = mountDebug({
    capability,
    renderer,
    loop,
    governor: adaptive.governor,
    adaptive: adaptiveOn,
    tierChanges,
    simulation,
    state,
    face: heroFace,
  });

  function stop(next: FxStatus): void {
    if (stopped) return;
    stopped = true;
    for (const off of offRenderer) off();
    transitions.dispose();
    flight.dispose();
    pictures.dispose();
    stopDrawing();
    pageLock.dispose();
    stopState();
    adaptive.dispose();
    scroll.dispose();
    mouse.dispose();
    heroFace.dispose();
    canvas.removeAttribute(FX_HEAD_ATTRIBUTE);
    glyphs.dispose();
    pointer.dispose();
    shieldTracker.dispose();
    shields.dispose();
    particles.dispose();
    orbit.dispose();
    simulation.dispose();
    state.dispose();
    disposeLoop();
    disposeRenderer();
    setFxPosterVisible(true);
    setStatus(next);
  }

  simulation.ready.catch((error: unknown) => {
    // No vertex texture units, a shader that does not compile: the poster stays.
    report(error);
    stop('failed');
  });

  return {
    get status() {
      return status;
    },
    get quality() {
      return stopped ? 'static' : renderer.quality;
    },
    setState: (next, options) =>
      stopped ? Promise.resolve('completed') : state.setState(next, options),
    dispose: () => {
      stop('static');
      void panel.then((debug) => debug?.dispose());
      current = null;
    },
  };
}
