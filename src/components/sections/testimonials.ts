// Home Testimonials data (P1.HOME.08, prd.md §7.1). The quotes live in the testimonials collection
// (verbatim, consent: true); this file only holds the copy around them and the pick for Home. No Clutch or
// Google links yet: the profiles do not exist (P0.ACC.10–11).

export const TESTIMONIALS_COPY = {
  eyebrow: 'Testimonials',
  title: 'What changed for my clients',
  label: 'Client testimonials',
} as const;

/**
 * The quotes shown on Home, in this order (P5.UP.13). The others stay on their case studies.
 */
export const HOME_TESTIMONIAL_IDS: readonly string[] = [
  'avicena-owner',
  'karamujic-petrol-owner',
  'limont-owner',
  'rezervacija-owner',
];

/** A listed id without an entry fails the build rather than silently shortening the row. */
export function homeTestimonials<T extends { id: string }>(items: readonly T[]): T[] {
  return HOME_TESTIMONIAL_IDS.map((id) => {
    const item = items.find((entry) => entry.id === id);
    if (!item) throw new Error(`Home testimonials: no entry with id "${id}".`);
    return item;
  });
}
