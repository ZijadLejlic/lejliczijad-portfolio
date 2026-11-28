// The skip link (P1.DS.25) and the layout's <main> must agree on one id, so both import it from here.
export const MAIN_CONTENT_ID = 'main-content';

export const SKIP_LINK_LABEL = 'Skip to main content';

/** Attributes for the page's <main>: the link's target, focusable by script so focus follows the jump. */
export const mainContentAttributes = {
  id: MAIN_CONTENT_ID,
  tabindex: -1,
} as const;
