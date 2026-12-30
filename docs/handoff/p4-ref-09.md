# P4.REF.09 — Project descriptions

Datum: 2026-12-30 · Status: implementirano, puna provjera blokirana.

## Izmjene i odluke
- Obavezni `cardDescription` (1–80 znakova) u strogoj shemi projekata, popunjen za svih osam postojećih MDX zapisa iz njihovih summaryja, case studyja i intake podataka. Broj pumpi potvrđen je u `content/intake/karamujic-petrol-notes.md` (dopuna 2026-12-26). Limont opis precizira delivery notes, umjesto šire tvrdnje o delivery managementu.
- `SelectedWork.astro`: opis zamjenjuje oznaku tip/godina, uz postojeći naziv klijenta, link, preview i animaciju. Duži opis se prelama, a naziv klijenta zadržava postojeću tipografiju.
- `ProjectCard.astro`: isti opis u Work listi, povezanim projektima na Services i Next project kartici. Tip, godina, kategorije, sortiranje i detalji case studyja ostaju sačuvani u podacima. Nema izmjena URL-ova, FX koda ni zavisnosti.
- Ažurirani demo podaci, shema, component i E2E testovi te ugovor u tech.md.

## Provjera
- Ciljani ESLint, Stylelint, Prettier i Typecheck prolaze; typecheck ima 2 postojeća hinta. Git diff check čist.
- 77 testova u 5 ciljanih test fajlova prolazi u izolovanoj Astro/Vitest konfiguraciji bez Cloudflare adaptera (schema, ProjectCard, SelectedWork, Work filter i Work sorting).
- `pnpm check` pada na postojećih 14 grešaka i 10 upozorenja u `.output/`. Standardni Vitest i build blokirani su s `listen EPERM 0.0.0.0:9229`; brzi E2E nije pokrenuo browser jer dev server nije spreman.
- Nisu provjereni stvarni browser prikaz na 375/1280 px, konzola, overflow i vizuelni baseline.

## Nastavak
Rad je ostao na postojećoj refinement grani; git metadata read-only, nema commita/pusha/PR-a. Puna provjera nakon deblokade:

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/selected-work.spec.ts tests/e2e/work.spec.ts tests/e2e/project-card.spec.ts
```

Pregledati Home i Work kartice na 375/1280 px, konzolu, prelamanje dužih opisa i screenshot baseline. Označiti task kao [x] tek nakon pune provjere i zelenog CI-ja.
