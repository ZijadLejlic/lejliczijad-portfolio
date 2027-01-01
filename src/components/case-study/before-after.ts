// Pure rules for the BeforeAfter slider (P1.DS.24): where the divider sits, how keys and the
// pointer move it, and what a screen reader hears. No DOM, so unit tests cover all of it.
import { inLocale, type SiteLocale } from '@/lib/i18n';

/** Root of a comparison. */
export const BEFORE_AFTER_ATTR = 'data-before-after';
/** `static` (two columns, no JS yet or none at all) or `interactive` (slider running). */
export const BEFORE_AFTER_STATE_ATTR = 'data-before-after-state';
/** The area that takes pointer drags: both images stacked. */
export const BEFORE_AFTER_STAGE_ATTR = 'data-before-after-stage';
/** The focusable role="slider" handle. */
export const BEFORE_AFTER_HANDLE_ATTR = 'data-before-after-handle';
/** Set on the root while a pointer drags the divider. */
export const BEFORE_AFTER_DRAGGING_ATTR = 'data-before-after-dragging';
/** Labels the handle reads back in its value text. */
export const BEFORE_LABEL_ATTR = 'data-before-label';
export const AFTER_LABEL_ATTR = 'data-after-label';

/** Custom property (unitless 0–100) that clips the before image and moves the divider. */
export const POSITION_PROPERTY = '--before-after-position';

export const POSITION_MIN = 0;
export const POSITION_MAX = 100;
/** Where the divider starts: both sides equally visible. */
export const POSITION_DEFAULT = 50;
/** One arrow key press. */
export const POSITION_STEP = 1;
/** Page Up/Down and Shift + arrow. */
export const POSITION_PAGE_STEP = 10;

/** Keeps a position inside 0–100; anything that is not a finite number goes to the default. */
export function clampPosition(value: number): number {
  if (!Number.isFinite(value)) return POSITION_DEFAULT;
  return Math.min(POSITION_MAX, Math.max(POSITION_MIN, value));
}

/** The whole-number value the slider reports (aria-valuenow). */
export function reportedPosition(position: number): number {
  return Math.round(clampPosition(position));
}

/**
 * New position after a key press on the handle, or `null` when the key is not the slider's (so
 * Tab and everything else keep working). Right and Up show more of the before side, matching the
 * divider moving right; this is the ARIA slider pattern.
 */
export function keyPosition(key: string, current: number, shiftKey = false): number | null {
  const step = shiftKey ? POSITION_PAGE_STEP : POSITION_STEP;
  // Arrow steps start from the reported value, so a drag to 37.6 plus Right gives 39, not 38.6.
  const from = reportedPosition(current);
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clampPosition(from + step);
    case 'ArrowLeft':
    case 'ArrowDown':
      return clampPosition(from - step);
    case 'PageUp':
      return clampPosition(from + POSITION_PAGE_STEP);
    case 'PageDown':
      return clampPosition(from - POSITION_PAGE_STEP);
    case 'Home':
      return POSITION_MIN;
    case 'End':
      return POSITION_MAX;
    default:
      return null;
  }
}

/** Position under a pointer at `clientX` over a stage that starts at `left` and is `width` wide. */
export function pointerPosition(clientX: number, left: number, width: number): number {
  if (!(width > 0)) return POSITION_DEFAULT;
  return clampPosition(((clientX - left) / width) * 100);
}

/** What a screen reader hears for the value: "Before 60%, After 40%". */
export function positionValueText(
  position: number,
  beforeLabel: string,
  afterLabel: string,
): string {
  const shown = reportedPosition(position);
  return `${beforeLabel} ${shown}%, ${afterLabel} ${POSITION_MAX - shown}%`;
}

/** Accessible name of the handle. */
export function handleLabel(
  beforeLabel: string,
  afterLabel: string,
  locale: SiteLocale = 'en',
): string {
  return inLocale(
    locale,
    `${beforeLabel} and ${afterLabel} divider`,
    `Granica između slika: ${beforeLabel} i ${afterLabel}`,
  );
}

/**
 * Id for the caption the handle points at with aria-describedby. Derived from the caption so the
 * build is deterministic; two comparisons with the same caption on one page would be confusing
 * for readers anyway.
 */
export function beforeAfterCaptionId(caption: string): string {
  const slug = caption
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\da-z]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');
  return `before-after-${slug === '' ? 'caption' : slug}`;
}

/** Fails the build on labels a reader could not tell apart or would not hear at all. */
export function validateLabels(beforeLabel: string, afterLabel: string): [string, string] {
  const before = beforeLabel.trim();
  const after = afterLabel.trim();
  if (before === '' || after === '') {
    throw new Error('BeforeAfter: beforeLabel and afterLabel must not be empty.');
  }
  if (before.toLowerCase() === after.toLowerCase()) {
    throw new Error(`BeforeAfter: beforeLabel and afterLabel must differ ("${before}").`);
  }
  return [before, after];
}
