// Self-drawing service icons on Home (P1.HOME.14): the pure half. The markup holds complete icons;
// only service-icons-controller.ts hides a stroke, for as long as it is being drawn, so without JS
// or with reduced motion there is nothing to undo.
//
// `stroke-dashoffset` is not a compositor property (AGENTS.md §6.3 allows only transform and
// opacity). It is the approved exception for these six icons of 24 px: each repaint is tiny, runs
// once on entry and once per opened row.

import { REVEAL_STAGGER_S } from '@/lib/motion';

/** Marks an icon the controller may draw. */
export const DRAW_ICON_ATTRIBUTE = 'data-draw-icon';

/** Matches --dur-slow and --ease-in-out in tokens.css; Web Animations cannot read them. */
export const DRAW_DURATION_MS = 700;
export const DRAW_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)';

/** The list reveal starts when its top passes 88 % of the viewport (REVEAL_START); so do icons. */
export const DRAW_ROOT_MARGIN = '0px 0px -12% 0px';

/** Clears the round cap, which would otherwise show as a dot before the line starts. */
const CAP_CLEARANCE = 2;

/** Keyframes that draw a stroke of the given length (SVG user units) from its start to its end. */
export function drawKeyframes(length: number): Keyframe[] {
  const dash = `${length} ${length + 2 * CAP_CLEARANCE}`;
  return [
    { strokeDasharray: dash, strokeDashoffset: `${length + CAP_CLEARANCE}` },
    { strokeDasharray: dash, strokeDashoffset: '0' },
  ];
}

/** Delay of a row on entry, so the icons follow the rows as the list reveal brings them in. */
export function entryDelayMs(index: number, rows: number): number {
  return rows > 1 ? (index / (rows - 1)) * REVEAL_STAGGER_S * 1000 : 0;
}
