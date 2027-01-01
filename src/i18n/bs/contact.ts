// Bosnian texts of /bs/contact (P5.UP.25). The form has its own file, because its script needs the
// texts in the browser too.
import type { CALL_TYPES, CONTACT_COPY, CONTACT_META } from '@/components/sections/contact';
import type { Translation } from '@/lib/i18n';

type CallText = Pick<
  Translation<(typeof CALL_TYPES)[number]>,
  'title' | 'meta' | 'description' | 'cta'
>;

/** By the id of the call type; ids and Cal.com links are the same in every language. */
export const CALL_TEXTS_BS: Readonly<Record<string, CallText>> = {
  'intro-call': {
    title: 'Uvodni poziv',
    meta: '15 min · besplatno',
    description:
      'Za vas ako tek razrađujete ideju. Razgovaramo o tome šta vam treba i da li si odgovaramo.',
    cta: 'Zakažite uvodni poziv',
  },
  'project-consultation': {
    title: 'Konsultacije o projektu',
    meta: '45 min',
    description:
      'Za vas ako već imate projekat na umu. Prolazimo kroz zahtjeve, obim, budžet i sljedeće korake.',
    cta: 'Zakažite konsultacije',
  },
};

export const CONTACT_COPY_BS: Translation<typeof CONTACT_COPY> = {
  eyebrow: 'Kontakt',
  title: 'Razgovarajmo o vašem projektu',
  lead: 'Zakažite poziv ili mi pošaljite poruku.',
  callsTitle: 'Zakažite poziv',
  infoTitle: 'Kontakt podaci',
  replyTime: 'Odgovaram u roku od 24 sata radnim danima.',
};

export const CONTACT_META_BS: Translation<typeof CONTACT_META> = {
  title: 'Kontakt i zakazivanje poziva — Zijad Lejlić',
  description:
    'Zakažite besplatan uvodni poziv od 15 minuta ili konsultacije od 45 minuta s programerom Zijadom Lejlićem. Na poruke odgovaram u roku od 24 sata radnim danima.',
};
