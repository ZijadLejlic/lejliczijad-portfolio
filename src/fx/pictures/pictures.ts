// The project pictures of the Home work section, drawn in the vortex' own scene (P1.FX.25, ADR-023).
// The canvas lies behind the content, so particles can never pass in front of an HTML picture. While
// the full FX runs, the picture is therefore a plane on the canvas and the HTML one is see-through.
//
// - Textures come from the <img> elements the browser has loaded anyway: nothing is fetched twice.
//   They are made one per frame, once the section is near, and only when all of them are ready does
//   the canvas take over; until then, and whenever the FX stops, the HTML picture is there.
// - Which picture is on screen is the page's decision (`data-detail`, work-preview.ts); how it gets
//   there is createPictureMorph()'s.
// - The particles that trace the picture are part of the Home Orbit (pictureGrain, home-orbit.glsl)
//   and read the uniforms below.
import {
  CanvasTexture,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  type IUniform,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
} from 'three';

import type { FrameInfo } from '../core/loop';
import type { RendererSize } from '../core/renderer';
import { contentOpacityOf } from '../face/hero';
import fragmentShader from '../shaders/project-picture.frag.glsl?raw';
import vertexShader from '../shaders/project-picture.vert.glsl?raw';
import { TRANSITION_ATTRIBUTE } from '../transitions/controller';
import type { createOrbit } from '../vortex/orbit';
import { PICTURE_ATTRIBUTE, PICTURE_LIVE, PICTURE_SETTLED_ATTRIBUTE } from './anchor';
import { createPictureMorph } from './morph';
import { createPanel, placePanel } from './panel';

/** Before the particles (0), so the depth it writes hides the ring's far half. */
const PICTURE_RENDER_ORDER = -1;
/** The section counts as near this many screens before it is on screen. */
const NEAR_SCREENS = 1;
/** Only the turn and edge particles form. The screenshot itself is opaque from frame one. */
const REVEAL_S = 0.36;
const DETAIL_S = 0.3;
/** Texture width in px; the project images are at most 1200 px wide. */
const MIN_TEXTURE = 480;
const MAX_TEXTURE = 1200;
const MAX_ANISOTROPY = 8;

/** Width of a picture's texture: sharp at its size on screen, never larger than its source. */
export function pictureTextureWidth(cssWidth: number, pixelRatio: number): number {
  return Math.round(Math.min(MAX_TEXTURE, Math.max(MIN_TEXTURE, cssWidth * pixelRatio)));
}

export interface CoverRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where an image is drawn to fill `width` × `height`, cropped like CSS `object-fit: cover`. */
export function coverRect(aspect: number, width: number, height: number): CoverRect {
  const scaled = Math.max(width, height * aspect);
  return {
    x: (width - scaled) / 2,
    y: (height - scaled / aspect) / 2,
    width: scaled,
    height: scaled / aspect,
  };
}

interface Slot {
  image: HTMLImageElement;
  /** The file `texture` was made from; the browser may pick a larger one after a resize. */
  source: string;
  texture: CanvasTexture | null;
}

interface PicturePage {
  body: HTMLElement;
  anchor: HTMLElement | null;
  slots: Slot[];
  card: Element | null;
}

export interface ProjectPicturesOptions {
  three: Pick<WebGLRenderer, 'initTexture' | 'capabilities'>;
  camera: PerspectiveCamera;
  orbit: Pick<ReturnType<typeof createOrbit>, 'uniforms' | 'workShare'>;
  onError?: (error: unknown) => void;
}

function readPage(): PicturePage {
  const anchor = document.querySelector<HTMLElement>(`[${PICTURE_ATTRIBUTE}]`);
  return {
    body: document.body,
    anchor,
    slots: Array.from(anchor?.querySelectorAll('img') ?? [], (image) => ({
      image,
      source: '',
      texture: null,
    })),
    card: anchor?.closest('a') ?? null,
  };
}

