/**
 * Where the Home process teaser has two columns; the same width as in ProcessTeaser.astro. In its own
 * file, so the client script does not pull in the copy and the page lookup of process-teaser.ts.
 */
export const PROCESS_COLUMNS_QUERY = '(width >= 64em)';

/** Let the whole list pass through the middle 40% of the screen. On a tall display,
 * measuring just the space between the buttons used to consume all five steps in one flick. */
const SCREEN_INSET = 0.3;
export const PROCESS_STEP_MS = 200; // --dur-fast, one turn of the number reel.

export function processStepAtScroll(
  top: number,
  height: number,
  viewport: number,
  count: number,
): number {
  const distance = height + viewport * (1 - 2 * SCREEN_INSET);
  const progress = (viewport * (1 - SCREEN_INSET) - top) / Math.max(distance, 1);
  return Math.max(0, Math.min(count - 1, Math.floor(progress * count)));
}

export function nextProcessStep(current: number, target: number): number {
  return current + Math.sign(target - current);
}
