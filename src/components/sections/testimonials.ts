// Home Testimonials data (P1.HOME.08, prd.md §7.1). The quotes live in the testimonials collection
// (verbatim, consent: true); this file only holds the copy around them and their order. No Clutch or
// Google links yet: the profiles do not exist (P0.ACC.10–11).

export const TESTIMONIALS_COPY = {
  eyebrow: 'Testimonials',
  title: 'What changed for my clients',
  lead: 'In their own words. The originals are in Bosnian, each with an English translation.',
  label: 'Client testimonials',
} as const;

/** Keeps two quotes by the same person apart. Ids not listed here follow in id order. */
export const HOME_TESTIMONIAL_ORDER: readonly string[] = [
  'avicena-owner',
  'kp-bau-owner',
  'rezervacija-owner',
  'karamujic-petrol-owner',
  'aligner-owner',
  'limont-owner',
];

export function orderTestimonials<T extends { id: string }>(items: readonly T[]): T[] {
  const rank = (id: string): number => {
    const index = HOME_TESTIMONIAL_ORDER.indexOf(id);
    return index === -1 ? HOME_TESTIMONIAL_ORDER.length : index;
  };
  return [...items].sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}
