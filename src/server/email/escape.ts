// Output encoding for transactional email (tech.md §10, AGENTS.md §6.5). Every dynamic value in an
// email body goes through escapeHtml(); anything that reaches a header goes through headerText() or
// safeReplyTo(), so a visitor can never add a header, a recipient or markup.

import { z } from 'astro/zod';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes text for HTML element content and quoted attribute values. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, (char) => HTML_ESCAPES[char] ?? char);
}

/** Escaped text with line breaks kept as `<br>` (email clients do not all honor pre-wrap). */
export function escapeMultiline(value: string): string {
  return escapeHtml(value).replace(/\r\n?|\n/gu, '<br>\n');
}

// Every C0/C1 control (CR and LF included), the Unicode line separators and bidi controls.
// eslint-disable-next-line no-control-regex -- matching control characters is the point here
const UNSAFE_HEADER_CHARS = /[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]+/gu;

/** Longest user-supplied fragment allowed in a header (tech.md §10: the name in the subject). */
export const HEADER_TEXT_MAX = 60;

/**
 * Makes user text safe for a header value: controls and line breaks become a space (so CRLF can
 * never start a new header), whitespace collapses, and the result is cut to `max` characters
 * without splitting a surrogate pair.
 */
export function headerText(value: string, max = HEADER_TEXT_MAX): string {
  const flat = value.replace(UNSAFE_HEADER_CHARS, ' ').replace(/\s+/gu, ' ').trim();
  const chars = Array.from(flat);
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join('')
        .trimEnd()}…`
    : flat;
}

const replyToSchema = z.email().max(254);
// A bare address has none of these; each would let one value act as a display name, a second
// recipient or a new header line.
const ADDRESS_LIST_CHARS = /[\s,;<>"()\\]/u;

/**
 * The visitor's address for `Reply-To`, or `undefined` when it is not a single, plain, ASCII email
 * address. The schema already validated it; this is the last check right before it becomes a header.
 */
export function safeReplyTo(email: string): string | undefined {
  if (ADDRESS_LIST_CHARS.test(email)) return undefined;
  return replyToSchema.safeParse(email).success ? email : undefined;
}
