# P1.FX.25: Slike projekata iz čestica

Odluka: [ADR-023](../../adr/023-home-orbit-depth.md). Tehnika: [tech.md §7.3](../../../tech.md#73-vortex-simulacija), „Slike projekata“.

- `pictures-1280.mp4` i `pictures-375.mp4`: hero → projekti → nazad na prethodni → usluge, snimljeno u stvarnom vremenu na produkcijskom buildu. Na 1280 se na kraju projekat mijenja i mišem.
- `375.jpg`, `768.jpg`, `1280.jpg`, `1920.jpg`: slika se slaže, stoji, pretvara se u sljedeću, zadnji projekat.

## Izmjereno (2026-12-24, Apple M4, Chromium na pravom GPU-u, produkcijski build)

Skrol kroz hero, projekte i usluge, dolje i gore, uz uključen adaptivni kvalitet. Nema horizontalnog skrola, a konzola je čista.

| Ekran | Tier | FPS | p99 frame | CLS | Promjena tiera |
|---|---|---|---|---|---|
| 1280×800, DPR 2 | high | 60 | 18,7 ms | 0,0004 | nema |
| 1920×1080, DPR 2 | high | 60 | 18,7 ms | 0,0001 | nema |
| 768×1024, DPR 2 | medium | 60 | 18,7 ms | 0,0002 | nema |
| 375×812, DPR 3 | medium | 60 | 18,7 ms | 0,0008 | nema |
| 1280×800, DPR 2 (`?fx=medium`, adaptivni kvalitet isključen) | medium | 60 | 18,7 ms | 0 | nije primjenjivo |

Kontrast teksta iznad canvasa, najslabiji piksel iza svakog bloka na 14 mjesta skrola, tokom promjene i poslije nje:

| Širina | muted (4,5) | accent (4,5) | large (3) |
|---|---|---|---|
| 375 | 4,85:1 | 4,76:1 | 3,36:1 |
| 768 | 4,92:1 | 4,72:1 | 4,14:1 |
| 1280 | 4,85:1 | 4,72:1 | 3,36:1 |
| 1920 | 4,85:1 | 4,72:1 | 3,31:1 |

FX chunk: 173,9 KB gzip (granica 180 KB; u P3.PERF.01 je bio 162,4 KB). Za P1.FX.26 ostaje oko 6 KB.

Memorija: 15 posjeta projektima ne ostavlja nijednu teksturu (GPU 15,34 MB prije i poslije). 50 navigacija i 10 minuta mirovanja: GPU 0 %, JS heap najviše 7,2 % (granica 10 %).

Nije provjereno: stvarni telefon i tablet (375 i 768 px su emulacija na istom računaru), Safari i Firefox s pravim GPU-om. Izvorne slike su široke 800 ili 1200 px, pa su na 1920 px s DPR 2 malo mekše od ekrana, kao i ranije.
