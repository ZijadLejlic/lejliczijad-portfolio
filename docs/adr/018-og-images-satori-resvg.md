# ADR-018 · OG slike pri buildu: satori + resvg (MPL-2.0) i originalni TTF fontovi

- **Status:** Accepted
- **Datum:** 2026-12-08
- **Task:** P1.SEO.03
- **Odobrio:** Zijad (chat, 2026-12-08, opcija "Prihvati MPL-2.0")
- **Dopunjuje:** tech.md §2 (satori + `@resvg/resvg-js`), AGENTS.md §11 (dozvoljene licence), ADR-013 i ADR-017 (fontovi)

## Kontekst
tech.md §2 predviđa `satori` + `@resvg/resvg-js` za OG slike, ali oba paketa imaju licencu **MPL-2.0**, koja nije na listi iz AGENTS.md §11 (MIT, Apache-2.0, BSD, ISC, OFL). Satori uz to ne čita WOFF2, a web fontovi sajta su WOFF2.

## Odluka
- `satori` 0.64.3 i `@resvg/resvg-js` 2.6.2 su **devDependencies** i rade samo pri buildu, u Nodeu (`scripts/og/`). Ništa iz njih ne ide u browser, Worker ni `dist/` osim nacrtanih PNG slika.
- MPL-2.0 je dozvoljen **samo za build-time alate** (izuzetak u AGENTS.md §11). MPL je copyleft na nivou fajla: obaveza objave nastaje samo ako mijenjamo njihove fajlove, što ne radimo.
- Renderer čita **originalne TTF fajlove** iz istih Fontshare ZIP-ova (`Fonts/WEB/fonts/*.ttf`): `ClashDisplay-Semibold.ttf`, `Satoshi-Regular.ttf`, `Satoshi-Medium.ttf`. Nema konverzije ni subsettinga (ADR-013). `scripts/fonts/fetch.ts` ih preuzima uz puni SHA-256 i drži van gita (ADR-017). ITF FFL §01 izričito dozvoljava slike napravljene fontom ("Digital Images", "images").

## Posljedice
- Svaki build (lokalno, preview, produkcija) crta PNG za svaku indeksabilnu stranicu; trenutno ~0,25 s po slici.
- `@resvg/resvg-js` je nativni paket (prebuilt binarni fajlovi po platformi kroz optional dependencies), pa radi na Windowsu, macOS-u i Ubuntu runneru bez kompajliranja.
- Vitest unit projekat mora učitati ESM build `@shuding/opentype.js` (alias u `vitest.config.ts`), jer runner ne može izvršiti njegov UMD `main`.
- Nova MPL zavisnost za runtime (browser ili Worker) i dalje traži novi ADR.
