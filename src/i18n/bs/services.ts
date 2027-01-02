// Bosnian texts of the services, on Home and on /bs/services (P5.UP.25).
import type { SERVICES_COPY, ServiceSlug } from '@/components/sections/services';
import type {
  SERVICES_INDEX_COPY,
  SERVICES_INDEX_META,
  SERVICE_OVERVIEWS,
} from '@/layouts/services-index';
import type { Translation } from '@/lib/i18n';

export const SERVICES_COPY_BS: Translation<typeof SERVICES_COPY> = {
  eyebrow: 'Usluge',
  title: 'Šta mogu napraviti za vas',
  alsoLabel: 'Također radim',
  exampleLabel: 'Primjer:',
  linkLabel: 'Detalji usluge',
};

export interface ServiceTextBs {
  name: string;
  description: string;
  /** Names the project behind the "Primjer:" link. */
  example?: string;
  overviewExample?: string;
}

export const SERVICE_TEXTS_BS: Readonly<Record<ServiceSlug, ServiceTextBs>> = {
  'web-app-development': {
    name: 'Izrada web aplikacija',
    description: 'Narudžbe, zalihe, fakture i termini na jednom mjestu.',
    example: 'sistem za polikliniku Avicena',
    overviewExample: 'sistem za fakture firme Limont',
  },
  'website-development': {
    name: 'Izrada web stranica',
    description: 'Pokažite svoje proizvode i usluge i dajte kupcima način da vam se jave.',
    example: 'web stranica firme Promax Home',
    overviewExample: 'web stranica Avicena Aligner',
  },
  'promo-videos': {
    name: 'Promo videi',
    description: 'Predstavljanje proizvoda, najave i kratki videi za društvene mreže.',
  },
  'educational-videos': {
    name: 'Edukativni videi',
    description: 'Animirana objašnjenja, upute za proizvode i videi za obuku zaposlenih.',
  },
  seo: {
    name: 'Optimizacija za pretraživače (SEO)',
    description: 'Popravljam spore stranice, neispravna preusmjerenja i probleme s indeksiranjem.',
  },
  'ai-integration': {
    name: 'AI integracija',
    description: 'Pitanja i odgovori nad dokumentima, automatska obrada teksta i bolja pretraga.',
  },
};

export const SERVICES_INDEX_COPY_BS: Translation<typeof SERVICES_INDEX_COPY> = {
  title: 'Usluge',
  lead: 'Izrađujem softver po mjeri za vaš tim i javne web stranice za vaše kupce. Mogu pomoći i s videom, tehničkim SEO-om i AI funkcijama.',
  linkLabel: 'Šta je uključeno',
};

export const SERVICES_INDEX_META_BS: Translation<typeof SERVICES_INDEX_META> = {
  title: 'Izrada web aplikacija i web stranica — Zijad Lejlić',
  description:
    'Izrada web aplikacija i web stranica po mjeri za firme, uz promo i edukativne videe, tehnički SEO i AI integraciju. Radi ih programer Zijad Lejlić.',
};

export const SERVICE_OVERVIEWS_BS: Translation<typeof SERVICE_OVERVIEWS> = {
  'web-app-development':
    'Izrađujem interne poslovne sisteme i aplikacije za vaše klijente, s korisničkim računima, zajedničkim evidencijama i izvozom u PDF.',
  'website-development':
    'Dizajniram i razvijam prodajne stranice i web stranice s više podstranica, uključujući kataloge i obrasce za upit, prilagođene i mobitelu.',
  'promo-videos': 'Kratki animirani videi za kampanje i predstavljanje proizvoda.',
  'educational-videos': 'Proces ili proizvod objašnjen animacijom, titlovima ili naracijom.',
  seo: 'Rješavam duple adrese, spore slike, strukturirane podatke i preusmjerenja.',
  'ai-integration': 'Razgovor s vašim dokumentima ili pisanje nacrta teksta unutar web aplikacije.',
};
