// Bosnian texts of Home (P5.UP.25). Each one has the shape of its English original, so a new or
// renamed field does not type-check until it is translated. Change copy only with Zijad's approval.
import type { CLIENTS_COPY } from '@/components/sections/clients';
import type { ESTIMATE_PROMOTION } from '@/components/sections/estimate-promotion';
import type { FINAL_CTA_COPY } from '@/components/sections/final-cta';
import type { HERO_COPY, HOME_META } from '@/components/sections/hero';
import type { PROCESS_STEPS, PROCESS_TEASER_COPY } from '@/components/sections/process-teaser';
import type { SELECTED_WORK_COPY } from '@/components/sections/selected-work';
import type { TESTIMONIALS_COPY } from '@/components/sections/testimonials';
import type { ABOUT_TEASER } from '@/layouts/about';
import type { Translation } from '@/lib/i18n';

export const HERO_COPY_BS: Translation<typeof HERO_COPY> = {
  title: 'Softver po mjeri za firme koje su prerasle Excel.',
  lead: 'Dizajniram i razvijam web aplikacije i web stranice koje zamjenjuju papire, Excel i dogovore po porukama. Jedan programer, od prvog razgovora do puštanja u rad.',
  primary: { label: 'Moji radovi', href: '#selected-work' },
};

export const HOME_META_BS: Translation<typeof HOME_META> = {
  title: 'Zijad Lejlić — izrada web aplikacija i web stranica',
  description:
    'Full-stack developer Zijad Lejlić izrađuje web aplikacije, web stranice i promo videe. Radite direktno s jednim programerom, od prvog razgovora do podrške.',
};

export const CLIENTS_COPY_BS: Translation<typeof CLIENTS_COPY> = {
  title: 'Za koga radim',
  label: 'Klijenti',
  pause: 'Pauziraj animaciju logotipa',
};

export const SELECTED_WORK_COPY_BS: Translation<typeof SELECTED_WORK_COPY> = {
  eyebrow: 'Izdvojeni radovi',
  title: 'Izdvojeni radovi',
  allLabel: 'Pogledajte sve radove',
};

export const ESTIMATE_PROMOTION_BS: Translation<typeof ESTIMATE_PROMOTION> = {
  title: 'Koliko bi koštao vaš projekat?',
  lead: 'Odgovorite na nekoliko pitanja o web stranici, web aplikaciji ili videu i dobit ćete raspon cijene i okvirni rok, a za veće projekte početnu cijenu.',
  note: 'Rezultat vidite odmah, bez ostavljanja emaila.',
  action: 'Izračunajte cijenu',
};

export const TESTIMONIALS_COPY_BS: Translation<typeof TESTIMONIALS_COPY> = {
  eyebrow: 'Iskustva klijenata',
  title: 'Šta se promijenilo kod mojih klijenata',
  label: 'Izjave klijenata',
};

export const ABOUT_TEASER_BS: Translation<typeof ABOUT_TEASER> = {
  title: 'Upoznajte programera koji stoji iza ovih radova',
  lead: 'Ja sam Zijad Lejlić, full-stack developer. Direktno sarađujem s klijentima i izrađujem web stranice i poslovne aplikacije prema načinu na koji firma zaista radi, od kartona pacijenata do zaliha goriva i fakturisanja.',
  aboutLabel: 'Više o meni',
};

export const PROCESS_TEASER_COPY_BS: Translation<typeof PROCESS_TEASER_COPY> = {
  eyebrow: 'Proces',
  title: 'Kako izgleda saradnja',
  lead: 'Dizajn pregledate prije nego što počnem programirati, a zatim svake sedmice vidite verziju koja radi.',
  linkLabel: 'Pogledajte cijeli proces',
};

export const PROCESS_STEPS_BS: Translation<typeof PROCESS_STEPS> = [
  {
    name: 'Uvodni razgovor',
    description:
      'Razgovaramo o ciljevima, o ljudima koji će sistem koristiti i o tome šta je uspjeh.',
  },
  {
    name: 'Ponuda i procjena',
    description: 'Dobijate jasan obim posla, fiksnu cijenu i plan prije nego što izrada počne.',
  },
  {
    name: 'Dizajn',
    description: 'Prvo skice i raspored ekrana, da možete reagovati prije programiranja.',
  },
  {
    name: 'Razvoj',
    description: 'Radim u malim koracima i svake sedmice vam pokažem verziju koja radi.',
  },
  {
    name: 'Puštanje u rad i podrška',
    description: 'Projekat puštamo u rad zajedno, a ja ostajem dostupan za popravke i dorade.',
  },
];

export const FINAL_CTA_COPY_BS: Translation<typeof FINAL_CTA_COPY> = {
  title: 'Napravimo nešto zajedno',
  lead: 'Recite mi šta vam treba. Otvoreno ću vam reći kako bih to napravio i šta je za to potrebno.',
  homeLead:
    'Recite mi šta želite napraviti ili poboljšati. Proći ćemo kroz vaše ciljeve i dogovoriti sljedeći korak.',
  estimateLabel: 'Izračunajte cijenu',
};
