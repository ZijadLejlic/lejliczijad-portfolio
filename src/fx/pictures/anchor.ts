// The markup contract of the project pictures (P1.FX.25), without three.js so components and page
// scripts can import it. While the attribute says `webgl`, the canvas draws the pictures and the
// HTML ones are only see-through: their alt text, size and place stay (SelectedWork.astro).

export const PICTURE_ATTRIBUTE = 'data-picture';
export const PICTURE_LIVE = 'webgl';
/** Index of the picture that stands complete on the canvas; absent while one is changing. */
export const PICTURE_SETTLED_ATTRIBUTE = 'data-picture-settled';
