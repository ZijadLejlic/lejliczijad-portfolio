# ADR-019 · GSAP pod "Standard no-charge" licencom

- **Status:** Accepted
- **Datum:** 2026-12-09
- **Task:** P1.HOME.11
- **Odobrio:** Zijad (chat, 2026-12-09, opcija "Prihvati GSAP")
- **Dopunjuje:** tech.md §2 i ADR-007 (GSAP + Lenis), AGENTS.md §11 (dozvoljene licence)

## Kontekst
tech.md §2 i ADR-007 biraju GSAP (core, ScrollTrigger, SplitText, Flip) za scroll animacije. GSAP 3.15.1 nema OSI licencu, nego vlastitu ["Standard no-charge license"](https://gsap.com/standard-license): besplatna je i za komercijalnu upotrebu, uključujući sve pluginove, a ograničava samo upotrebu u alatima koji konkurišu Webflowu (vizuelni builderi sajtova i animacija). AGENTS.md §11 dozvoljava samo MIT, Apache-2.0, BSD, ISC i OFL.

## Odluka
- `gsap` 3.15.1 je **dependency** (ide u browser), tačna verzija.
- Licenca je dozvoljena **samo za GSAP** (izuzetak u AGENTS.md §11). Lični portfolio nije alat koji konkuriše Webflowu.
- GSAP nikad nije u početnom bundleu: `src/lib/motion-controller.ts` ga učitava dynamic importom (`src/lib/motion-gsap.ts`) samo na stranici s `data-reveal` ili `data-scroll-out` i samo bez reduced motion. Chunk (core + ScrollTrigger + SplitText) je 47,8 KB gzip, ispod budžeta od 55 KB (tech.md §14).

## Posljedice
- Pri svakoj major nadogradnji GSAP-a ponovo se čita licenca; promjena uslova traži novi ADR.
- Ako GSAP ikad postane neprihvatljiv, ugovor s komponentama su samo atributi (`src/lib/motion.ts`), pa se biblioteka može zamijeniti bez diranja sekcija.
- Nova zavisnost s licencom van liste iz §11 i dalje traži svoj ADR.
