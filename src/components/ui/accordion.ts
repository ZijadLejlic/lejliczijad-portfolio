// Pure helpers for Accordion and AccordionItem (P1.DS.18).

/** Same shape rule as form ids: starts with a letter, so `#id` anchors and `aria-*` refs stay valid. */
const ITEM_ID = /^[a-z][\w-]*$/i;

/**
 * An item without a summary would render an unlabelled, unreachable control, so the build fails
 * instead. Returns the trimmed summary.
 */
export function requireSummary(summary: string | undefined): string {
  const trimmed = summary?.trim() ?? '';
  if (trimmed === '') {
    throw new Error('AccordionItem needs a non-empty `summary`.');
  }
  return trimmed;
}

/** Validates the optional anchor id of an item (FAQ deep links, P2.PAGES.02). */
export function validateItemId(id: string | undefined): string | undefined {
  if (id === undefined) return undefined;
  if (!ITEM_ID.test(id)) {
    throw new Error(
      `AccordionItem id "${id}" must start with a letter (letters, digits, - and _).`,
    );
  }
  return id;
}
