// Bosnian texts of the contact form (P5.UP.25), for the markup and for its script. The server and
// the shared schema answer in English; `contactMessageBs()` turns those answers into Bosnian, so the
// API stays the same for both languages.
import { CONTACT_FORM_COPY } from '@/components/sections/contact-form';
import { site } from '@/data/site';
import type { Translation } from '@/lib/i18n';
import {
  CONTACT_LIMITS,
  type BUDGETS,
  type PROJECT_TYPES,
  type TIMELINES,
} from '@/server/schemas/contact';

export const CONTACT_FORM_COPY_BS: Translation<typeof CONTACT_FORM_COPY> = {
  title: 'Pošaljite poruku',
  required: 'Polja označena sa * su obavezna.',
  name: 'Ime i prezime',
  email: 'Email',
  company: 'Firma (nije obavezno)',
  projectType: 'Vrsta projekta',
  projectTypePlaceholder: 'Izaberite vrstu projekta',
  budget: 'Budžet',
  budgetPlaceholder: 'Izaberite raspon budžeta',
  budgetHint: 'Nemate određen budžet? Izaberite „Još ne znam“.',
  projectTypeHint: 'Izaberite „Ostalo“ ako vaš projekat ne spada ni u jednu kategoriju.',
  timeline: 'Rok (nije obavezno)',
  timelinePlaceholder: 'Izaberite rok',
  message: 'Poruka',
  messageHint: `Šta vam treba? Dovoljan je kratak opis od najmanje ${CONTACT_LIMITS.messageMin} znakova.`,
  consentBefore: 'Prihvatam',
  consentLink: 'Politiku privatnosti (EN)',
  privacyHref: '/privacy',
  honeypot: 'Ostavite ovo polje prazno',
  submit: 'Pošaljite poruku',
  emailInstead: 'Radije mi pišite na email',
  sending: 'Šaljem',
  sendingStatus: 'Šaljem vašu poruku…',
  success: 'Hvala, vaša poruka je na putu. Odgovaram u roku od 24 sata radnim danima.',
  checkFields: 'Provjerite označena polja.',
  unexpectedError: `Nešto nije u redu. Pišite mi direktno na ${site.email}.`,
  securityCheckUnavailable: `Sigurnosna provjera se nije učitala. Osvježite stranicu ili mi pišite na ${site.email}.`,
  networkError: `Poruka nije poslana. Provjerite internet vezu ili mi pišite na ${site.email}.`,
  offlineError: `Niste povezani na internet, pa poruka nije poslana. Vaš tekst je i dalje tu: povežite se i pošaljite ga ponovo ili mi pišite na ${site.email}.`,
  timeoutError: `Server predugo ne odgovara, pa poruka možda nije poslana. Pokušajte ponovo ili mi pišite na ${site.email}.`,
  noscriptBefore: 'Obrascu je zbog zaštite od spama potreban JavaScript. Možete mi pisati na',
};

export const PROJECT_TYPE_LABELS_BS: Record<(typeof PROJECT_TYPES)[number], string> = {
  'web-app': 'Web aplikacija',
  website: 'Web stranica',
  'promo-video': 'Promo video',
  'educational-video': 'Edukativni video',
  seo: 'SEO',
  ai: 'AI integracija',
  other: 'Ostalo',
};
export const BUDGET_LABELS_BS: Record<(typeof BUDGETS)[number], string> = {
  '<5k': 'Do 5.000 €',
  '5-10k': '5.000–10.000 €',
  '10-25k': '10.000–25.000 €',
  '25-50k': '25.000–50.000 €',
  '50k+': 'Preko 50.000 €',
  'not-sure': 'Još ne znam',
};
export const TIMELINE_LABELS_BS: Record<(typeof TIMELINES)[number], string> = {
  asap: 'Što prije',
  '1-3-months': '1–3 mjeseca',
  '3-6-months': '3–6 mjeseci',
  flexible: 'Fleksibilan',
};

const RELOAD = 'Osvježite stranicu i pokušajte ponovo.';

/** Messages of the shared schema (server/schemas/contact.ts) and the API (server/errors.ts). */
const ANSWERS_BS: Readonly<Record<string, string>> = {
  [`Enter your name (${CONTACT_LIMITS.nameMin}–${CONTACT_LIMITS.nameMax} characters).`]: `Unesite ime i prezime (${CONTACT_LIMITS.nameMin}–${CONTACT_LIMITS.nameMax} znakova).`,
  'Enter a valid email address.': 'Unesite ispravnu email adresu.',
  [`Keep the company name under ${CONTACT_LIMITS.companyMax} characters.`]: `Naziv firme može imati najviše ${CONTACT_LIMITS.companyMax} znakova.`,
  'Choose a project type.': 'Izaberite vrstu projekta.',
  'Choose a budget range.': 'Izaberite raspon budžeta.',
  'Choose a timeline.': 'Izaberite rok.',
  'Enter a message.': 'Unesite poruku.',
  [`Tell me a bit more (at least ${CONTACT_LIMITS.messageMin} characters).`]: `Napišite malo više (najmanje ${CONTACT_LIMITS.messageMin} znakova).`,
  [`Keep the message under ${CONTACT_LIMITS.messageMax} characters.`]: `Poruka može imati najviše ${CONTACT_LIMITS.messageMax} znakova.`,
  'Remove hidden control characters from the message.':
    'Uklonite skrivene kontrolne znakove iz poruke.',
  'Please agree to the Privacy Policy.': 'Potrebno je da prihvatite Politiku privatnosti.',
  'Please reload the page and try again.': RELOAD,
  'Complete the security check.': 'Završite sigurnosnu provjeru.',
  'The security check failed. Please try again.':
    'Sigurnosna provjera nije uspjela. Pokušajte ponovo.',
  'Too many requests. Please try again later.': 'Previše zahtjeva. Pokušajte ponovo kasnije.',
  'Your message could not be sent. Please email me directly.': `Poruka nije poslana. Pišite mi direktno na ${site.email}.`,
};

/** Bosnian version of a message the form is about to show; an unknown one becomes the general error. */
export function contactMessageBs(message: string): string {
  const key = (Object.keys(CONTACT_FORM_COPY) as (keyof typeof CONTACT_FORM_COPY)[]).find(
    (name) => CONTACT_FORM_COPY[name] === message,
  );
  if (key) return CONTACT_FORM_COPY_BS[key];
  return ANSWERS_BS[message] ?? CONTACT_FORM_COPY_BS.unexpectedError;
}
