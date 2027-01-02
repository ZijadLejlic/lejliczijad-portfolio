import type { PHASE_LABELS, PROCESS_COPY, PROCESS_META, ProcessPhase } from '@/layouts/process';
import type { Translation } from '@/lib/i18n';

export const PROCESS_META_BS: Translation<typeof PROCESS_META> = {
  title: 'Kako izgleda saradnja — Zijad Lejlić',
  description:
    'Saznajte kako izgleda izrada web projekta sa Zijadom Lejlićem, od prvog razgovora do objave i podrške: šta dobijate, koliko traje i koje alate koristim.',
};
export const PROCESS_COPY_BS: Translation<typeof PROCESS_COPY> = {
  eyebrow: 'Proces',
  title: 'Od prvog razgovora do objave i podrške',
  lead: 'Saznajte šta dobijate u svakoj fazi i koliko ona obično traje.',
  note: 'Trajanja su okvirna za web aplikacije i stranice. Konkretne rokove potvrđujem u ponudi.',
  overviewLabel: 'Faze projekta',
  termsTitle: 'Komunikacija, plaćanje i kod',
  faqLabel: 'Više odgovora u čestim pitanjima',
  workLabel: 'Pogledajte završene projekte',
};
export const PHASE_LABELS_BS: Translation<typeof PHASE_LABELS> = {
  happens: 'Šta radimo',
  gets: 'Šta dobijate',
  duration: 'Trajanje',
  tools: 'Alati',
};
export const PROCESS_PHASES_BS: readonly ProcessPhase[] = [
  {
    id: 'discovery-call',
    name: 'Uvodni razgovor',
    happens:
      'Razgovaramo o vašim ciljevima, korisnicima i tome šta za vas znači uspjeh. Ne trebate formalni projektni zadatak.',
    gets: 'Jasnu sliku problema i iskrenu procjenu uklapaju li se rok i budžet.',
    duration: 'Uvodni poziv od 15 minuta ili konsultacije od 45 minuta',
    tools: ['Cal.com', 'Google Meet'],
  },
  {
    id: 'proposal-estimate',
    name: 'Ponuda i procjena',
    happens:
      'Razgovor pretvaram u pisani plan: šta ulazi u prvu verziju, šta čeka i kako dijelimo plaćanje.',
    gets: 'Ponudu s obimom, fiksnom cijenom u eurima, rokovima i fazama. Na zahtjev potpisujem NDA.',
    duration: 'Nekoliko dana nakon razgovora',
    tools: ['Email', 'Excalidraw'],
  },
  {
    id: 'design',
    name: 'Dizajn',
    happens:
      'Prvo skice i wireframeovi, zatim ključni ekrani. Dajete povratne informacije prije razvoja.',
    gets: 'Skice i dizajn ekrana koje možete komentarisati i odobriti.',
    duration: 'Oko 1–2 sedmice',
    tools: ['Excalidraw', 'Figma'],
  },
  {
    id: 'development',
    name: 'Razvoj',
    happens:
      'Razvijam u manjim koracima kako biste davali povratne informacije dok projekat napreduje.',
    gets: 'Sedmičnu demonstraciju, kratke pisane izvještaje i kod u vašem repozitoriju.',
    duration: 'Nekoliko sedmica, zavisno od obima',
    tools: ['Next.js', 'React', 'TypeScript', 'Supabase', 'GitHub'],
  },
  {
    id: 'launch',
    name: 'Objava',
    happens: 'Zajedno testiramo, povezujemo domenu i objavljujemo proizvod.',
    gets: 'Funkcionalan proizvod na hosting računima u vaše ime i kratke upute za korištenje.',
    duration: 'Nekoliko dana',
    tools: ['Vercel', 'Supabase', 'GitHub'],
  },
  {
    id: 'support',
    name: 'Podrška',
    happens: 'Ispravljam greške u svom radu. Nove funkcije radimo kao zasebne manje projekte.',
    gets: 'Direktan kontakt s osobom koja je napisala kod.',
    duration: 'Prema dogovoru',
    tools: ['Email', 'GitHub'],
  },
];
export const PROCESS_TERMS_BS = [
  {
    name: 'Komunikacija',
    text: 'Email, Slack ili Google Meet. Radim u srednjoevropskoj vremenskoj zoni i odgovaram u roku od 24 sata radnim danima.',
  },
  {
    name: 'Plaćanje',
    text: 'Plaćanje dijelimo prema fazama iz ponude. Rad ne počinje prije prve uplate. Bankovni transfer (SEPA ili SWIFT) ili Wise.',
  },
  {
    name: 'Vlasništvo nad kodom',
    text: 'Kod je vaš. Nalazi se u vašem repozitoriju, a hosting računi su na vaše ime.',
  },
];