export function createProjectPictures({ three, camera, orbit, onError }: ProjectPicturesOptions) {
  const morph = createPictureMorph(REVEAL_S, DETAIL_S);
  const panel = createPanel();
  const uniforms = {
    /** Keep the same ring geometry until the orbit has left Work, even past the fold. */
    uPictures: { value: 0 },
    uPictureShown: { value: 0 },
    uPictureChange: { value: 0 },
    uPictureSize: { value: new Vector2() },
    uPicturePanel: { value: panel.matrix },
    uPictureA: { value: null } as IUniform<Texture | null>,
    uPictureB: { value: null } as IUniform<Texture | null>,
  };
  // A page transition fades <main>; the picture on the canvas fades with it (P6.REF.26).
  const opacity = { value: 1 };
  const material = new ShaderMaterial({
    uniforms: {
      ...uniforms,
      uOrbitSize: orbit.uniforms.uOrbitSize,
      uPictureOpacity: opacity,
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: true,
    // The only thing besides the hero head that writes depth: the ring passes behind and in front.
    depthWrite: true,
    blending: NormalBlending,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  // The shader places the plane itself, so three's bounding sphere means nothing.
  mesh.frustumCulled = false;
  mesh.renderOrder = PICTURE_RENDER_ORDER;
  mesh.visible = false;

  let page = readPage();
  let live = false;
  /** One image at a time is turned into a texture; a release makes the pending one stale. */
  let busy = false;
  let round = 0;

  function showHtml(): void {
    mesh.visible = false;
    page.anchor?.setAttribute(PICTURE_ATTRIBUTE, '');
    page.anchor?.removeAttribute(PICTURE_SETTLED_ATTRIBUTE);
  }

  function release(): void {
    round += 1;
    busy = false;
    showHtml();
    uniforms.uPictures.value = 0;
    for (const slot of page.slots) {
      slot.texture?.dispose();
      slot.texture = null;
      slot.source = '';
    }
    uniforms.uPictureA.value = null;
    uniforms.uPictureB.value = null;
  }

  async function take(slot: Slot, width: number, height: number): Promise<void> {
    const { image } = slot;
    const started = round;
    busy = true;
    // Noted before the work: an image that cannot be read is not tried again every frame.
    slot.source = image.currentSrc;
    try {
      // Decoded off the main thread, so drawing it below does not hold up a frame.
      await image.decode();
      if (started !== round) return;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) return;
      context.imageSmoothingQuality = 'high';
      const cover = coverRect(image.naturalWidth / image.naturalHeight, width, height);
      context.drawImage(image, cover.x, cover.y, cover.width, cover.height);
      const texture = new CanvasTexture(canvas);
      texture.anisotropy = Math.min(MAX_ANISOTROPY, three.capabilities.getMaxAnisotropy());
      three.initTexture(texture);
      slot.texture?.dispose();
      slot.texture = texture;
    } catch (error) {
      // The HTML pictures stay.
      onError?.(error);
    } finally {
      if (started === round) busy = false;
    }
  }

  function loadNext(box: DOMRect, pixelRatio: number): void {
    if (busy) return;
    const next = page.slots.find(
      ({ image, source }) =>
        image.complete && image.naturalWidth > 0 && image.currentSrc !== source,
    );
    if (!next) return;
    const width = pictureTextureWidth(box.width, pixelRatio);
    void take(next, width, Math.round((width * box.height) / box.width));
  }

  /** Draws nothing yet: call it every frame before rendering, after the orbit. */
  function update({ delta, time }: FrameInfo, size: RendererSize): void {
    if (page.body !== document.body) {
      release();
      page = readPage();
    }
    const { anchor, slots, card } = page;
    if (!live || !anchor || slots.length === 0) return;
    const box = anchor.getBoundingClientRect();
    const reach = NEAR_SCREENS * size.height;
    const sized = box.width > 0 && box.height > 0;
    if (sized && box.top < size.height + reach && box.bottom > -reach)
      loadNext(box, size.pixelRatio);
    if (!slots.every(({ texture }) => texture)) return;

    // The orbit lags behind jumps and reversals. Only the actual card can tell us when to draw.
    const visible = sized && box.top < size.height && box.bottom > 0;
    if (!visible) {
      if (mesh.visible) showHtml();
      // Switching to the fallback ring while Work is still active would move the whole ring.
      if (!sized || orbit.workShare() === 0) {
        uniforms.uPictures.value = 0;
        return;
      }
    }

    const wanted = card?.hasAttribute('data-detail') && slots.length > 1 ? 1 : 0;
    if (!mesh.visible) morph.reset(wanted, visible ? 0 : 1);
    if (visible) morph.update(delta, wanted, true);

    const cameraPx = 0.5 * size.height * (camera.projectionMatrix.elements[5] ?? 1);
    placePanel(
      panel,
      {
        x: box.left + box.width / 2 - size.width / 2,
        y: size.height / 2 - box.top - box.height / 2,
        width: box.width,
        height: box.height,
      },
      cameraPx,
      time,
      1 - (1 - morph.shown) ** 3,
    );
    uniforms.uPictureSize.value.set(panel.width, panel.height);
    uniforms.uPictureShown.value = morph.shown;
    uniforms.uPictureChange.value = morph.change;
    uniforms.uPictureA.value = slots[morph.from]?.texture ?? null;
    uniforms.uPictureB.value = slots[morph.to]?.texture ?? null;
    uniforms.uPictures.value = 1;
    if (!visible) return;

    opacity.value = document.documentElement.hasAttribute(TRANSITION_ATTRIBUTE)
      ? contentOpacityOf(anchor)
      : 1;
    if (!mesh.visible) {
      mesh.visible = true;
      anchor.setAttribute(PICTURE_ATTRIBUTE, PICTURE_LIVE);
    }
    const settled = morph.settled ? String(morph.from) : null;
    if (anchor.getAttribute(PICTURE_SETTLED_ATTRIBUTE) !== settled) {
      if (settled === null) anchor.removeAttribute(PICTURE_SETTLED_ATTRIBUTE);
      else anchor.setAttribute(PICTURE_SETTLED_ATTRIBUTE, settled);
    }
  }

  return {
    uniforms,
    /** Add this to the scene; the shader places it. Visible while a picture is on the canvas. */
    mesh,
    update,
    /** False brings the HTML pictures back at once and frees the textures. */
    setLive(next: boolean): void {
      if (next === live) return;
      live = next;
      if (!live) release();
    },
    dispose(): void {
      live = false;
      release();
      mesh.geometry.dispose();
      material.dispose();
      mesh.removeFromParent();
    },
  };
}

export type ProjectPictures = ReturnType<typeof createProjectPictures>;
