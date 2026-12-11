# P1.FACE.13: Mobilni hero, glava glavna

Ispod 768 px glava više ne stoji iza teksta zatamnjena 55 % (varijanta B iz P1.FACE.10), nego iznad H1, nezatamnjena, u oku blago utišanog vortexa. Skrolom se raspada u vortex kao i ranije, a vortex se tada vraća u punu jačinu.

## Varijante (375 × 812, dev server, headed Chromium na Apple M4)

Na dnu snimaka se vidi Astro dev toolbar.

| Varijanta | Opis | Snimak |
|---|---|---|
| A | Centrirana glava iznad H1, vortex na ~25 % | [variant-a-375.jpg](variant-a-375.jpg) |
| B | Veća glava odsječena desnim rubom (kao hero smjer C), vortex na ~25 %; hero ~65 px viši od ekrana | [variant-b-375.jpg](variant-b-375.jpg) |
| **C** | **Centrirana glava u oku vortexa (kao na tabletu), vortex na ~55 %** | [variant-c-375.jpg](variant-c-375.jpg) |

Zijad je izabrao **C** (2026-12-11).

## Konačno (varijanta C)

Snimci su s telefonskom emulacijom (touch, medium tier, najviše 12k tačaka lica, `?intro=off`).

| Širina | Snimak |
|---|---|
| 360 × 800 | [final-360x800.jpg](final-360x800.jpg) |
| 375 × 812 | [final-375x812.jpg](final-375x812.jpg) |
| 414 × 896 | [final-414x896.jpg](final-414x896.jpg) |

## Šta se promijenilo

- **Raspored:** na telefonu je sidro glave u toku dokumenta, u srednjem redu mreže heroa, između gornjih labela i H1 (`min-block-size: 30svh`). Glava zato po konstrukciji ne može preklopiti H1. Na tabletu i desktopu sidro je i dalje apsolutno, kao ranije.
- **Glava:** bez zatamnjenja (`--fx-face-dim: 0`), vrat izblijedi preko donjih 18 % kutije.
- **Vortex:** glava je u oku vortexa kao na tabletu (`--fx-face-vortex: 1`), a cijeli vortex je utišan na ~55 % (`--fx-face-vortex-quiet: 0.45`) dok je glava na ekranu. Utišanost ide istom oprugom i istim raspadom kao oko, pa se vortex vraća u punu jačinu dok se glava skrolom raspada.
- **Nagib diska:** glava je na telefonu visoko u ekranu, pa je kamera disk vidjela odozdo i prednji dio prstena je prelazio preko usta. Nagib diska sada dobija i ugao pod kojim kamera gleda oko; na tabletu i desktopu je to ~0,03 rad (bez vidljive promjene).

## Izmjereno

Build (`pnpm build`, `astro preview`), headed Chromium, M4, `tests/e2e/fx-face-placement.spec.ts` (najsvjetliji piksel iza teksta u 4 uzorka):

| Širina | H1 (large, prag 3:1) | muted (prag 4,5:1) | text (prag 4,5:1) |
|---|---|---|---|
| 360 | 3,31:1 | ≥ 4,85:1 | 18,54:1 |
| 375 | 3,31:1 | ≥ 4,85:1 | 18,54:1 |
| 414 | 3,31:1 | ≥ 4,85:1 | 18,54:1 |
| 768 / 1280 / 1920 | 3,31:1 | ≥ 4,85:1 | 4,92:1 |

- `tests/e2e/fx-vortex-eye.spec.ts`: oko i utišanost na 360, 375 i 414 px, povratak u punu jačinu na kraju raspada i ponovni ulazak na skrol gore; tablet i desktop bez utišavanja; high tier ≥ 55 FPS.
- `tests/e2e/hero.spec.ts` (radi i u CI-u, bez FX-a): na 360×800, 375×812, 414×896 i 360×640 kutija glave je ispod labela i iznad H1, visoka ≥ 29 % ekrana, a H1 je na prvom ekranu.
- Na dev serveru `fx-face-placement.spec.ts` pada na 360 i 375 px, jer Astro dev toolbar na dnu ekrana prekriva badge dostupnosti. U buildu toolbara nema i test prolazi.

## Poznato

- Na kratkom telefonu (360 × 640) hero je viši od ekrana: H1 je vidljiv, a CTA dugmad su ispod prvog ekrana.
- Nije provjereno na pravom telefonu (P1.QA.08), u Safariju ni Firefoxu, ni FPS na slabijem telefonu (P3.PERF.02).
