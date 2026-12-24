# P1.FX.23: Orbita s dubinom

Odluka: [ADR-023](../../adr/023-home-orbit-depth.md). Tehnika: [tech.md §7.3](../../../tech.md#73-vortex-simulacija), „Orbita na početnoj“.

- `walkthrough-1280.mp4` i `walkthrough-375.mp4`: cijela početna, dolje pa brzo nazad gore (`?fx=high`).
- `375.jpg`, `768.jpg`, `1280.jpg`, `1920.jpg`: hero po širini.

## Izmjereno (2026-12-24, Apple M4, Chromium na pravom GPU-u, dev server)

Skrol kroz cijelu stranicu dolje i gore za 12 s, uz uključen adaptivni kvalitet.

| Ekran | Tier | FPS | p99 frame | Promjena tiera |
|---|---|---|---|---|
| 1280×800, DPR 2 | high | 60 | 16,8 ms | nema |
| 1920×1080, DPR 2 | high | 60 | 16,8 ms | nema |
| 375×812, DPR 3 | high | 60 | 16,8 ms | nema |
| 1280×800, DPR 2 | medium (`?fx=medium`, adaptivni kvalitet isključen) | 60 | 16,8 ms | nije primjenjivo |

Kontrast teksta iznad čestica, najslabiji piksel iza svakog bloka na 27 mjesta skrola:

| Širina | text (4,5) | muted (4,5) | accent (4,5) | large (3) |
|---|---|---|---|---|
| 1280 | 5,15:1 | 4,85:1 | 4,72:1 | 3,31:1 |
| 375 | 5,15:1 | 4,85:1 | 4,72:1 | 3,31:1 |

Nije mjereno na stvarnom telefonu; 375 px je emulacija na istom računaru.

Memorija (`fx-memory`, 50 navigacija i 10 min mirovanja): GPU 0 % rasta, JS heap najviše 9,3 %, na kraju 6,5 % (granica 10 %).
