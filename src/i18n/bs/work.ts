// Bosnian texts of the Work listing and of the frame around a case study (P5.UP.25). The case
// studies themselves are in src/content/projects/<slug>/bs.mdx.
import type { ServiceSlug } from '@/layouts/case-study';
import type { WORK_COPY, WORK_META } from '@/layouts/work';
import type { Translation } from '@/lib/i18n';

export const WORK_COPY_BS: Translation<typeof WORK_COPY> = {
  eyebrow: 'Odabrani projekti',
  title: 'Radovi',
  lead: 'Web aplikacije, web stranice i videi koje sam uradio za klijente. Detaljne studije slučaja prolaze kroz problem, rješenje i rezultat.',
  listLabel: 'Projekti',
  videosTitle: 'Videi',
  emptyTitle: 'Još nema objavljenih projekata',
  emptyText: 'Zakažite poziv i pitajte me o mom radu.',
  emptyCta: 'Zakažite poziv',
};

export const WORK_META_BS: Translation<typeof WORK_META> = {
  title: 'Projekti: web aplikacije i web stranice — Zijad Lejlić',
  description:
    'Web aplikacije, web stranice i videi koje je uradio full-stack developer Zijad Lejlić, sa studijama slučaja kroz problem, rješenje i rezultat za klijente.',
};

/** Service names in the summary of a case study. */
export const SERVICE_LABELS_BS: Readonly<Record<ServiceSlug, string>> = {
  'web-app-development': 'Izrada web aplikacija',
  'website-development': 'Izrada web stranica',
  'promo-videos': 'Promo videi',
  'educational-videos': 'Edukativni videi',
  seo: 'SEO',
  'ai-integration': 'AI integracija',
};

/** Titles of the videos without a project, by id in the `videos` collection. */
export const VIDEO_TEXTS_BS: Readonly<Record<string, { title: string; description: string }>> = {
  'autoelektronika-coding': {
    title: 'Promo video za kodiranje vozila',
    description:
      'Promo video za Autoelektroniku Ibrišimović o kodiranju vozila Audi, BMW i Mercedes, na primjer o aktivaciji Apple CarPlaya. Bez naracije, s tekstom na ekranu.',
  },
  'autoelektronika-diagnostics': {
    title: 'Promo video za autodijagnostiku i kodiranje',
    description:
      'Promo video za Autoelektroniku Ibrišimović: autodijagnostika, kodiranje vozila, blokade i ključevi te servis ATV vozila. Bez naracije, s tekstom na ekranu.',
  },
  'edo-barber': {
    title: 'Promo video za frizerski salon',
    description:
      'Promo video za Edo Barber: fade šišanje, uređivanje brade i farbanje, novi salon i kako rezervisati termin. Bez naracije, s tekstom na ekranu.',
  },
};
