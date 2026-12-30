# P4.REF.07 — Contact UX improvements

Datum: 2026-12-30 · Status: implementirano, puna provjera blokirana.

## Izmjene i odluke

- `contact.ts` i `contact.astro`: kraći uvod, razlika između besplatnog 15-minutnog prvog razgovora i detaljnije 45-minutne konsultacije, postojeći odgovor u roku od 24 h radnim danima odmah ispod uvoda. Uklonjen dupli red iz Contact details; meta opis precizira radne dane (154 znaka).
- `CallTypeCard.astro` i `ContactForm.astro`: kompaktnije kartice na telefonu, booking i submit dugmad pune širine na mobilnom, kraći textarea i direktni mailto uz submit.
- `contact-form.ts`: prvo glavna polja, zatim jasno označeni opcionalni Company i Timeline. Vidljivi redoslijed validacije prati DOM. Postojeće opcije Other i Not sure yet omogućavaju upit bez precizne kategorije ili budžeta. Poruka unaprijed navodi minimalnu dužinu iz sheme.
- Zadržano šest obaveznih polja (Name, Email, Project type, Budget, Message, Privacy consent). Preporuka za eventualni zasebni High task: razmotriti stvarno opcionalan Project type i Budget, uz dosljednu izmjenu sheme, email prikaza i API testova. Nisu uvedeni prešutni defaulti. Server, payload, Turnstile, Cal.com URL-ovi i error/success pipeline nisu mijenjani.

## Provjera

- Ciljani ESLint, Stylelint, Prettier i typecheck prolaze (2 ranija hinta). Izolovani Vitest bez Astro/Cloudflare plugina: 96 testova (19 contact form, 74 contact schema, 3 SEO graph) prolazi.
- Dopunjeni E2E za razliku poziva, istaknut odgovor, mobilnu širinu dugmadi, opcionalna polja, alternativni email i slanje upita bez definisanog budžeta. Postojeći testovi provjeravaju greške polja, fokus, busy/success, 422, 502, rate limit, offline, Turnstile i zadržavanje unosa.
- `pnpm check` staje na 14 grešaka i 10 upozorenja u postojećem `.output/`. Standardni unit/build staju na `listen EPERM 0.0.0.0:9229`. Brzi E2E staje prije pokretanja browsera jer dev server nije spreman. Browser, 375/1280 px, konzola i vizuelni baseline nisu provjereni. Nije slan stvarni email niti rezervisan poziv.

## Nastavak

Rad na postojećoj grani za refinemente (Zijadova ranija odluka); nije bilo commit/push/PR-a zbog read-only Git metadata. Nakon deblokade:

```sh
pnpm check
pnpm build
pnpm test:unit tests/unit/components/contact.test.ts tests/unit/components/contact-form.test.ts tests/unit/server/contact-schema.test.ts
pnpm test:e2e:fast tests/e2e/contact.spec.ts tests/e2e/contact-form.spec.ts tests/e2e/contact-submit.spec.ts
```

Pregledati Contact na 375 i 1280 px i konzolu, te osvježiti i pregledati Contact vizuelne baseline. Označiti P4.REF.07 kao [x] tek nakon potpune provjere i zelenog CI-ja.
