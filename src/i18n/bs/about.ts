import type { AboutItem, StackGroup, TimelineEntry, ValueArt } from '@/layouts/about';
import type { ABOUT_COPY, ABOUT_META } from '@/layouts/about';
import type { Translation } from '@/lib/i18n';

export const ABOUT_META_BS: Translation<typeof ABOUT_META> = {
  title: 'O meni — Zijad Lejlić, full-stack programer',
  description:
    'Zijad Lejlić, full-stack programer iz Brčkog, Bosna i Hercegovina. Izrađujem web stranice i poslovne web aplikacije uz direktnu komunikaciju s klijentima.',
};
export const ABOUT_COPY_BS: Translation<typeof ABOUT_COPY> = {
  eyebrow: 'O meni',
  title: 'Programer s iskustvom iz stvarnog poslovanja',
  titleAccent: 'iskustvom iz stvarnog poslovanja',
  portraitAlt:
    'Zijad Lejlić s osmijehom, kratkom tamnom kosom, bradom, okruglim naočalama, zelenim prslukom i crnom kravatom',
  storyTitle: 'Moja priča',
  valuesTitle: 'Kako radim',
  stackTitle: 'Tehnologije koje koristim',
  timelineTitle: 'Iskustvo',
  certificate: 'Certifikat: Cisco CCNA Routing & Switching.',
  abroadTitle: 'Saradnja s klijentima iz inostranstva',
  avicenaLabel: 'Pogledajte sistem za polikliniku Avicena',
  ctaTitle: 'Imate projekat na umu?',
  ctaText: 'Zakažite uvodni razgovor od 15 minuta.',
};
export const ABOUT_STORY_BS = [
  'Ja sam Zijad Lejlić, full-stack web programer iz Brčkog, Bosna i Hercegovina. Iskustvo sam stekao radeći u stomatološkoj poliklinici, ne samo razvijajući softver za nju.',
  'Od 2020. radim kao IT administrator u Aviceni, gdje održavam sisteme, mrežu i sigurnosne kopije. Razvio sam poslovni sistem prema načinu rada doktora, recepcije i laboratorije: kartoni pacijenata, termini i laboratorijski nalozi na jednom mjestu.',
  'Samostalno sam razvijao aplikacije za Avicenu, Karamujić Petrol, Limont i KP Bau. Moj rad obuhvata kartone pacijenata, narudžbe i zalihe goriva, fakture i otpremnice te gradilišta i podsjetnike za servis vozila. Prvo razumijem šta ljudi trebaju obaviti, a zatim prema tome razvijam stranicu ili aplikaciju.',
];
export const ABOUT_VALUES_BS: readonly (AboutItem & { art: ValueArt })[] = [
  { art: 'direct', name: 'Radite direktno sa mnom.', text: 'Bez posrednika i prebacivanja posla.' },
  {
    art: 'demo',
    name: 'Demonstracija svake sedmice.',
    text: 'Vidite napredak i možete rano promijeniti smjer.',
  },
  {
    art: 'updates',
    name: 'Jasne pisane informacije.',
    text: 'Dobijate kratke izvještaje o napretku, a dogovore čuvamo u pisanom obliku.',
  },
  {
    art: 'support',
    name: 'Podrška nakon objave.',
    text: 'Ispravljam greške u svom radu. Nove funkcije su zasebni manji projekti.',
  },
];
export const ABOUT_STACK_BS: readonly StackGroup[] = [
  {
    name: 'Web aplikacije',
    items: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS'],
    example: { label: 'Sistem za Avicenu', href: '/work/avicena' },
  },
  {
    name: 'Web stranice',
    items: ['Astro', 'Webflow', 'JavaScript', 'HTML', 'CSS'],
    example: { label: 'Web stranica APS Aluminium', href: '/work/aps-aluminium' },
  },
  {
    name: 'Backend i podaci',
    items: ['Supabase', 'PostgreSQL', 'Java', 'PHP'],
    example: { label: 'Upravljanje dokumentima u Limontu', href: '/work/limont' },
  },
  {
    name: 'Objava i email',
    items: ['Vercel', 'Resend'],
    example: { label: 'Karamujić Petrol', href: '/work/karamujic-petrol' },
  },
];
export const ABOUT_TIMELINE_BS: readonly TimelineEntry[] = [
  {
    when: '2024 – danas',
    what: 'Freelance full-stack programer',
    detail: 'Web stranice i poslovni sistemi, direktna saradnja s klijentima.',
    from: 2024,
  },
  {
    when: '2020 – danas',
    what: 'IT administrator, stomatološka poliklinika Avicena, Brčko',
    detail: 'IT sistemi, mreža, sigurnosne kopije i poslovni sistem poliklinike.',
    from: 2020,
  },
  { when: '2020', what: 'Radionice web razvoja, Youth PRONI, Brčko', from: 2020, to: 2020 },
  { when: '2019', what: 'Junior Java programer, AtisNet, Brčko', from: 2019, to: 2019 },
  { when: '2016 – 2020', what: 'Bachelor inženjerske informatike, eMPIRICA', from: 2016, to: 2020 },
];
export const ABOUT_ABROAD_BS: readonly AboutItem[] = [
  {
    name: 'Vremenska zona',
    text: 'Radim u srednjoevropskoj vremenskoj zoni (CET/CEST). S klijentima iz SAD-a dogovaram sedmični termin koji nam oboma odgovara.',
  },
  {
    name: 'Jezici',
    text: 'Engleski za sve projekte. Govorim i bosanski, hrvatski i srpski te osnovni njemački.',
  },
  {
    name: 'Komunikacija',
    text: 'Koristimo email, Slack ili Google Meet. Pisani izvještaji održavaju kontinuitet između poziva.',
  },
  {
    name: 'Plaćanje',
    text: 'Ponude su u eurima, a plaćanje je vezano za dogovorene faze. Uplata putem bankovnog transfera (SEPA ili SWIFT) ili Wisea.',
  },
];
