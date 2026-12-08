import { describe, expect, it } from 'vitest';

import {
  POSITION_DEFAULT,
  beforeAfterCaptionId,
  clampPosition,
  handleLabel,
  keyPosition,
  pointerPosition,
  positionValueText,
  reportedPosition,
  validateLabels,
} from '@/components/case-study/before-after';

// Pure rules of the BeforeAfter slider (P1.DS.24).

describe('clampPosition', () => {
  it('keeps values inside 0–100 and sends non-numbers to the default', () => {
    expect(clampPosition(-5)).toBe(0);
    expect(clampPosition(130)).toBe(100);
    expect(clampPosition(37.5)).toBe(37.5);
    expect(clampPosition(Number.NaN)).toBe(POSITION_DEFAULT);
    expect(clampPosition(Number.POSITIVE_INFINITY)).toBe(POSITION_DEFAULT);
  });

  it('reports whole numbers', () => {
    expect(reportedPosition(37.6)).toBe(38);
    expect(reportedPosition(-1)).toBe(0);
  });
});

describe('keyPosition', () => {
  it('moves one step with the arrows, right and up meaning more of the before side', () => {
    expect(keyPosition('ArrowRight', 50)).toBe(51);
    expect(keyPosition('ArrowUp', 50)).toBe(51);
    expect(keyPosition('ArrowLeft', 50)).toBe(49);
    expect(keyPosition('ArrowDown', 50)).toBe(49);
  });

  it('moves ten with Shift + arrow and with Page Up/Down', () => {
    expect(keyPosition('ArrowRight', 50, true)).toBe(60);
    expect(keyPosition('ArrowLeft', 50, true)).toBe(40);
    expect(keyPosition('PageUp', 50)).toBe(60);
    expect(keyPosition('PageDown', 50)).toBe(40);
  });

  it('jumps to the ends with Home and End and never leaves 0–100', () => {
    expect(keyPosition('Home', 42)).toBe(0);
    expect(keyPosition('End', 42)).toBe(100);
    expect(keyPosition('ArrowRight', 100)).toBe(100);
    expect(keyPosition('PageDown', 4)).toBe(0);
  });

  it('steps from the reported value after a drag to a fraction', () => {
    expect(keyPosition('ArrowRight', 37.6)).toBe(39);
  });

  it('ignores keys that are not the slider’s', () => {
    expect(keyPosition('Tab', 50)).toBeNull();
    expect(keyPosition('Enter', 50)).toBeNull();
    expect(keyPosition('a', 50)).toBeNull();
  });
});

describe('pointerPosition', () => {
  it('maps the pointer to a share of the stage width', () => {
    expect(pointerPosition(150, 100, 200)).toBe(25);
    expect(pointerPosition(300, 100, 200)).toBe(100);
    expect(pointerPosition(50, 100, 200)).toBe(0);
    expect(pointerPosition(400, 100, 200)).toBe(100);
  });

  it('falls back to the default for a stage with no width', () => {
    expect(pointerPosition(10, 0, 0)).toBe(POSITION_DEFAULT);
  });
});

describe('labels and text', () => {
  it('says how much of each side is shown', () => {
    expect(positionValueText(60.4, 'Before', 'After')).toBe('Before 60%, After 40%');
    expect(positionValueText(0, 'Paper', 'App')).toBe('Paper 0%, App 100%');
  });

  it('names the handle after both sides', () => {
    expect(handleLabel('Before', 'After')).toBe('Before and After divider');
  });

  it('derives a stable caption id', () => {
    expect(beforeAfterCaptionId('Paper intake form vs. the new check-in screen')).toBe(
      'before-after-paper-intake-form-vs-the-new-check-in-screen',
    );
    expect(beforeAfterCaptionId('Čekaonica — prije')).toBe('before-after-cekaonica-prije');
    expect(beforeAfterCaptionId('!!!')).toBe('before-after-caption');
    expect(beforeAfterCaptionId('a'.repeat(80))).toHaveLength('before-after-'.length + 48);
  });

  it('trims labels and rejects empty or identical ones', () => {
    expect(validateLabels(' Before ', 'After')).toEqual(['Before', 'After']);
    expect(() => validateLabels('', 'After')).toThrow(/must not be empty/);
    expect(() => validateLabels('Same', 'same')).toThrow(/must differ/);
  });
});
