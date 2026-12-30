# P4.REF.08 — Estimate promotion & CTA

Datum: 2026-12-30 · Status: implementirano, puna provjera blokirana.

## Izmjene i odluke

- `EstimateTeaser.astro` odmah poslije Services na Homeu: kompaktna kartica, jedno dugme, istaknuto da email nije potreban; na telefonu jedna kolona, od 48em tekst i dugme u istom redu. Koristi postojeće tokene i komponente, bez novih zavisnosti.
- `FinalCta.astro`: Home ima samo Book a call s postojećim analytics događajem i konkretnijim uvodom. Na Services pregledu se ne ponavlja Estimate dugme jer ga zamjenjuju tekstualni linkovi na četiri relevantne kartice. Ostala mjesta koja koriste FinalCta zadržavaju postojeći Estimate CTA.
- `estimate-promotion.ts` mapira usluge na postojeće tipove kalkulatora: web apps → web-app, websites → business, promo/educational videos → odgovarajući video tip. Posjetilac ostaje na prvom koraku i može promijeniti izbor. Na postojećim detaljima usluga dugme koristi preselektovan tip gdje postoji; SEO i AI nemaju zaseban tip (postojeći generički CTA na detalju ostaje).
- `scripts/checks/links.ts`: Linkinator ne tretira poznate `/estimate#type=…` state fragmente kao nedostajuća DOM sidra; provjera HTTP odredišta i svih drugih fragmenata ostaje uključena. Bez izmjene kalkulatora, cijena, API-ja, analitike, sigurnosti ili URL sheme.

## Provjera

- Ciljani ESLint, Stylelint, Prettier i Typecheck prolaze (2 postojeća typecheck hinta); `git diff --check` čist.
- Izolovani Vitest bez Astro/Cloudflare plugina: 179 testova u 13 fajlova prolazi, uključujući novu mapu, postojeće parsiranje stanja i pravilo link checkera.
- Dopunjeni Astro container i E2E testovi za jednu Estimate akciju na Homeu, napomenu o emailu, postojeću Book a call analitiku, mobilne/desktop granice i odabir web app tipa iz Services.
- `pnpm check` pada na postojeće 14 grešaka i 10 upozorenja u `.output/`. Standardni unit/build padaju na `listen EPERM 0.0.0.0:9229`; E2E pada prije pokretanja browsera jer dev server nije spreman. Vizuelna provjera 375/1280 px, screenshot baseline, browser konzola i stvarni build link checker nisu provjereni.

## Nastavak

Rad na postojećoj refinement grani (ranija Zijadova odluka). Git metadata je read-only; nije bilo commit/push/PR-a. Nakon deblokade:

```sh
pnpm check
pnpm build
pnpm check:links
pnpm test:unit tests/unit/components/final-cta.test.ts tests/unit/components/estimate-promotion.test.ts tests/unit/links-check.test.ts
pnpm test:e2e:fast tests/e2e/final-cta.spec.ts tests/e2e/services-index.spec.ts tests/e2e/service.spec.ts
```

Pregledati Home i Services na 375 i 1280 px, bez JS-a gdje je relevantno, konzolu i vizuelne baseline Home i Services. Označiti P4.REF.08 kao [x] nakon pune provjere i zelenog CI-ja.
