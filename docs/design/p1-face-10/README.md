# P1.FACE.10: Mjesto lica po breakpointu

Dev server (`astro dev`, pa se na dnu vidi Astro toolbar), headed Chromium na Apple M4, `?fx=high`, 3,5 s nakon što je vortex krenuo. Glava je proceduralni placeholder (P1.FACE.02), ne sken.

## Izabrano (Zijad, 2026-12-08: varijanta B na mobilnom)

| Širina | Mjesto | `--fx-face-dim` | `--fx-face-fade` | Fajl |
|---|---|---|---|---|
| 375 × 812 | velika glava u sredini, iza teksta | 0,55 | 0,2 | [hero-375.jpg](hero-375.jpg) |
| 360 × 640 | isto (nizak telefon) | 0,55 | 0,2 | [hero-360.jpg](hero-360.jpg) |
| 768 × 1024 | iza desne polovine teksta | 0,45 | 0,25 | [hero-768.jpg](hero-768.jpg) |
| 1280 × 800 | desno od H1, puna jačina | 0 | 0,34 | [hero-1280.jpg](hero-1280.jpg) |
| 1920 × 1080 | isto, odsječena ivicom ekrana | 0 | 0,34 | [hero-1920.jpg](hero-1920.jpg) |

`--fx-face-dim` zatamnjuje cijelu glavu, a `--fx-face-fade` je dio visine sidra (odozdo) preko kojeg glava izblijedi, pa vrat ne ulazi u tekst ni u red s dugmadima.

## Varijante za mobilni (poređenje)

| Varijanta | 375 × 812 | 360 × 640 |
|---|---|---|
| A · iznad teksta (sidro u gridu, bez zatamnjenja) | [variant-a-375.jpg](variant-a-375.jpg) | [variant-a-360.jpg](variant-a-360.jpg) |
| **B · iza teksta, zatamnjena 55 % (izabrana)** | [variant-b-375.jpg](variant-b-375.jpg) | [variant-b-360.jpg](variant-b-360.jpg) |
| C · prva verzija iz P1.HOME.02 + 30 % zatamnjenja | [variant-c-375.jpg](variant-c-375.jpg) | [variant-c-360.jpg](variant-c-360.jpg) |

## Kontrast (najsvjetliji piksel iza teksta, `tests/e2e/fx-face-placement.spec.ts`)

Najlošiji izmjereni omjer po tonu štita, kroz 4 framea, lokalno (headed Chromium, M4). U CI-u se test preskače (nema hardverskog WebGL-a).

| Širina | large (H1, prag 3) | text (prag 4,5) | muted (prag 4,5) |
|---|---|---|---|
| 375 | 3,31:1 | 12,66:1 | 4,85:1 |
| 768 | 3,31:1 | 18,54:1 | 4,85:1 |
| 1280 | 3,31:1 | 4,92:1 | 4,85:1 |
| 1920 | 3,31:1 | 7,90:1 | 4,85:1 |

Brojke su iste kao plafoni štitova iz P1.FX.12 (3,31 i 4,85), jer štitovi rade i preko lica: lice se crta prije njih (`renderOrder` 5 < 10).

## Nije provjereno

- Pravi telefon i tablet (P1.QA.08); prepoznatljivost na pravom skenu (P1.FACE.11).
- Kako mjesto izgleda zajedno s intro animacijom, praćenjem miša i skrol morphom (P1.FACE.06–09).
