// The site mark (P1.SEO.04): a geometric "Z" on the page background, bars in the text colour and
// the diagonal in the accent. It stays readable at 16 px, where the wordmark would not. Colours are
// the tokens from src/styles/tokens.css (a unit test keeps them equal).

export const MARK_COLORS = {
  bg: '#050507',
  text: '#F4F4F6',
  accent: '#4D7CFF',
} as const;

export type MarkVariant =
  /** Rounded tile with the page colour, for the tab icon and the PWA `any` icons. */
  | 'tile'
  /** Square, edge to edge: Apple and Android round or mask it themselves. */
  | 'full'
  /** Like `full`, with the Z inside the 80 % safe zone that maskable icons require. */
  | 'maskable';

const VIEW = 64;

export function markSvg(variant: MarkVariant): string {
  // Z geometry in a 64 × 64 box; maskable shrinks it into the safe zone around the centre.
  const scale = variant === 'maskable' ? 0.78 : 1;
  const t = (VIEW * (1 - scale)) / 2;
  const radius = variant === 'tile' ? 14 : 0;
  const { bg, text, accent } = MARK_COLORS;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}" width="${VIEW}" height="${VIEW}">`,
    `<rect width="${VIEW}" height="${VIEW}" rx="${radius}" fill="${bg}"/>`,
    `<g transform="translate(${t} ${t}) scale(${scale})">`,
    // Bars and diagonal meet edge to edge, so the diagonal never pokes past the bar ends.
    `<rect x="18" y="16" width="28" height="7" fill="${text}"/>`,
    `<rect x="18" y="41" width="28" height="7" fill="${text}"/>`,
    `<polygon points="46,23 35.5,23 18,41 28.5,41" fill="${accent}"/>`,
    `</g>`,
    `</svg>`,
  ].join('');
}
