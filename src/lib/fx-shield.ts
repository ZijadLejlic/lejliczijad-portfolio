// Text shields over the FX canvas (P1.FX.12). A block of text marks itself with
// `data-fx-shield="<tone>"`; the vortex then never gets brighter than a ceiling behind it, so the
// text keeps WCAG AA contrast however many particles pile up there. The tone names the darkest
// text colour in the block, because that one needs the darkest background:
//
//   text   --color-text, normal size        4.5:1
//   muted  --color-text-muted               4.5:1
//   accent --color-accent (inline links)    4.5:1   (also covers --color-danger, which is lighter)
//   large  --color-text, ≥ 24 px            3:1
//
// --color-text-subtle never sits over the canvas (docs/design/contrast.md), so it has no tone.
// Pure and DOM-free: components read the attribute helper, the FX layer reads the ceilings, and the
// tests check the guarantee.

import { parseHex, relativeLuminance } from './contrast';

export const FX_SHIELD_ATTRIBUTE = 'data-fx-shield';
export const FX_SHIELD_SELECTOR = `[${FX_SHIELD_ATTRIBUTE}]`;

export const SHIELD_TONES = ['text', 'muted', 'accent', 'large'] as const;
export type ShieldTone = (typeof SHIELD_TONES)[number];

/** An empty or unknown value gets the strictest tone: a typo must never weaken the guarantee. */
export const STRICTEST_SHIELD_TONE: ShieldTone = 'accent';

/** Text colours per tone, the same values as src/styles/tokens.css (a unit test keeps them equal). */
export const SHIELD_TEXT: Readonly<Record<ShieldTone, { color: string; ratio: number }>> = {
  text: { color: '#f4f4f6', ratio: 4.5 },
  muted: { color: '#a1a1aa', ratio: 4.5 },
  accent: { color: '#4d7cff', ratio: 4.5 },
  large: { color: '#f4f4f6', ratio: 3 },
};

/** `--color-bg`: the page colour the canvas is composited over. */
export const SHIELD_PAGE_BG = '#050507';

/**
 * Headroom over the WCAG threshold. The framebuffer is 8-bit and the browser composites the canvas
 * over the page, so the ceiling aims a little higher than the bare 4.5 and 3.
 */
export const SHIELD_RATIO_MARGIN = 0.1;

/** CSS px around the element box that still gets the full ceiling (glyphs overhang tight leading). */
export const SHIELD_PAD_PX = 12;
/** CSS px over which the ceiling eases back to full brightness (as in the hero mockups). */
export const SHIELD_FEATHER_PX = 48;

const CHANNEL_MAX = 255;
const SRGB_LINEAR_THRESHOLD = 0.003_130_8;
const CONTRAST_FLARE = 0.05;

/** Linear light → sRGB-encoded value, both 0..1 (inverse of the WCAG channel transform). */
export function linearToSrgb(linear: number): number {
  const value = Math.min(Math.max(linear, 0), 1);
  return value <= SRGB_LINEAR_THRESHOLD ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

/** Reads a tone from markup; anything else is the strictest tone. */
export function parseShieldTone(value: string | null | undefined): ShieldTone {
  const tone = value?.trim();
  return (SHIELD_TONES as readonly string[]).includes(tone ?? '')
    ? (tone as ShieldTone)
    : STRICTEST_SHIELD_TONE;
}

/** Highest relative luminance a background may have for this tone's text to keep its ratio. */
export function shieldMaxLuminance(tone: ShieldTone): number {
  const { color, ratio } = SHIELD_TEXT[tone];
  const text = relativeLuminance(parseHex(color));
  return (text + CONTRAST_FLARE) / (ratio + SHIELD_RATIO_MARGIN) - CONTRAST_FLARE;
}

/**
 * Per-channel ceiling (0..1, a whole 8-bit step) for the canvas framebuffer behind this tone. The
 * browser shows framebuffer + page × (1 − alpha), so the page colour is taken off first: the
 * displayed pixel then stays at or below the grey whose luminance is `shieldMaxLuminance(tone)`.
 */
export function shieldCeiling(tone: ShieldTone): number {
  const grey = Math.floor(linearToSrgb(shieldMaxLuminance(tone)) * CHANNEL_MAX);
  const page = Math.max(...parseHex(SHIELD_PAGE_BG));
  return Math.max(grey - page, 0) / CHANNEL_MAX;
}

/**
 * Luminance cap of the static poster (P1.FX.03). The poster cannot know where text sits, so the
 * whole image is held below the strictest tone that may appear over the canvas.
 */
export function posterMaxLuminance(): number {
  return Math.min(...SHIELD_TONES.map(shieldMaxLuminance));
}

/** Attributes for a text block over the canvas; `false` renders none (e.g. on a solid surface). */
export function fxShieldAttributes(tone: ShieldTone | false): Record<string, string> {
  return tone === false ? {} : { [FX_SHIELD_ATTRIBUTE]: tone };
}
