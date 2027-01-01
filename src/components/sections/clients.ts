// Home Clients rules and copy (P1.HOME.04): which logos circle on the ring, in what order and how
// big. The logos are one-colour light versions of the files in content/intake/logos, because half of
// the originals disappear on the dark page.
import type { ImageMetadata } from 'astro';

import { caseStudyPath } from '@/layouts/case-study';
import type { SiteLocale } from '@/lib/i18n';

export const CLIENTS_COPY = {
  title: 'Who I build for',
  label: 'Clients',
  pause: 'Pause logo animation',
} as const;

/**
 * Places on the ring. Clients.astro spreads the logos with a fixed list of CSS delays (the CSP
 * allows no inline styles), so another client needs another delay there.
 */
export const CLIENT_PLACES = 8;

/** Neighbours on the ring: no two square badges and no two wide wordmarks next to each other. */
export const CLIENT_ORDER: readonly string[] = [
  'avicena',
  'karamujic-petrol',
  'limont',
  'aps-aluminium',
  'kp-bau',
  'rezervacija',
  'promax-home',
  'aligner',
];

/** Every logo covers about this many CSS px², so a wide wordmark does not outweigh a badge. */
const LOGO_AREA = 5600;
/** Keep equal to `--place-width` in Clients.astro (10rem). */
const LOGO_MAX_WIDTH = 160;

export interface ClientLogo {
  id: string;
  name: string;
  logo: ImageMetadata;
}

/** Rendered size of a logo: equal area, inside its place, and never larger than its source. */
export function clientLogoSize({ width, height }: Pick<ImageMetadata, 'width' | 'height'>): {
  width: number;
  height: number;
} {
  const ratio = width / height;
  const fitted = Math.min(Math.sqrt(LOGO_AREA * ratio), LOGO_MAX_WIDTH, width);
  return { width: Math.round(fitted), height: Math.round(fitted / ratio) };
}

export type ClientLogoShape = 'square' | 'landscape' | 'wide';

/** Phones cap the width by shape, which keeps every logo about equally tall on the short ring. */
export function clientLogoShape({
  width,
  height,
}: Pick<ImageMetadata, 'width' | 'height'>): ClientLogoShape {
  const ratio = width / height;
  if (ratio < 1.15) return 'square';
  return ratio < 1.6 ? 'landscape' : 'wide';
}

/** Clients in ring order, each with its case study once that is published. */
export function ringClients<T extends ClientLogo>(
  clients: readonly T[],
  published: ReadonlySet<string>,
  locale: SiteLocale = 'en',
): (T & { href?: string })[] {
  const ids = clients.map((client) => client.id).sort();
  if (ids.join() !== [...CLIENT_ORDER].sort().join() || ids.length !== CLIENT_PLACES) {
    throw new Error(
      `Home Clients expects exactly ${CLIENT_ORDER.join(', ')}; got ${ids.join(', ')}. ` +
        'Update CLIENT_ORDER, CLIENT_PLACES and the delays in Clients.astro together.',
    );
  }
  return [...clients]
    .sort((a, b) => CLIENT_ORDER.indexOf(a.id) - CLIENT_ORDER.indexOf(b.id))
    .map((client) => ({
      ...client,
      ...(published.has(client.id) && { href: caseStudyPath(client.id, locale) }),
    }));
}
