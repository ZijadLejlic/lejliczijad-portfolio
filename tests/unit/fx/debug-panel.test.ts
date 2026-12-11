import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { STATE_PRESETS } from '@/fx/core/state';
import { isDebugRequested } from '@/fx/debug/mount';
import { formatCount, formatSnapshot, type DebugSources } from '@/fx/debug/panel';

function values(sources: DebugSources): Record<string, string> {
  const result: Record<string, string> = {};
  for (const section of formatSnapshot(sources)) {
    for (const row of section.rows) result[row.id] = row.value;
  }
  return result;
}

const inputs = {
  uMouse: { value: new Vector3(1.234, 0, -0.5) },
  uMouseRadius: { value: 0.6 },
  uMouseAmount: { value: 0.5 },
  uScrollVel: { value: 0.12345 },
};

const simulation = {
  count: 65_536,
  size: { width: 256, height: 256 },
  steps: 1000,
  building: false,
  disposed: false,
  inputs,
};

const full: DebugSources = {
  capability: { quality: 'high', reason: 'auto', floatRenderTarget: 'float' },
  renderer: {
    status: 'ready',
    quality: 'medium',
    size: { width: 1280, height: 800, pixelRatio: 1.5 },
    restores: 1,
  },
  loop: { running: false, frame: 12_345, pauseReasons: new Set(['offscreen', 'hidden']) },
  governor: { fps: 58.26, quality: 'medium', recoveries: 0 },
  adaptive: true,
  tierChanges: ['medium'],
  simulation,

  state: { state: 'hero', values: STATE_PRESETS.hero, animating: true },
  face: {
    turn: { mode: 'pointer', yawDeg: 12.345, pitchDeg: -3.21 },
    scatter: { amount: 0.4567, radiusPx: 101.6 },
    intro: { phase: 'playing', progress: 0.4321 },
    dissolve: 0.256,
    vortexWeight: 0.734,
    vortexQuiet: 0.451,
  },
};

describe('isDebugRequested', () => {
  it('is true only for ?fx=debug', () => {
    expect(isDebugRequested('?fx=debug')).toBe(true);
    expect(isDebugRequested('?fx=DEBUG')).toBe(true);
    expect(isDebugRequested('?fx=high')).toBe(false);
    expect(isDebugRequested('?fx=off')).toBe(false);
    expect(isDebugRequested('')).toBe(false);
    expect(isDebugRequested('?debug=1')).toBe(false);
  });
});

describe('formatCount', () => {
  it('uses US thousands separators', () => {
    expect(formatCount(131_072)).toBe('131,072');
    expect(formatCount(0)).toBe('0');
  });
});

describe('formatSnapshot', () => {
  it('shows nothing when no source is attached', () => {
    expect(formatSnapshot({})).toEqual([]);
  });

  it('formats FPS, tier, particles and parameters', () => {
    const v = values(full);
    expect(v['fps']).toBe('58.3');
    expect(v['tier']).toBe('medium');
    expect(v['detected']).toBe('high (auto)');
    expect(v['adaptive']).toBe('on');
    expect(v['tier-changes']).toBe('medium');
    expect(v['frames']).toBe('12,345');
    expect(v['particles']).toBe('65,536');
    expect(v['texture']).toBe('256×256');
    expect(v['size']).toBe('1280×800 @1.5');
    expect(v['restores']).toBe('1');
    expect(v['loop']).toBe('paused (hidden, offscreen)');
    expect(v['state']).toBe('hero');
    expect(v['tween']).toBe('running');
    expect(v['uDim']).toBe('0.150');
    expect(v['uSpeed']).toBe('0.800');
    expect(v['mouse']).toBe('0.50 at 1.23, -0.50');
    expect(v['scroll']).toBe('0.123');
  });

  it('reports the unmeasured and idle cases', () => {
    const v = values({
      ...full,
      governor: { fps: null, quality: 'high', recoveries: 0 },
      adaptive: false,
      tierChanges: [],
      loop: { running: true, frame: 0, pauseReasons: new Set() },
      simulation: {
        ...simulation,
        disposed: true,
        building: true,
        inputs: { ...inputs, uMouseAmount: { value: 0 } },
      },
    });
    expect(v['fps']).toBe('–');
    expect(v['adaptive']).toBe('off (forced tier)');
    expect(v['tier-changes']).toBe('none');
    expect(v['loop']).toBe('running');
    expect(v['particles']).toBe('0');
    expect(v['building']).toBe('yes');
    expect(v['mouse']).toBe('off');
  });

  it('shows an idle loop with no pause reason, and the static tier after a drop', () => {
    const v = values({
      loop: { running: false, frame: 3, pauseReasons: new Set() },
      governor: { fps: 30, quality: 'static', recoveries: 1 },
    });
    expect(v['loop']).toBe('idle');
    expect(v['tier']).toBe('static');
  });

  it('shows what turns the head and by how much (P1.FACE.07)', () => {
    const v = values(full);
    expect(v['face-turn']).toBe('pointer');
    expect(v['face-yaw']).toBe('12.3');
    expect(v['face-pitch']).toBe('-3.2');
  });

  it('shows the hover scatter amount and radius (P1.FACE.08)', () => {
    const v = values(full);
    expect(v['face-scatter']).toBe('0.46');
    expect(v['face-scatter-radius']).toBe('102');
  });

  it('shows the intro phase and progress (P1.FACE.06)', () => {
    const v = values(full);
    expect(v['face-intro']).toBe('playing');
    expect(v['face-intro-progress']).toBe('0.43');
  });

  it('shows the scroll dissolve (P1.FACE.09)', () => {
    expect(values(full)['face-dissolve']).toBe('0.26');
  });

  it('shows how far the vortex disk is around the head (P1.FACE.12)', () => {
    expect(values(full)['face-vortex']).toBe('0.73');
    expect(values(full)['face-vortex-quiet']).toBe('0.45');
  });

  it('keeps row ids unique across sections', () => {
    const ids = formatSnapshot(full).flatMap((s) => s.rows.map((r) => r.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
