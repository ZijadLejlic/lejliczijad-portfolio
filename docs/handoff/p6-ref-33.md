# P6.REF.33 — Personal branding & recruiter experience

Datum: 2027-01-02. Grana: `chore/batch-refinement-phase-2`. Ostale lokalne izmjene prethodnih taskova nisu dio ovog taska; posebno sačuvati P6.REF.32 link na Lab u `src/pages/about.astro`.

## Implementirano

- Home About teaser: GitHub i LinkedIn uz postojeći link na iskustvo i kratki opis direktnog rada s klijentima (EN i BS).
- About: izričito navodi samostalnu full-stack ulogu za četiri projekta prema postojećim `role` poljima, dodaje potvrđene odgovornosti uz dvije aktuelne pozicije i povezuje svaku grupu tehnologija s konkretnim objavljenim case studyjem.
- Case study: postojeća, lokalizovana uloga je prva u sažetku, bez promjene činjenica. Svih pet punih case studyja u EN/BS imaju kratak sažetak konkretne tehničke odluke u zatvorenoj Architecture sekciji. Sažeci su izvedeni iz postojećih Architecture odjeljaka, nisu nova tehnička obećanja. Nativni details, redoslijed naslova i fallback bez JS-a očuvani.
- Javna verzija CV-a ostaje content-pending: ne objavljivati postojeće privatne CV podatke. `careerLink()` i dalje vodi na iskustvo dok ne postoji Resume ruta. Za PDF i download dugme ostaju P0.CNT.16 i P2.PAGES.03–05.
- Nema novih dependencyja, ruta, izmjena FX-a ili kontaktnog toka. Za izmjene case study sadržaja treba Zijadovo odobrenje prije merge-a.

## Provjera

- Ciljani ESLint, Stylelint, Prettier i `git diff --check` prolaze. `pnpm typecheck` prolazi (dva ranije postojeća hinta).
- 40 testova u `tests/unit/layouts/about.test.ts` i `tests/unit/layouts/case-study.test.ts` prolazi uz privremenu izolovanu Node Vitest konfiguraciju samo s aliasom `@` i ta dva speca. Standardni Vitest poziv blokira Cloudflare inspector: `listen EPERM 0.0.0.0:9229`. Privremena konfiguracija je uklonjena.
- `pnpm check` pada na ranije postojećim `.output/**` skriptama (14 grešaka, 10 upozorenja). `pnpm build` i brzi E2E blokirani su na pokretanju servera. Browser, konzola, kontrast, 375/1280 px, reduced motion, keyboard i vizuelni baseline nisu potvrđeni.
- `.git` je read-only u ovom okruženju. Zaseban commit nije moguć; nema pusha/PR-a. Task ostaje `[~]`.

## Nastavak

U okruženju s pristupom dev serveru i upisom u Git pokrenuti:

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/recruiter-experience.spec.ts tests/e2e/about-teaser.spec.ts tests/e2e/about.spec.ts tests/e2e/case-study.spec.ts
```

Vizuelno potvrditi About, Home teaser i puni case study na 375 i 1280 px, posebno redoslijed sažetka, čitljivost sažetka arhitekture, fokus i odredišta linkova. Pregledati i osvježiti relevantne screenshot baselineove nakon odobrenja. Napraviti zaseban commit samo za P6.REF.33 (paziti na ranije izmjene u `prd.md`, `tech.md` i About stranici); nakon provjera ažurirati status. CV aktivirati tek nakon dostavljenog i odobrenog javnog PDF-a.
