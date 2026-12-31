# P1.FX.24: Let kroz vortex do projekata

Odluka: [ADR-023](../../adr/023-home-orbit-depth.md). Tehnika: [tech.md §7.3](../../../tech.md#73-vortex-simulacija), „Let do projekata“, i §8, „Naslov leta“.

- `flight-1280.mp4` i `flight-375.mp4`: hero → projekti → nazad gore, snimljeno u stvarnom vremenu na produkcijskom buildu (točkić miša na 1280, dodir na 375).
- `375.jpg`, `768.jpg`, `1280.jpg`, `1920.jpg`: četiri trenutka leta po širini (skrol 0,35 · 0,6 · 0,8 · 1,05 ekrana).

## Izmjereno (2026-12-24, Apple M4, Chromium na pravom GPU-u, produkcijski build)

Skrol kroz let dolje i gore, uz uključen adaptivni kvalitet. CLS je 0 i nema horizontalnog skrola ni u jednom redu.

| Ekran | Unos | Tier | FPS | p99 frame | Promjena tiera |
|---|---|---|---|---|---|
| 1280×800, DPR 2 | točkić miša | high | 60 | 18,6 ms | nema |
| 1280×800, DPR 2 | tastatura (Space, Shift+Space) | high | 59,7 | 18,8 ms | nema |
| 1920×1080, DPR 2 | točkić miša | high | 60 | 18,7 ms | nema |
| 768×1024, DPR 2 | dodir | medium | 60 | 18,7 ms | nema |
| 375×812, DPR 3 | dodir | medium | 60 | 18,7 ms | nema |
| 1280×800, DPR 2 | točkić miša | medium (`?fx=medium`, adaptivni kvalitet isključen) | 60 | 18,7 ms | nije primjenjivo |

> Od P5.UP.02 (2026-12-31) dodatna visina je 20 % ekrana (10 % na telefonu), a riječi naslova više ne prate skrol. Snimci i mjerenja ovdje su iz prve verzije.

Dodatna visina dok FX radi: 90 % ekrana od 48em naviše, 55 % na telefonu. Bez FX-a, bez JS-a, na low tieru i uz reduced motion je nema.

Kontrast teksta iznad čestica (produkcijski build, `?fx=high`), najslabiji piksel iza svakog bloka na 20 mjesta skrola, od 0 do 1,9 ekrana:

| Širina | text (4,5) | muted (4,5) | accent (4,5) | large (3) |
|---|---|---|---|---|
| 1280 | 4,92:1 | 4,85:1 | 4,72:1 | 3,31:1 |
| 375 | 4,92:1 | 4,85:1 | 4,72:1 | 3,31:1 |

Memorija (`fx-memory`, 50 navigacija i 10 min mirovanja, produkcijski build): GPU 0 % rasta, JS heap najviše 8,5 %, na kraju 7,1 % (granica 10 %).

Nije provjereno: stvarni telefon i tablet (375 i 768 px su emulacija na istom računaru), Safari na uređaju, Firefox i pravi touchpad (Chromium mu šalje iste `wheel` događaje kao točkiću).
