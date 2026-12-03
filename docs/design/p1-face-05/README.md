# P1.FACE.05: shader tačaka lica (screenshotovi za pregled)

> Status: **odobreno** (Zijad, 2026-12-03, na proceduralnoj glavi).
> Ovo je **privremena proceduralna glava** (P1.FACE.02), ne sken. "Prepoznaje se" se konačno provjerava kad sken zamijeni placeholder (P1.FACE.11), uz fino podešavanje gustine. Renderi skena nisu u repou (biometrija).

Snimljeno na `/_dev/fx?scene=face&fx=high&panel=off`, headed Chromium, Apple M4 (Metal), DPR 2 (slike smanjene na 1×), ~4 s nakon učitavanja. Na svim širinama 60 FPS i `GL error: none`. Glava je ovdje samo centrirana i skalirana da stane u ekran; mjesto, veličina i rez desnim rubom po breakpointu dolaze u P1.FACE.10, a okretanje mišem u P1.FACE.07.

| Prikaz | Slika |
|---|---|
| 375 px, telefon (medium tier, ograničeno na 12k tačaka) | [face-375.jpg](face-375.jpg) |
| 768 px | [face-768.jpg](face-768.jpg) |
| 1280 px | [face-1280.jpg](face-1280.jpg) |
| 1280 px, okrenuto 25° (`&yaw=25`) | [face-1280-yaw25.jpg](face-1280-yaw25.jpg) |
| 1920 px | [face-1920.jpg](face-1920.jpg) |
| 1280 px, vortex iza (`&vortex=1`, samo za poređenje stila; kompozicija je P1.FACE.10) | [face-1280-vortex.jpg](face-1280-vortex.jpg) |
| Shimmer u mirovanju (4 s, 320 px, 10 fps) | [face.gif](face.gif) |

## Šta shader radi
- **Luminanca → veličina i svjetlina:** svijetla koža daje veće i svjetlije tačke, tamni dijelovi (obrve, oči, usne, kosa) manje (×0,45) i mnogo slabije (×0,18). Sampler tu stavlja više tačaka, pa crte lica nastaju iz razlike u svjetlini, a ne iz praznine. Nivoi crne i bijele su 5. i 95. percentil luminance fajla, pa i taman sken koristi cijeli raspon.
- **Dubina:** tačke koje padaju iza vrha nosa prema ušima i potiljku (do 0,35 visine glave) postaju manje (×0,7) i slabije (×0,15); to daje volumen. Veličina je i dalje ∝ 1/dubina kao kod vortexa, s gornjom granicom 5 px.
- **Mekani rub:** ista tačka kao u vortexu (Gaussov pad + malo jezgro), bijela/siva iz tokena (`--color-text`, `--color-text-muted`), aditivno.
- **Shimmer:** svaka tačka sporo "diše" (alpha ±35 %, veličina ±12 %, pomak ±0,15 % visine glave) na 0,21–0,49 Hz; dio faze dijele susjedi, pa svjetlucanje klizi preko lica umjesto da treperi piksel po piksel. Daleko ispod 3 bljeska u sekundi (AGENTS.md §9).
- **Manje tačaka, veće tačke:** medium (20k), low (10k) i telefon (12k) dobijaju veće tačke (do ×1,6), da glava ne postane providna.

Sve vrijednosti su u `FACE_LOOK` u `src/fx/face/points.ts`. Lokalno: `pnpm dev`, pa `http://localhost:4321/_dev/fx?scene=face&fx=high&panel=off` (`&yaw=25` okreće glavu, `&mobile=1` daje budžet telefona, `&vortex=1` pušta vortex iza).
