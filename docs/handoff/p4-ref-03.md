# P4.REF.03 — Services copy & positioning

Status: implementirano na postojećoj grani `content/p4-ref-01-global-copy`; čeka objedinjenu provjeru i Zijadovo odobrenje.

- Home (`src/components/sections/services.ts`, `Services.astro`): sažeti opisi, dvije glavne i četiri dodatne usluge. Redoslijed, disclosure ponašanje, ikone i postojeći linkovi su sačuvani.
- Services (`src/layouts/services-index.ts`, `ServicesIndexLayout.astro`): dvije istaknute kartice za web development, četiri manje za dodatnu ponudu, konkretniji opisi i meta koji daje prednost web developmentu.
- Primjeri: Karamujić Petrol, Limont, Promax Home, Avicena Aligner (website i explainer), Rezervacija (promo) i APS Aluminium (SEO, prema postojećem odobrenom SEO copyju). Linkovi se renderuju samo kad odgovarajući case study ima rutu. AI integration ostaje bez reference dok nema potvrđenog projekta; nema izmišljene isporuke.
- PRD §7.1 i tech.md §6.3 usklađeni s novim prioritetima po Zijadovom Tasku 03. URL-ovi, detaljni sadržaj stranica usluga, FX i zavisnosti nisu mijenjani.
- Ažurirani unit i E2E testovi za podjelu, različite opise i linkove.

## Provjera

- Ciljani ESLint, Stylelint, Prettier i `git diff --check` prolaze.
- `pnpm typecheck`: 0 grešaka, 0 upozorenja, 2 postojeća hinta.
- Meta title 46 i description 147 znakova.
- `pnpm check` pada na ranijim greškama u `.output/` (14 grešaka, 10 upozorenja).
- Ciljani unit test nije pokrenut zbog `listen EPERM: operation not permitted 0.0.0.0:9229` (Cloudflare Vite plugin).
- E2E, vizuelni pregled, snapshoti i build nisu pokrenuti zbog poznatih ograničenja lokalnog okruženja; provjeriti zajedno s Taskovima 01–02. Nema commit/push/PR-a u ovoj sesiji.

## Nastavak

```sh
pnpm check
pnpm build
pnpm test:unit tests/unit/components/services.test.ts tests/unit/layouts/services-index.test.ts
pnpm test:e2e:fast tests/e2e/services.spec.ts tests/e2e/services-index.spec.ts
```

Pogledati Home i Services na 375 i 1280 px, potvrditi čitljivost, overflow i funkcionalnost linkova, pregledati konzolu i ažurirati relevantne vizuelne snapshotove ako se razlikuju. Tek nakon provjere, odobrenja copyja i zelenog CI-ja označiti `[x]`.
