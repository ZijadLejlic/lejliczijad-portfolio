import { PerspectiveCamera, Vector3, Vector4, type Texture } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CHANGE_S, FORM_S, createPictureMorph } from '@/fx/pictures/morph';
import { createPanel, placePanel } from '@/fx/pictures/panel';
import { coverRect, createProjectPictures, pictureTextureWidth } from '@/fx/pictures/pictures';

const STEP = 1 / 60;

function run(morph: ReturnType<typeof createPictureMorph>, seconds: number, wanted: number): void {
  for (let t = 0; t < seconds; t += STEP) morph.update(STEP, wanted, true);
}

describe('picture morph', () => {
  it('forms, changes and rests on the wanted picture', () => {
    const morph = createPictureMorph();
    run(morph, FORM_S + 0.1, 0);
    expect(morph.settled).toBe(true);
    run(morph, CHANGE_S / 2, 1);
    expect([morph.from, morph.to, morph.settled]).toEqual([0, 1, false]);
    expect(morph.change).toBeGreaterThan(0.4);
    run(morph, CHANGE_S, 1);
    expect([morph.from, morph.to, morph.change, morph.settled]).toEqual([1, 1, 0, true]);
  });

  it('turns back the way it came when the first picture is wanted again', () => {
    const morph = createPictureMorph();
    morph.reset(0, 1);
    run(morph, CHANGE_S / 2, 1);
    const half = morph.change;
    morph.update(STEP, 0, true);
    expect(morph.change).toBeLessThan(half);
    expect(morph.to).toBe(1);
    run(morph, CHANGE_S, 0);
    expect([morph.from, morph.to, morph.settled]).toEqual([0, 0, true]);
  });

  it('never jumps and never stays half built, however fast the projects change', () => {
    const morph = createPictureMorph();
    morph.reset(0, 1);
    const wishes = [1, 2, 0, 4, 3, 1, 4];
    let before = { from: 0, change: 0 };
    for (let i = 0; i < 140; i += 1) {
      morph.update(STEP, wishes[Math.floor(i / 20)] ?? 4, true);
      // The picture on screen only changes hands at one end of a change.
      if (morph.from !== before.from) expect(before.change).toBeGreaterThan(0.9);
      else expect(Math.abs(morph.change - before.change)).toBeLessThan(0.1);
      before = { from: morph.from, change: morph.change };
    }
    run(morph, 2 * CHANGE_S, 4);
    expect([morph.from, morph.settled]).toEqual([4, true]);
  });

  it('is simply the next picture while nothing is on screen', () => {
    const morph = createPictureMorph();
    morph.update(STEP, 3, false);
    expect([morph.from, morph.to, morph.shown]).toEqual([3, 3, 0]);
  });
});

describe('picture panel', () => {
  const cameraPx = 1100;
  const project = (panel: ReturnType<typeof createPanel>, sx: number, sy: number) => {
    const p = new Vector3(sx * panel.width, sy * panel.height, 0).applyMatrix4(panel.matrix);
    const near = cameraPx / (cameraPx - p.z);
    return [p.x * near, p.y * near] as const;
  };

  it.each([
    ['desktop, right half', { x: 298, y: -176, width: 605, height: 378 }],
    ['wide', { x: 331, y: 216, width: 682, height: 426 }],
    ['phone, near the bottom', { x: 0, y: -313, width: 340, height: 213 }],
  ])('keeps the turned picture in its box: %s', (_name, box) => {
    const panel = createPanel();
    placePanel(panel, box, cameraPx, 0, 1);
    const corners = [-0.5, 0.5].flatMap((sx) => [-0.5, 0.5].map((sy) => project(panel, sx, sy)));
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    // One px of slack; the sway at rest adds the little that is left.
    expect(Math.min(...xs)).toBeGreaterThan(box.x - box.width / 2 - 1);
    expect(Math.max(...xs)).toBeLessThan(box.x + box.width / 2 + 1);
    expect(Math.min(...ys)).toBeGreaterThan(box.y - box.height / 2 - 1);
    expect(Math.max(...ys)).toBeLessThan(box.y + box.height / 2 + 1);
    expect(panel.width).toBeGreaterThan(0.85 * box.width);
  });

  it('lies exactly on the HTML picture before it turns', () => {
    const panel = createPanel();
    const box = { x: 298, y: -176, width: 605, height: 378 };
    placePanel(panel, box, cameraPx, 3, 0);
    expect(panel.width).toBeCloseTo(605, 6);
    expect(project(panel, -0.5, 0.5)[0]).toBeCloseTo(298 - 302.5, 6);
    expect(project(panel, -0.5, 0.5)[1]).toBeCloseTo(-176 + 189, 6);
  });
});

