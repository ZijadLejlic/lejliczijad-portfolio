// Text normalization shared by the form schemas (tech.md §9.1, step 6). Runs on the client too, so
// the browser shows the same errors the server would return.

// C0 controls except TAB and LF, DEL and C1 controls. CR is folded to LF before this check.
// eslint-disable-next-line no-control-regex -- matching control characters is the point here
const CONTROL_EXCEPT_TAB_LF = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/u;
// Every C0/C1 control plus the Unicode line and paragraph separators: none belong in one-line fields.
// eslint-disable-next-line no-control-regex -- matching control characters is the point here
const CONTROL_OR_LINE_BREAK = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/u;
// Bidirectional embedding, override and isolate controls ("Trojan Source"): they reorder how the
// text is displayed in the notification email, so what Zijad reads would differ from what was sent.
const BIDI_CONTROL = /[\u202A-\u202E\u2066-\u2069]/u;
// Zero-width space, word joiner and BOM: invisible, so they only hide or split words. ZWJ and ZWNJ
// stay, because emoji sequences and some scripts need them.
const INVISIBLE = /[\u200B\u2060\uFEFF]/gu;

// Half of a surrogate pair. It is not a character, and it cannot be encoded as UTF-8, so the email
// provider could refuse the whole email because of it (P3.SEC.11).
const LONE_SURROGATE = /\p{Surrogate}/u;
// Everything that draws nothing: default ignorables (soft hyphen, Hangul fillers, direction marks,
// tag characters), spaces, controls and the blank Braille pattern.
const DRAWS_NOTHING = /[\p{Default_Ignorable_Code_Point}\p{Z}\p{Cc}\u2800]/gu;

/** NFC first, so the same text always has the same length and the same bytes in the email. */
function canonical(value: string): string {
  return value.normalize('NFC').replace(INVISIBLE, '');
}

/** One-line field: NFC, invisible characters removed, whitespace runs collapsed, trimmed. */
export function normalizeLine(value: string): string {
  return canonical(value)
    .replace(/[ \t\u00A0\u3000]+/gu, ' ')
    .trim();
}

/** Multi-line field: NFC, invisible characters removed, CRLF and CR folded to LF, trimmed. */
export function normalizeMultiline(value: string): string {
  return canonical(value).replace(/\r\n?/gu, '\n').trim();
}

/** True when a normalized one-line value still contains a control, line break, bidi control or half a character. */
export function hasUnsafeLineChars(value: string): boolean {
  return (
    CONTROL_OR_LINE_BREAK.test(value) || BIDI_CONTROL.test(value) || LONE_SURROGATE.test(value)
  );
}

/** True when a normalized multi-line value contains a control (other than TAB/LF), bidi control or half a character. */
export function hasUnsafeTextChars(value: string): boolean {
  return (
    CONTROL_EXCEPT_TAB_LF.test(value) || BIDI_CONTROL.test(value) || LONE_SURROGATE.test(value)
  );
}

/** False for text that would look empty in the notification email, whatever its length. */
export function hasVisibleText(value: string): boolean {
  return value.replace(DRAWS_NOTHING, '') !== '';
}
