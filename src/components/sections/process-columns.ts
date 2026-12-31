/**
 * Where the Home process teaser has two columns; the same width as in ProcessTeaser.astro. In its own
 * file, so the client script does not pull in the copy and the page lookup of process-teaser.ts.
 */
export const PROCESS_COLUMNS_QUERY = '(width >= 64em)';
