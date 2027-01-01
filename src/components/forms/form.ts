// Shared rules for the form fields (P1.DS.21). Pure, so the build can reject a field that would
// be inaccessible and Svelte islands (P1.CONT.03) can reuse the same ids and counter logic.
// Styles: src/styles/form.css.

import { fxShieldAttributes } from '@/lib/fx-shield';
import { inLocale, type SiteLocale } from '@/lib/i18n';

/**
 * Text shield for a field's root (P1.FX.12): label, hint and error sit on the FX canvas, and the
 * error colour (--color-danger) is darker than muted, so the field takes the accent ceiling. Svelte
 * forms spread the same attributes on their field roots.
 */
export const FIELD_SHIELD = fxShieldAttributes('accent');

const FIELD_ID = /^[A-Za-z][\w-]*$/;

/** Ids of the elements a field points at; derived from the control's id so they never collide. */
export interface FieldIds {
  control: string;
  hint: string;
  error: string;
}

export function fieldIds(id: string): FieldIds {
  if (!FIELD_ID.test(id)) {
    throw new Error(
      `Form field id "${id}" must start with a letter and use only letters, digits, "_" or "-".`,
    );
  }
  return { control: id, hint: `${id}-hint`, error: `${id}-error` };
}

/** A control without a visible label has no accessible name; refuse it at build time. */
export function requireLabel(label: string | undefined, id: string): string {
  const trimmed = label?.trim();
  if (!trimmed) throw new Error(`Form field "${id}" needs a visible label.`);
  return trimmed;
}

export interface DescribedByInput {
  hint?: boolean;
  error?: boolean;
}

/**
 * Value of `aria-describedby`: the hint and, only while there is one, the error. The counter is left out on purpose: its text
 * goes stale between keystrokes, so it is announced through its own live region instead.
 * Order is reading order. `undefined` when nothing applies, so no empty attribute is rendered.
 */
export function describedBy(id: string, parts: DescribedByInput): string | undefined {
  const ids = fieldIds(id);
  const list = [parts.hint ? ids.hint : undefined, parts.error ? ids.error : undefined].filter(
    (value): value is string => value !== undefined,
  );
  return list.length > 0 ? list.join(' ') : undefined;
}

/** `aria-invalid` value: only ever `"true"` or absent (`"false"` is noise for screen readers). */
export function ariaInvalid(error: string | undefined): 'true' | undefined {
  return error?.trim() ? 'true' : undefined;
}

export const TEXT_INPUT_TYPES = ['text', 'email', 'tel', 'url', 'search', 'number'] as const;
export type TextInputType = (typeof TEXT_INPUT_TYPES)[number];

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Fraction of the limit at which the counter starts to warn and announce itself. */
export const COUNTER_NEAR_RATIO = 0.9;

export type CounterLevel = 'ok' | 'near' | 'limit';

export interface CounterState {
  length: number;
  max: number;
  remaining: number;
  /** Visible text, e.g. `120 / 5000`. */
  text: string;
  level: CounterLevel;
  /** Spoken through the live region. Empty while far from the limit, so typing stays quiet. */
  announcement: string;
}

/** Counter for a textarea. Length is measured like `maxlength`: UTF-16 code units. */
export function counterState(length: number, max: number, locale: SiteLocale = 'en'): CounterState {
  if (!Number.isInteger(max) || max <= 0)
    throw new Error('Counter max must be a positive integer.');
  const safeLength = Math.max(0, length);
  const remaining = Math.max(0, max - safeLength);
  let level: CounterLevel = 'ok';
  if (safeLength >= max) level = 'limit';
  else if (safeLength >= Math.floor(max * COUNTER_NEAR_RATIO)) level = 'near';

  let announcement = '';
  if (level === 'limit') {
    announcement = inLocale(
      locale,
      `Character limit reached (${max}).`,
      `Dostignut je najveći broj znakova (${max}).`,
    );
  } else if (level === 'near') {
    announcement = inLocale(
      locale,
      `${remaining} ${remaining === 1 ? 'character' : 'characters'} left.`,
      `Preostalo znakova: ${remaining}.`,
    );
  }
  return {
    length: safeLength,
    max,
    remaining,
    text: `${safeLength} / ${max}`,
    level,
    announcement,
  };
}

export type FormStatusState = 'idle' | 'sending' | 'success' | 'error';
