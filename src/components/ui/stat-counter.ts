// Pure rules for StatCounter (P1.DS.17): what a stat needs, how its number is written, and how far
// the count has come after a given time. No DOM, so unit tests cover all of it.

/** How long the count takes. Long enough to read as motion, short enough never to feel like waiting. */
export const STAT_COUNT_DURATION_MS = 1400;

/** Most decimals a stat may show; more would be false precision for a portfolio number. */
export const STAT_MAX_DECIMALS = 3;

/** Prefix and suffix are short symbols ("€", "%", "+", "k"), not sentences. */
const AFFIX_MAX_LENGTH = 6;

/** Root of a counter; its value is the final number as text. */
export const STAT_ATTR = 'data-stat-counter';
/** The element whose text the count rewrites. */
export const STAT_NUMBER_ATTR = 'data-stat-number';
/** Digits after the decimal point, read back by the controller to format each step. */
export const STAT_DECIMALS_ATTR = 'data-stat-decimals';
/** `idle` (final number shown), `waiting` (zero, off screen), `counting`, `done`. */
export const STAT_STATE_ATTR = 'data-stat-state';

export interface StatInput {
  /** The final number. Counted up to from 0. */
  value: number;
  /** What the number measures ("projects shipped"). */
  label: string;
  /** Where the number comes from (content/intake/*). Required, never rendered (AGENTS.md §7). */
  source: string;
  /** Digits after the decimal point. */
  decimals?: number;
  /** Symbol before the number ("€"). Static, not counted. */
  prefix?: string;
  /** Symbol after the number ("%", "+", "k"). Static, not counted. */
  suffix?: string;
  /** Rough numbers get "~" (AGENTS.md §7); screen readers hear "about". */
  approximate?: boolean;
}

export interface StatParts {
  /** Shown before the number: "~" and the prefix. */
  before: string;
  /** The number at its final value, formatted. */
  number: string;
  /** Shown after the number. */
  after: string;
  /** What a screen reader says for the whole figure. */
  spoken: string;
  /** The whole figure as drawn when the count is done. */
  final: string;
}

/** `1234.5` → "1,234.5" (US format, like the rest of the site). */
export function formatStatNumber(value: number, decimals: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: true,
  }).format(value);
}

/**
 * Fails the build on a stat that would mislead or read badly: a number that is not finite or is
 * negative, a missing label or source, odd decimals or a long prefix or suffix. Returns the
 * input with its text trimmed and the defaults applied.
 */
export function validateStat(input: StatInput): Required<StatInput> {
  const label = input.label.trim();
  const source = input.source.trim();
  const decimals = input.decimals ?? 0;
  const prefix = input.prefix?.trim() ?? '';
  const suffix = input.suffix?.trim() ?? '';

  if (!Number.isFinite(input.value) || input.value < 0) {
    throw new Error(`StatCounter "${label}": value must be a finite number, 0 or more.`);
  }
  if (label === '') throw new Error('StatCounter needs a non-empty `label`.');
  if (source === '') {
    throw new Error(`StatCounter "${label}": source must not be empty (AGENTS.md §7).`);
  }
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > STAT_MAX_DECIMALS) {
    throw new Error(
      `StatCounter "${label}": decimals must be a whole number from 0 to ${STAT_MAX_DECIMALS}.`,
    );
  }
  if (prefix.length > AFFIX_MAX_LENGTH || suffix.length > AFFIX_MAX_LENGTH) {
    throw new Error(
      `StatCounter "${label}": prefix and suffix are short symbols (up to ${AFFIX_MAX_LENGTH} characters).`,
    );
  }

  return {
    value: input.value,
    label,
    source,
    decimals,
    prefix,
    suffix,
    approximate: input.approximate ?? false,
  };
}

/** Splits a stat into the parts the component draws and the sentence a screen reader gets. */
export function statParts(input: Required<StatInput>): StatParts {
  const number = formatStatNumber(input.value, input.decimals);
  const before = `${input.approximate ? '~' : ''}${input.prefix}`;
  const after = input.suffix;
  return {
    before,
    number,
    after,
    spoken: `${input.approximate ? 'about ' : ''}${input.prefix}${number}${after}`,
    final: `${before}${number}${after}`,
  };
}

/** Ease-out quart: quick to start, slow to settle, so the final digits are readable. */
export function easeOutQuart(t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return 1 - (1 - clamped) ** 4;
}

/** The number to show `elapsedMs` into a count of `durationMs`; exactly `target` once finished. */
export function countedValue(
  target: number,
  elapsedMs: number,
  durationMs: number = STAT_COUNT_DURATION_MS,
): number {
  if (!(durationMs > 0) || elapsedMs >= durationMs) return target;
  return target * easeOutQuart(elapsedMs / durationMs);
}
