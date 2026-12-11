# P1.FACE.12: Vortex oko glave u heru

Dev server (`astro dev`, pa se na dnu vidi Astro toolbar), headed Chromium na Apple M4, high tier.

| Širina | Snimak |
|---|---|
| 768 × 1024 (tablet) | [hero-768.jpg](hero-768.jpg) |
| 1280 × 800 | [hero-1280.jpg](hero-1280.jpg) |
| 1920 × 1080 | [hero-1920.jpg](hero-1920.jpg) |
| 1280 × 800, nakon skrola dolje i nazad gore | [hero-1280-after-scroll.jpg](hero-1280-after-scroll.jpg) |

Video (1280 × 800, `?intro=on`): [vortex-eye.webm](vortex-eye.webm). Redom: stranica se otvara sa diskom u staroj pozi (kao poster), glava se formira iz vortexa dok disk klizi na nju, skrol dolje raspada glavu i vraća disk u njegovu pozu (vidi se kod završnog CTA), skrol gore ga vraća oko glave.

## Šta se promijenilo

- Na tabletu i desktopu (`--fx-face-vortex: 1` u CSS-u heroa) centar diska prelazi na glavu: 12 % visine glave iznad centra njenih granica (prema licu), disk raste na 0,42 × visina glave i otvara se s nagiba 0,32 na 0,7 rad, pa se prsten vidi kao orbita oko glave.
- Oko ose diska je čisto "oko" (radijus 0,72 jedinice diska, mekan rub 60 %), pa nijedna čestica ne prelazi lice.
- Dok je oko otvoreno, čestice imaju depth test, pa okluder glave (P1.FACE.07) sakriva polovinu prstena koja prolazi iza glave. Prednja polovina prolazi ispod brade: krak više ne ulazi u bradu i vrat.
- Prelaz: opruga (kritično prigušena, ~1,4 s) kad se glava pojavi ili ode sa stranice; skrol raspad (P1.FACE.09) se primjenjuje direktno (smoothstep), pa disk prati skrol jednako kao tačke glave i vraća se istim putem.
- Telefon (`--fx-face-vortex: 0`) ostaje kao prije: glava iza teksta, disk u svojoj pozi, bez oka i bez depth testa.

## Izmjereno

- High tier drži ≥ 55 FPS dok disk prati skrol (`tests/e2e/fx-vortex-eye.spec.ts`, headed Chromium, M4).
- Kontrast teksta iznad lica i vortexa i dalje prolazi na 375, 768, 1280 i 1920 px (`tests/e2e/fx-face-placement.spec.ts`).
