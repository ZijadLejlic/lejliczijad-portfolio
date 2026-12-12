# P3.PERF.02 · Test slabog uređaja

> 2026-12-12 · Chromium (Playwright, headed) na Apple M4 · produkcijski build (`pnpm build`) serviran kroz `wrangler dev`
> Test: [`tests/e2e/perf-slow-device.spec.ts`](../../tests/e2e/perf-slow-device.spec.ts)

## Uslovi

- **CPU:** `Emulation.setCPUThrottlingRate` 6×.
- **Mreža:** DevTools "Slow 4G": RTT 562,5 ms, 180 KB/s dolje, ~84 KB/s gore; keš isključen, svaki test ima svjež kontekst (hladan load).
- **Profili:** telefon (Pixel 7 emulacija: 412 × 839, DPR 2,625, touch, mobilni UA) i slab laptop (1280 × 800, DPR 1).
- **Stranice:** Home (glava od tačaka), Contact (forma), 404 (čestični "404"). Ostale stranice još ne postoje.
- **LCP i CLS:** PerformanceObserver na hladnom loadu, do kraja intra glave ili 404 cifara.
- **INP:** najsporija interakcija (Event Timing, prag 16 ms): telefon otvori i zatvori meni (tap, `Esc`, tap na X); Contact tap/klik u polje Name, kucanje, slanje prazne forme (zod validacija, greške, fokus); Home i 404 tap/klik na H1 i 4 × Tab.
- **FPS:** rAF intervali u dva prozora od 8 s (prvi uključuje eventualne padove tiera), drugi load s `?fx=debug` da se pročitaju detektovani tier i promjene tiera.

## Rezultati (nakon popravke CLS-a, ispod)

| Profil | Stranica | LCP | LCP element | CLS | INP | FX FPS (prvih / stabilnih 8 s) | p95 frame | Tier |
|---|---|---|---|---|---|---|---|---|
| Telefon | Home | 1500 ms | `p` (podnaslov) | 0 | 144 ms | 60 / 60 | 18,6 ms | medium, bez promjena |
| Telefon | Contact | 1512 ms | `p` | 0,0011 | 104 ms | 60 / 60 | 18,6 ms | medium, bez promjena |
| Telefon | 404 | 1500 ms | `span` (cifre) | 0 | 104 ms | 60 / 60 | 18,6 ms | medium, bez promjena |
| Laptop | Home | 1468 ms | `h1#hero-title` | 0 | 88 ms | 60 / 60 | 18,5 ms | high, bez promjena |
| Laptop | Contact | 1496 ms | `h1` | 0,0087 → 0,0004 | 80 ms | 60 / 60 | 18,5 ms | high, bez promjena |
| Laptop | 404 | 1484 ms | `span` | 0 | 72 ms | 60 / 60 | 18,6 ms | high, bez promjena |

Ciljevi (prd.md §2.2, NFR-03): LCP < 2,0 s, CLS < 0,05, INP < 200 ms, FX ≥ 30 FPS na telefonu (ili pad na `static`). Svih 6 prolazi. Nijedan frame duži od 50 ms. FX chunk se importuje na ~3,7–4,6 s (poslije `load` i idle), dakle dugo poslije LCP-a.

## Nalaz i popravka: CLS na Home (desktop)

Prvo mjerenje je dalo **CLS 0,0696** na Home pri 1280 px (2 pomaka `div.hero__copy` na ~1,45 s i ~1,52 s, ponovljivo). Uzrok: H1 heroa je imao `max-inline-size: 12ch`, a podnaslov `40ch`. `ch` je širina cifre "0" u fontu koji se trenutno koristi; fallback fontovi (Arial sa `size-adjust`, P1.DS.03) imaju užu "0" (Clash 600: 0,719 em, fallback 0,563 em; Satoshi 400: 0,683 em, fallback 0,543 em), pa je kolona bila uža i tekst se prelamao u više redova. Na Slow 4G fontovi stižu poslije prvog paint-a, kolona se raširi, blok se skrati, a pošto je usidren dolje, pomjeri se. Na brzoj mreži fontovi stignu prije paint-a, pa ranije mjerenje (P1.DS.03) nije vidjelo pomak.

Popravka (`src/components/sections/Hero.astro`): mjere su u `em`, izračunate iz `ch` učitanih fontova (8,628 em = 12 ch, 27,32 em = 40 ch), pa je izgled s pravim fontom isti do piksela. Provjereno na 412, 768, 1024, 1280 i 1920 px: visine H1, podnaslova i bloka su iste s fallbackom i s pravim fontom, a na hladnom loadu nema nijednog layout shifta.

Isti obrazac postoji još u `--measure-prose: 68ch` (tokens.css), H1 na Contactu (`16ch`) i H1 case studyja (`18ch`). I oni su prebačeni u `em` (46,444 em, 11,504 em, 12,942 em), u istom PR-u: CLS na Contactu (laptop) je pao s 0,0087 na 0,0004, a broj elemenata čija se visina mijenja pri zamjeni fonta na `/_dev/ui` pri 1280 px s 24 na 3. Izgled s pravim fontom je isti na Contactu, case studyju i `/_dev/ui` (412–1920 px), osim `Text` veličine `small` (Satoshi 500, šira "0"): mjera je 650 umjesto 660 px pri 14 px (~67 umjesto 68 znakova), bez promjene prelamanja u galeriji.

## Ograničenja (šta ovo mjerenje ne kaže)

- **GPU nije usporen.** DevTools usporava samo CPU; vortex i glava se crtaju na GPU-u M4. FX drži 60 FPS i uz 6× CPU, što znači da FX nije vezan za CPU (simulacija i crtanje su na GPU-u, main thread radi malo po frameu). Koliko FPS daje GPU srednjeg Android telefona ovo ne mjeri; to je P1.QA.08 (pravi uređaji) i adaptivni kvalitet (tech.md §7.2) u stvarnosti.
- **Tier na telefonu:** emulacija daje `medium` (mobilni UA spušta tier za jedan nivo); pravi telefon može dobiti drugi tier od detect-gpu.
- **INP** je mjeren preko nekoliko skriptiranih interakcija, ne preko pravih korisnika (RUM je P3.PERF.06).
- Samo Chromium (CPU i mrežno usporavanje traže DevTools protokol). Safari i Firefox nisu mjereni.
- Test se u CI-u preskače (treba hardverski WebGL).

## Pokretanje

```bash
pnpm build
pnpm exec playwright test tests/e2e/perf-slow-device.spec.ts --project=chromium --headed --workers=1
```

Jedan worker je namjeran: paralelni testovi bi dijelili CPU domaćina i iskrivili brojke. Ako na portu 4322 već radi stari `astro preview`, test će ga ponovo iskoristiti; tada pokrenuti svjež server (npr. `pnpm exec wrangler dev -c dist/server/wrangler.json --port 4331`) i dodati `PLAYWRIGHT_BASE_URL=http://localhost:4331`.
