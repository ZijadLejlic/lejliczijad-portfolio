# P1.FX.03: statični poster vortexa

Poster je still stvarne vortex scene (AVIF), ispod koje je CSS gradijent. Prikazuje se kad je FX `static`, bez JS-a i dok se WebGL ne učita. Komponenta i ugovor su u [tech.md §7.1](../../../tech.md#71-životni-ciklus).

| Fajl | Veličina | Dimenzije |
|---|---|---|
| `src/assets/fx/vortex-poster-landscape.avif` | ~39 KB | 1920×1080 |
| `src/assets/fx/vortex-poster-portrait.avif` | ~35 KB | 1080×1920 |

Budžet iz tech.md §14 je ≤ 60 KB po slici.

## Kako se ponovo snima
Potrebno: display i pravi GPU (headless Chromium koristi softverski GL, pa FX javlja `static` i ništa se ne crta).

```bash
pnpm dev
```

```bash
node scripts/fx/capture-poster.ts <out-dir> http://localhost:4321
```

Skripta otvara `/_dev/fx?scene=vortex&fx=high&panel=off` (headed Chromium, DPR 1), skriva header, Astro dev toolbar i trenutni poster, čeka 10 s da se disk smiri i snimi `vortex-poster-landscape.png` i `vortex-poster-portrait.png`.

Zatim se PNG kodira u AVIF (quality 40, effort 9, chroma 4:2:0), npr. preko `sharp` (`.avif({ quality: 40, effort: 9, chromaSubsampling: '4:2:0' })`) ili `avifenc`, i upiše u `src/assets/fx/`. `sharp` nije zavisnost projekta, pa se koristi jednokratno.

Nakon kodiranja se svjetla kompresuju ispod plafona najstrožeg tona (P1.FX.12): `L' = c · (1 − e^(−L/c))` u linearnoj luminanci, c = 0,007, pa ponovo AVIF; izmjereni maksimum mora ostati ispod `posterMaxLuminance()` (detalji u [p1-fx-12/README.md](../p1-fx-12/README.md#poster)).

## Šta se provjerava
`tests/e2e/fx-poster.spec.ts` (5 Playwright projekata): poster je dekorativan, `pointer-events: none`, ispod canvasa; ima gradijent i AVIF, a učitava se samo jedna slika po orijentaciji; pokriva viewport na 375/768/1280/1920 bez horizontalnog skrola; sakrivanje i vraćanje ne daju layout shift; poster nije LCP element (Chromium).
