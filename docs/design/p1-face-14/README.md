# P1.FACE.14: Bočno svjetlo i rub siluete na licu

Svaka tačka u `face.bin` sada nosi normalu (1 bajt, format verzija 2). Shader iz nje računa meko ključno svjetlo odozgo lijevo (strana teksta), tamniju desnu stranu i tanak svijetli rub na desnoj strani siluete. Svjetlo stoji, a glava se okreće prema kursoru, pa svjetlo klizi preko lica.

## Varijante

Snimci: dev server, headed Chromium na Apple M4, high tier, `?intro=off`, kursor na 30 % širine (glava gleda prema H1). Redom s lijeva: **bez svjetla** (kao do sada), **A**, **B**, **C**.

| Varijanta | Ključno svjetlo | Sjena (`SHADOW`) | Osvijetljeno (`GAIN`) | Wrap | Rub (jačina / tankoća) |
|---|---|---|---|---|---|
| A · meko | (−0,55; 0,45; 0,70) | 0,50 | 1,15 | 0,50 | 0,5 / 3,5 |
| **B · bočno** | (−0,75; 0,40; 0,50) | 0,25 | 1,35 | 0,25 | 0,8 / 3 |
| C · dramatično | (−0,85; 0,35; 0,40) | 0,12 | 1,50 | 0,10 | 1,0 / 2,5 |

- Desktop 1280 × 800 (desna strana heroa): [variants-1280.jpg](variants-1280.jpg)
- Telefon 375 × 812 (desktop emulacija, bez touch): [variants-375.jpg](variants-375.jpg)

Krupni planovi lica (`/_dev/fx?scene=face`, ispred i okrenuto 25°) su lokalno u `content/intake/_raw/renders/p1-face-14/` (biometrija, nisu u repou).

Zijad je izabrao **B · bočno** (2026-12-11). Vrijednosti u `FACE_LIGHT` (`src/fx/face/points.ts`) su one iz tabele.

## Izmjereno

Prosječna svjetlina lijeve i desne polovine lica na dev sceni (1280 × 800 @2, ispred):

| | Lijevo | Desno |
|---|---|---|
| Bez svjetla | 16,95 | 18,12 |
| A | 17,82 | 16,85 |
| B | 18,88 | 13,47 |

## Fajl

| | Sirovo | Brotli (q11) |
|---|---|---|
| Verzija 1 (P1.FACE.11) | 245.040 B | 192.064 B |
| Verzija 2 sa normalama, pozicije kao ranije | 280.040 B | ~208.500 B (preko 200 KB) |
| **Verzija 2, pozicije na svakoj 4. i16 vrijednosti** | **280.040 B** | **183.236 B** |

Korak pozicija je ~1·10⁻⁴ jedinica modela, ispod 0,1 px i na najvećoj glavi (desktop 1920).
