# Audit zavisnosti

> Task: P3.SEC.13 · Datum: 2026-12-21 · Vlasnik: Zijad Lejlić · Autor: agent (Claude)
> Stanje: `main` @ `afdc1b2`, `pnpm-lock.yaml` (953 paketa: 265 prod, 561 dev, 145 optional). Izvori: [AGENTS.md §11](../../AGENTS.md), [ADR-018](../adr/018-og-images-satori-resvg.md), [ADR-019](../adr/019-gsap-license.md), `.github/workflows/security.yml`.
> Ovo je snimak na dan audita. Trajna zaštita je CI job `Dependency audit (pnpm)` (`pnpm audit --audit-level=high`), koji je obavezna provjera na `main`.

## 1. Rezultat

| Provjera | Rezultat | Gotovo kad |
|---|---|---|
| `pnpm audit` | **0 critical, 0 high**, 7 moderate, 1 low | 0 high/critical: ispunjeno |
| Licence | Nijedna zabranjena (GPL/AGPL) licenca; 3 odstupanja od §11 su objašnjena u §3 | Zijad potvrđuje §3 |
| Napušteni paketi | 0 deprecated; 1 bez izdanja ~2,7 godine (`@resvg/resvg-js`), 1 stabilan i star (`husky`) | Vidi §4 |

## 2. Ranjivosti (`pnpm audit`)

Svih 8 je transitivno, u dev lancu (eslint) ili build alatima (astro → svgo). Nijedan paket nije u browser bundleu ni u Workeru.

| Ozbiljnost | Paket (instalirano → popravljeno) | Advisory | Put | Procjena |
|---|---|---|---|---|
| moderate | `minimatch` 10.2.6 → ≥11.0.8 | GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 | eslint, `@eslint/*` | Samo lint nad vlastitim fajlovima; ulaz nije nepouzdan |
| moderate | `glob` 13.0.7 → ≥14.0.6 | GHSA-qxr8-q827-836c, GHSA-c6wh-w8c3-cv3g | dev alati | Isto |
| moderate | `css-what` 7.0.0 → ≥8.1.0 | GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff | astro → svgo → css-select | SVG optimizacija vlastitih ikona pri buildu; ulaz je iz repoa |
| low | `minimatch` 11.0.9 → ≥11.0.10 | GHSA-3924-r96c-gp9w | override za `eslint-plugin-jsx-a11y-x` (`pnpm-workspace.yaml`) | Isto |

**Odluka:** ništa se ne mijenja u zavisnostima. Task traži 0 high/critical, a popravke bi tražile nove `overrides` iznad majora koje roditelji ne traže (`minimatch` 10 → 11, `css-what` 7 → 8) bez dobiti: nijedan od ovih paketa ne obrađuje nepouzdan ulaz. Rješenje je da roditelji (eslint, astro/svgo) podignu zavisnosti; do tada se moderate/low prate kroz ponovljeni audit (CI i sedmični run).

## 3. Licence (`pnpm licenses list`)

Svi su paketi MIT, MIT-0, ISC, BSD, Apache-2.0, BlueOak, CC0, 0BSD ili Python-2.0/PSF (`argparse`, samo dev), osim:

| Paket | Licenca | Gdje | Procjena |
|---|---|---|---|
| `satori`, `@resvg/resvg-js` | MPL-2.0 | build (OG slike) | Dozvoljeno izuzetkom u §11 / ADR-018 |
| `gsap` | GSAP "Standard no-charge" | browser | Dozvoljeno ADR-019 |
| `lightningcss` | MPL-2.0 | build (vite minifikacija CSS-a, transitivno preko astra) | **Nije pokriveno izuzetkom u §11.** MPL je file-level copyleft i ne zaražava naš kod; alat radi samo pri buildu |
| `axe-core`, `@axe-core/playwright` | MPL-2.0 | testovi (a11y), dev | **Nije pokriveno izuzetkom u §11.** Dev only, ne isporučuje se |
| `@img/sharp-win32-x64` (sharp/libvips) | Apache-2.0 AND LGPL-3.0-or-later | build (obrada slika), dolazi s Astrom | **Nije pokriveno izuzetkom u §11.** LGPL važi za libvips binarni dodatak koji se dinamički učitava; ne isporučuje se posjetiocu |

Ništa od ovoga ne ulazi u browser ni u Worker osim GSAP-a. Ostaje Zijadova odluka (pitanje §6): proširiti izuzetak u §11 na build i dev alate s MPL-2.0 i LGPL (preporuka), jer se zavisnosti ne mogu ukloniti bez gubitka Astro/vite builda i a11y testova.

## 4. Napušteni i zastarjeli paketi

Mjerilo: datum zadnjeg izdanja na npm registryju, `deprecated` oznaka, razmak od zadnje verzije.

- **Deprecated:** nijedan direktni paket.
- **`@resvg/resvg-js` 2.6.2:** zadnje izdanje 2024-03-26 (~1000 dana). Radi samo pri buildu (OG slike, ADR-018) nad našim SVG-om; nema otvorenih advisoryja u auditu. Rizik: nema nove verzije ako izađe problem. Rezerva: zamjena (npr. `@resvg/resvg-wasm`) uz novi ADR. Prati se, ne mijenja se.
- **`husky` 9.1.7:** zadnje izdanje 2024-11-18; mali, stabilan, dev only. Bez akcije.
- Ostali direktni paketi imaju izdanje u zadnjih 11 mjeseci (većina u zadnjih 60 dana).
- Zaostaju za zadnjom verzijom (nije sigurnosni nalaz, samo informacija): `@astrojs/cloudflare` 14 → 15 (major), `typescript` 6 → 7 (major), `stylelint-order` 8 → 9 (major), plus minor/patch (`astro`, `wrangler`, `three`, `satori`, `svelte`, `eslint`…). Nadogradnje su zasebni taskovi.

## 5. Šta nije provjereno

- Transitivni paketi nisu pojedinačno provjereni na napuštenost, samo direktni.
- Provjera licenci je nad Windows instalacijom (`@img/sharp-win32-x64`); na CI-u (Linux) ide `@img/sharp-linux-x64` s istim licencama, ali to nije posebno provjereno.
- Nije provjereno da li se `sharp`/`lightningcss` pojavljuju u `dist/`; po arhitekturi rade samo pri buildu.
- Audit je snimak; nove advisorye hvata CI.

## 6. Otvoreno pitanje

❓ Proširiti §11 izuzetak (MPL-2.0 samo za build/dev alate) na `lightningcss`, `axe-core`, `@axe-core/playwright` i LGPL `sharp`/libvips? Preporuka: da. Dok ne odlučiš, ovaj dokument bilježi odstupanje.