describe('picture textures', () => {
  it('are as sharp as the screen needs and never larger than the source', () => {
    expect(pictureTextureWidth(340, 1.5)).toBe(510);
    expect(pictureTextureWidth(200, 1)).toBe(480);
    expect(pictureTextureWidth(864, 2)).toBe(1200);
  });

  it('crop like object-fit: cover', () => {
    expect(coverRect(4 / 3, 1200, 750)).toEqual({ x: 0, y: -75, width: 1200, height: 900 });
    expect(coverRect(2, 1200, 750)).toEqual({ x: -150, y: 0, width: 1500, height: 750 });
  });
});

describe('project pictures', () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup(decode: () => Promise<void> = () => Promise.resolve()) {
    const attributes = new Map([['data-picture', '']]);
    const images = ['a', 'b'].map((name) => ({
      complete: true,
      naturalWidth: 800,
      naturalHeight: 600,
      currentSrc: `/${name}.avif`,
      decode,
    }));
    const box = { left: 0, top: 900, bottom: 1200, width: 480, height: 300 };
    const anchor = {
      getBoundingClientRect: () => box,
      closest: () => ({ hasAttribute: (key: string) => key === 'data-detail' && active === 1 }),
      querySelectorAll: () => images,
      getAttribute: (name: string) => attributes.get(name) ?? null,
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      removeAttribute: (name: string) => attributes.delete(name),
    };
    let active = 0;
    const page = { moving: false, opacity: '1' };
    vi.stubGlobal('getComputedStyle', () => page);
    vi.stubGlobal('document', {
      body: {},
      documentElement: { hasAttribute: () => page.moving },
      querySelector: () => anchor,
      createElement: () => ({ getContext: () => ({ drawImage: () => undefined }) }),
    });
    let share = 0;
    const disposed: Texture[] = [];
    const uploaded: Texture[] = [];
    const errors: unknown[] = [];
    const pictures = createProjectPictures({
      three: {
        capabilities: { getMaxAnisotropy: () => 16 },
        initTexture: (texture: Texture) => {
          uploaded.push(texture);
          texture.addEventListener('dispose', () => disposed.push(texture));
        },
      } as never,
      camera: new PerspectiveCamera(40, 1.6, 0.1, 50),
      orbit: {
        uniforms: { uOrbit: { value: 1 }, uOrbitSize: { value: new Vector4() } },
        workShare: () => share,
      } as never,
      onError: (error) => errors.push(error),
    });
    const frames = async (count: number): Promise<void> => {
      for (let i = 0; i < count; i += 1) {
        pictures.update(
          { delta: STEP, time: i * STEP, frame: i },
          { width: 1280, height: 800, margin: 0, pixelRatio: 2 },
        );
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      }
    };
    return {
      page,
      pictures,
      images,
      attributes,
      box,
      frames,
      disposed,
      uploaded,
      errors,
      set: (next: { active?: number; share?: number }) => {
        active = next.active ?? active;
        share = next.share ?? share;
      },
    };
  }

  it('fades with the page during a transition, and only then', async () => {
    const { page, pictures, box, frames, set } = setup();
    const opacity = () => pictures.mesh.material.uniforms.uPictureOpacity?.value;
    pictures.setLive(true);
    box.top = 200;
    box.bottom = 500;
    set({ share: 1 });
    await frames(8);
    expect(pictures.mesh.visible).toBe(true);
    page.opacity = '0.7';
    await frames(1);
    expect(opacity()).toBe(1);
    page.moving = true;
    await frames(1);
    expect(opacity()).toBe(0.7);
    page.moving = false;
    await frames(1);
    expect(opacity()).toBe(1);
  });

  it('takes over only once every picture is ready, and shows the selected one', async () => {
    const { pictures, attributes, box, frames, uploaded, set } = setup();
    await frames(5);
    expect(uploaded).toHaveLength(0);
    pictures.setLive(true);
    await frames(1);
    expect(attributes.get('data-picture')).toBe('');
    await frames(5);
    expect(uploaded).toHaveLength(2);
    // Loading off screen must not hide the fallback ahead of a jump.
    expect(attributes.get('data-picture')).toBe('');
    expect(pictures.mesh.visible).toBe(false);
    set({ active: 1, share: 1 });
    box.top = 200;
    box.bottom = 500;
    await frames(24);
    expect(attributes.get('data-picture-settled')).toBe('1');
    expect(pictures.uniforms.uPictureA.value).toBe(uploaded[1]);
    Object.assign(box, { top: -400, bottom: -100 });
    await frames(1);
    expect(pictures.mesh.visible).toBe(false);
    expect(pictures.uniforms.uPictures.value).toBe(1);
    set({ share: 0 });
    await frames(1);
    expect(pictures.uniforms.uPictures.value).toBe(0);
  });

  it('draws on the first visible frame even when the orbit is still in the tunnel', async () => {
    const { pictures, attributes, box, frames, set } = setup();
    pictures.setLive(true);
    await frames(5);
    for (const [top, share] of [
      [680, 0],
      [180, 1],
      [-260, 0.3],
      [320, 0],
    ] as const) {
      Object.assign(box, { top, bottom: top + box.height });
      set({ share });
      await frames(1);
      expect(pictures.mesh.visible).toBe(true);
      expect(attributes.get('data-picture')).toBe('webgl');
      expect(pictures.uniforms.uPictureA.value).not.toBeNull();
    }
    await frames(20);
    expect(attributes.get('data-picture-settled')).toBe('0');
    set({ active: 1 });
    await frames(8);
    expect(pictures.uniforms.uPictureChange.value).toBeGreaterThan(0.4);
    set({ active: 0 });
    await frames(9);
    expect(attributes.get('data-picture-settled')).toBe('0');
    set({ active: 1 });
    await frames(20);
    expect(attributes.get('data-picture-settled')).toBe('1');
  });

  it('keeps HTML while the detail loads and restores it outside the viewport', async () => {
    const { pictures, attributes, images, box, frames, uploaded } = setup();
    const detail = images[1];
    if (!detail) throw new Error('Missing detail');
    detail.complete = false;
    Object.assign(box, { top: 100, bottom: 400 });
    pictures.setLive(true);
    await frames(30);
    expect(uploaded).toHaveLength(1);
    expect(attributes.get('data-picture')).toBe('');
    detail.complete = true;
    await frames(3);
    expect(pictures.mesh.visible).toBe(true);
    Object.assign(box, { top: -400, bottom: -100 });
    await frames(1);
    expect(attributes.get('data-picture')).toBe('');
    expect(pictures.mesh.visible).toBe(false);
    Object.assign(box, { top: 0, bottom: 300 });
    await frames(1);
    expect(pictures.mesh.visible).toBe(true);
    expect(uploaded).toHaveLength(2);
  });

  it('ignores a decode finishing after navigation and rebuilds on return', async () => {
    const pending = Promise.withResolvers<undefined>();
    const { pictures, attributes, box, frames, uploaded, disposed } = setup(() => pending.promise);
    Object.assign(box, { top: 150, bottom: 450 });
    pictures.setLive(true);
    await frames(1);
    const home = document.body;
    const query = document.querySelector;
    Object.assign(document, { body: {}, querySelector: () => null });
    await frames(1);
    pending.resolve(undefined);
    await frames(2);
    expect(uploaded).toHaveLength(0);
    expect(attributes.get('data-picture')).toBe('');
    Object.assign(document, { body: home, querySelector: query });
    await frames(25);
    expect(attributes.get('data-picture-settled')).toBe('0');
    expect(uploaded).toHaveLength(2);
    Object.assign(document, { body: {}, querySelector: () => null });
    await frames(1);
    expect(disposed).toEqual(uploaded);
    expect(attributes.get('data-picture')).toBe('');
    expect(pictures.mesh.visible).toBe(false);
  });

  it('gives the HTML pictures back at once and frees the textures', async () => {
    const { pictures, attributes, box, frames, uploaded, disposed } = setup();
    // On screen when the FX starts: the picture is there from the first frame.
    box.top = 200;
    box.bottom = 500;
    pictures.setLive(true);
    await frames(6);
    expect(pictures.mesh.visible).toBe(true);
    pictures.setLive(false);
    expect(attributes.get('data-picture')).toBe('');
    expect(attributes.has('data-picture-settled')).toBe(false);
    expect(pictures.mesh.visible).toBe(false);
    expect(disposed).toEqual(uploaded);
    // After a restored context they are built again.
    pictures.setLive(true);
    await frames(6);
    expect(attributes.get('data-picture')).toBe('webgl');
    expect(uploaded).toHaveLength(4);
    pictures.dispose();
    expect(disposed).toHaveLength(4);
  });

  it('leaves the HTML pictures alone while they are far away or cannot be read', async () => {
    const far = setup();
    far.box.top = 5000;
    far.box.bottom = 5300;
    far.pictures.setLive(true);
    await far.frames(6);
    expect(far.uploaded).toHaveLength(0);
    vi.unstubAllGlobals();

    const broken = setup(() => Promise.reject(new Error('broken image')));
    broken.pictures.setLive(true);
    await broken.frames(20);
    expect(broken.attributes.get('data-picture')).toBe('');
    // Reported once per image, not once per frame.
    expect(broken.errors).toHaveLength(2);
  });
});
