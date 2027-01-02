import type {
  COUNT_OPTIONS,
  ESTIMATE_COPY,
  ESTIMATE_META,
  FEATURE_OPTIONS,
  STEP_TITLES,
  TIMELINE_OPTIONS,
  TYPE_OPTIONS,
  CountField,
} from '@/components/sections/estimator';
import type { ESTIMATE_EMAIL_COPY } from '@/components/sections/estimate-email-form';
import { site } from '@/data/site';
import type { Translation } from '@/lib/i18n';

export const ESTIMATE_META_BS: Translation<typeof ESTIMATE_META> = {
  title: 'Kalkulator cijene projekta — Zijad Lejlić',
  description:
    'Procijenite cijenu web stranice, web trgovine, aplikacije po mjeri ili videa. Dobijate okvirnu cijenu i rok ili početnu cijenu za veći projekat, bez emaila.',
};
export const ESTIMATE_COPY_BS: Translation<typeof ESTIMATE_COPY> = {
  eyebrow: 'Procjena cijene',
  title: 'Koliko bi koštao vaš projekat?',
  lead: 'Odgovorite na nekoliko pitanja i dobijte raspon ili početnu cijenu. Raspon uključuje i okvirni rok. Rezultat možete vidjeti bez unosa emaila.',
  formLabel: 'Procjena projekta',
  typeLegend: 'Vrsta projekta',
  typeRequired: 'Izaberite vrstu projekta za nastavak.',
  featuresLegend: 'Funkcije',
  featuresHint: 'Izaberite potrebne funkcije ili nastavite bez odabira.',
  timelineLegend: 'Rok',
  back: 'Nazad',
  next: 'Nastavite',
  loading: 'Računam procjenu…',
  includedTitle: 'Šta je uključeno',
  disclaimer: 'Ovo je samo procjena. Konačnu ponudu dobijate nakon uvodnog razgovora.',
  cta: 'Zakažite konsultacije od 45 min',
  guideText: 'Želite saznati šta utiče na cijenu? Preuzmite besplatni PDF vodič na engleskom.',
  retry: 'Pokušajte ponovo',
  noscriptBefore: 'Kalkulator zahtijeva JavaScript. I dalje mi možete opisati svoj projekat:',
  noscriptLink: 'kontaktirajte me',
  rateLimited: 'Previše procjena u kratkom vremenu. Sačekajte minutu i pokušajte ponovo.',
  failed: `Procjena nije učitana. Pokušajte ponovo ili mi pišite na ${site.email}.`,
};
export const STEP_TITLES_BS: Translation<typeof STEP_TITLES> = {
  type: 'Šta vam je potrebno?',
  scope: 'Obim projekta',
  features: 'Funkcije i dodaci',
  timeline: 'Kada vam treba?',
  result: 'Vaša procjena',
};
export const TYPE_OPTIONS_BS: Translation<typeof TYPE_OPTIONS> = {
  landing: {
    label: 'Landing stranica',
    description: 'Jedna ciljana stranica za proizvod, kampanju ili događaj.',
  },
  business: {
    label: 'Poslovna web stranica',
    description: 'Više stranica koje predstavljaju vašu firmu i ponudu.',
  },
  cms: {
    label: 'Web stranica s CMS-om ili blogom',
    description: 'Sadržaj ažurirate sami, bez programera.',
  },
  shop: { label: 'Web trgovina', description: 'Proizvodi, korpa i naplata za online prodaju.' },
  'web-app': {
    label: 'Web aplikacija po mjeri (MVP)',
    description: 'Prva funkcionalna verzija alata prema vašem procesu.',
  },
  'complex-app': {
    label: 'Složenija web aplikacija ili SaaS',
    description: 'Veća platforma s više funkcija i vrsta korisnika.',
  },
  'promo-video': {
    label: 'Promo video',
    description: 'Kratki video koji predstavlja vaš proizvod ili uslugu.',
  },
  'edu-video': {
    label: 'Serija edukativnih videa',
    description: 'Videi koji objašnjavaju temu korak po korak.',
  },
};
export const FEATURE_OPTIONS_BS: Translation<typeof FEATURE_OPTIONS> = {
  'custom-design': { label: 'Dizajn po mjeri', hint: 'Izgled osmišljen od početka za vaš brend.' },
  auth: { label: 'Korisnički računi', hint: 'Registracija, prijava i različita prava pristupa.' },
  payments: { label: 'Online plaćanje', hint: 'Plaćanje karticama, npr. kroz Stripe.' },
  booking: {
    label: 'Rezervacije ili kalendar',
    hint: 'Korisnici biraju slobodan termin i rezervišu ga.',
  },
  admin: { label: 'Administracijski panel', hint: 'Privatni prostor za upravljanje podacima.' },
  ai: { label: 'AI funkcija', hint: 'Npr. chat asistent za vaše kupce.' },
  seo: {
    label: 'SEO postavke',
    hint: 'Tehničke osnove koje pomažu pretraživačima da vas pronađu.',
  },
  migration: {
    label: 'Migracija podataka',
    hint: 'Prenos sadržaja ili podataka iz trenutnog sistema.',
  },
};
export const TIMELINE_OPTIONS_BS: Translation<typeof TIMELINE_OPTIONS> = {
  standard: { label: 'Standardni', description: 'Uobičajeni tempo, po redovnoj cijeni.' },
  fast: { label: 'Ubrzani', description: 'Kraći rok po višoj cijeni.' },
};
export const COUNT_OPTIONS_BS: Translation<typeof COUNT_OPTIONS> = {
  pages: {
    label: 'Broj stranica',
    hint: 'Ubrojite svaku zasebnu stranicu, npr. početnu, O nama i Kontakt.',
  },
  roles: {
    label: 'Vrste korisnika',
    hint: 'Grupe s različitim pristupom, npr. kupac, zaposlenik i administrator.',
  },
  videos: { label: 'Broj videa', hint: 'Dovoljan je okvirni broj.' },
  integrations: { label: 'Integracije', hint: 'Drugi servisi koje povezujemo, npr. CRM.' },
  extraLanguages: { label: 'Dodatni jezici', hint: 'Pored glavnog jezika.' },
  contentPages: {
    label: 'Stranice za koje treba napisati tekst',
    hint: 'Ostavite 0 ako donosite tekst.',
  },
};
const NOUNS: Record<CountField, readonly [string, string, string]> = {
  pages: ['stranica', 'stranice', 'stranica'],
  roles: ['vrsta korisnika', 'vrste korisnika', 'vrsta korisnika'],
  videos: ['video', 'videa', 'videa'],
  integrations: ['integracija', 'integracije', 'integracija'],
  extraLanguages: ['dodatni jezik', 'dodatna jezika', 'dodatnih jezika'],
  contentPages: ['stranica teksta', 'stranice teksta', 'stranica teksta'],
};
export function pluralBs(number: number, forms: readonly [string, string, string]): string {
  const last = number % 10;
  const lastTwo = number % 100;
  return forms[
    lastTwo >= 11 && lastTwo <= 14 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2
  ];
}
export function countedBs(field: CountField, number: number): string {
  return `${number} ${pluralBs(number, NOUNS[field])}`;
}
export const ESTIMATE_EMAIL_COPY_BS: Translation<typeof ESTIMATE_EMAIL_COPY> = {
  title: 'Pošaljite mi procjenu na email',
  lead: 'Raspon cijene i odabire dobijate emailom na engleskom. Ja dobijam kopiju s vašim imenom i email adresom.',
  name: 'Ime i prezime',
  email: 'Email',
  consentBefore: 'Prihvatam',
  consentLink: 'Politiku privatnosti (EN)',
  privacyHref: '/privacy',
  honeypot: 'Ostavite ovo polje prazno',
  required: 'Polja označena sa * su obavezna.',
  submit: 'Pošalji procjenu',
  noList: 'Ovo vas ne dodaje na mailing listu.',
  sending: 'Šaljem',
  sendingStatus: 'Šaljem vašu procjenu…',
  success: 'Provjerite email: vaša procjena je na putu.',
  networkError: `Procjena nije poslana. Provjerite vezu i pokušajte ponovo ili mi pišite na ${site.email}.`,
  securityCheckUnavailable: `Sigurnosna provjera nije dostupna. Osvježite stranicu ili mi pišite na ${site.email}.`,
};
