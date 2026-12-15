# ADR-020 · CSP s build hashevima u `_headers`, bez Astro `security.csp`

- **Status:** Accepted
- **Datum:** 2026-12-15
- **Task:** P3.SEC.02
- **Odobrio:** Zijad (chat, 2026-12-15, "Approve ADR-020")
- **Dopunjuje:** tech.md §13.3 (CSP), ADR-006 (jedan persistentni canvas kroz View Transitions, tj. ClientRouter)

## Kontekst
tech.md §13.3 traži CSP bez `'unsafe-inline'` za skripte, s hashevima inline koda iz builda: Astro CSP podrška ako je stabilna, inače skripta koja hasheve upisuje u `_headers`.

Astro 7 ima stabilan `security.csp`, ali on piše `<meta http-equiv>` politiku po stranici, a to ovdje ne radi:
- `<meta>` CSP ne podržava `frame-ancestors` ni `report-to` (P3.SEC.03).
- Uz `<ClientRouter />` ostaje na snazi politika prve stranice. Inline kod sljedeće stranice ima druge hasheve i bude blokiran (Astro to navodi kao ograničenje).
- Shiki (`css-variables`) piše `style=""` atribute; Astro kaže da Shiki nije podržan.

## Odluka
- **Integracija `scripts/security/csp.ts`** (`astro:build:done`) čita sav HTML u `dist/client`, hashira (SHA-256) inline klasične skripte, `<style>` elemente i statične `style` atribute, pa upisuje **jednu** politiku s unijom hasheva kao prvi header bloka `/*` u `dist/client/_headers`. Jedna politika važi za svaku stranicu i za svaku koju router ubaci. `public/_headers` nema CSP; build pada ako ga ima.
- **Bez inline module skripti.** Iza zadnje inline `type="module"` skripte ClientRouter ubaci `<script type="module" src="data:application/javascript,">`, a to bi tražilo `data:` u `script-src`. Zato `vite.build.assetsInlineLimit` u `astro.config.ts` nikad ne inline-uje `.js` (ostali asseti zadržavaju limit od 4 KB), a integracija ruši build ako nađe inline module skriptu.
- **CSS uvijek kao fajl** (`build.inlineStylesheets: 'never'`). Inline-ovani mali stylesheetovi se razlikuju po stranici, pa bi unija njihovih hasheva (~30 danas) probila Cloudflareov limit od 2000 znakova po liniji `_headers`. Build pada ako linija pređe limit.
- **Shiki boje** su dozvoljene samo po hashu: `style-src-attr 'unsafe-hashes' 'sha256-…'` za svaku vrijednost atributa (danas 7). Stilove koje JS postavlja kroz CSSOM (`el.style.x`, GSAP) CSP ne ograničava. `'unsafe-inline'` nema ni u `script-src` ni u `style-src`.
- **zod `jitless`.** zod na prvom parsiranju provjerava `new Function('')`. Greška se uhvati, ali browser je ipak prijavi kao CSP kršenje, pa `src/server/schemas/contact.ts` uključuje `z.config({ jitless: true })`.
- **Razlike od polazne politike u tech.md §13.3:**
  - nema `app.cal.com` u `script-src`, jer je Cal.com samo iframe;
  - nema `i.ytimg.com` u `img-src`, jer su posteri lokalni;
  - nema `upgrade-insecure-requests`: HSTS već drži sajt na https i svi URL-ovi su relativni ili https. Na `astro preview` (`http://localhost`) WebKit svaki zahtjev prebaci na https i stranica pukne;
  - `report-to` dolazi u P3.SEC.03.
- **Trusted Types se ne uvode.** ClientRouter (`DOMParser.parseFromString`, `innerHTML`, `insertAdjacentHTML`), GSAP SplitText (`innerHTML`) i učitavanje Turnstile skripte (`script.src`) koriste sinkove koje bi `require-trusted-types-for 'script'` blokirao.

## Posljedice
- Svaka nova inline skripta ili `style` atribut automatski dobije hash; ništa se ne održava ručno. Nova treća strana i dalje traži izmjenu `BASE_DIRECTIVES` + Privacy Policy + tech.md §15 + ADR.
- `astro dev` nema CSP (Vite inline-uje sve). CSP se vidi tek na `pnpm build` + `pnpm preview` i na preview deployu. `tests/e2e/csp.spec.ts` u CI-u obilazi sve stranice (puno učitavanje i router) i ruši se na svako kršenje.
- Nekoliko CSS i JS fajlova više po stranici umjesto inline koda. Sve je pod `/_astro/*` s `immutable` keširanjem; budžete provjerava Lighthouse CI.
- Ako Astro ukloni `data:` skriptu iz routera ili `<meta>` CSP dobije podršku za router, ova odluka se može preispitati.
