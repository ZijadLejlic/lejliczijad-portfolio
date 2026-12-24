# P1.FX.26: 3D znakovi usluga i prsten oko dugmeta

Odluka: [ADR-023](../../adr/023-home-orbit-depth.md). Tehnika: [tech.md §7.3](../../../tech.md#73-vortex-simulacija), „Znakovi usluga“ i „Prsten oko zadnjeg dugmeta“.

- `signs-1280.mp4` i `signs-375.mp4`: svih šest usluga redom, pa kraj stranice i prsten oko dugmeta, snimljeno u stvarnom vremenu na produkcijskom buildu. Na 1280 miš na kraju pomjera dugme.
- `signs-1280.jpg` (high tier) i `signs-375.jpg` (low tier): svih šest znakova.
- `button-375.jpg`, `button-768.jpg`, `button-1280.jpg`, `button-1920.jpg`: kraj stranice.

Za edukativni video, SEO i AI Zijad je 2026-12-24 izabrao kapu, lupu i iskru, iste motive kao male ikone u listi. Druge skice su bile knjiga, stupci sa strelicom i mreža čvorova.

## Izmjereno (2026-12-24, Apple M4, Chromium na pravom GPU-u, produkcijski build)

Skrol do usluga, otvaranje svih šest, skrol do kraja i nazad, uz uključen adaptivni kvalitet. Nema horizontalnog skrola, a konzola je čista.

| Ekran | Tier | FPS | p99 frame | Promjena tiera |
|---|---|---|---|---|
| 1280×800, DPR 2 | high | 60 | 17,7 ms | nema |
| 1920×1080, DPR 2 | high | 60 | 17,7 ms | nema |
| 768×1024, DPR 2 | medium | 60 | 17,7 ms | nema |
| 375×812, DPR 3 | medium | 60 | 17,7 ms | nema |
| 1280×800, DPR 2 (`?fx=medium`, adaptivni kvalitet isključen) | medium | 60 | 17,7 ms | nije primjenjivo |

CLS je 0 na sve četiri širine kad se usluge otvaraju klikom.

Prsten prema dugmetu na 1280 px, prosjek 8 snimaka: sredina prstena je do 0,8 px od sredine dugmeta u mirovanju, poslije skrola i poslije promjene veličine prozora. Uz magnetni pomak natpisa od 12 px prsten se pomjeri 11,4 px.

Kontrast teksta iznad canvasa, najslabiji piksel iza svakog bloka u uslugama i na kraju stranice, tokom promjene znaka i poslije nje:

| Širina | muted (4,5) | accent (4,5) | large (3) |
|---|---|---|---|
| 375 | 4,85:1 | 5,47:1 | 7,27:1 |
| 768 | 4,85:1 | 5,47:1 | 5,10:1 |
| 1280 | 4,85:1 | 5,47:1 | 6,21:1 |
| 1920 | 4,85:1 | 5,47:1 | 4,29:1 |

FX chunk: 178,8 KB gzip (granica 180 KB; u P1.FX.25 je bio 173,9 KB). Ostaje oko 1 KB, pa sljedeći FX task prvo mora nešto smanjiti.

Memorija (`fx-memory`, 50 navigacija i 10 min mirovanja, produkcijski build): GPU 0 % rasta, JS heap najviše 7,7 %, na kraju 5,7 % (granica 10 %). 15 posjeta projektima ne ostavlja nijednu teksturu.

Nije provjereno: stvarni telefon i tablet (375 i 768 px su emulacija na istom računaru), Safari i Firefox s pravim GPU-om.
