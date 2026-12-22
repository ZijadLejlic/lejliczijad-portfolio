# P3.PERF.01: Analiza bundlea po rutama

Datum: 2026-12-22 · Build: `PUBLIC_DEPLOY_ENV=preview pnpm build` · Sve veličine su gzip (KB = 1024 B).

## Zaključak

Sve rute su unutar budžeta iz [tech.md §14](../../tech.md#14-performanse). Nije nađen kod u bundleu čije bi brisanje smanjilo ono što browser skida. Uklonjene su samo dvije neiskorištene konstante (`EVENT_NAME_MAX`, `UMAMI_EVENT_ORIGIN`), koje bundler ionako izbacuje, pa se veličine ne mijenjaju.

## Po rutama

Početni JS ne uključuje lijene (`import()`) chunkove.

| Ruta | HTML (≤ 40) | Početni JS (≤ 90) | CSS (≤ 35) |
|---|---|---|---|
| `/` | 5,1 | 17,1 | 9,5 |
| `/404` | 3,0 | 17,1 | 7,8 |
| `/blog` | 3,7 | 17,1 | 9,1 |
| `/contact` | 6,2 | **47,4** | 10,3 |
| `/faq` | 8,2 | 17,4 | 8,7 |
| `/lab` | 4,3 | 17,1 | 8,8 |
| `/lab/face-scan-explained` | 7,2 | 24,5 | 9,6 |
| `/privacy` | 7,8 | 17,1 | 8,9 |
| `/services` | 4,4 | 17,1 | 8,5 |
| `/terms` | 5,7 | 17,1 | 8,9 |
| `/work` | 4,4 | 18,8 | 9,7 |
| `/work/aps-aluminium` | 5,5 | 17,6 | 11,2 |
| `/work/promax-home` | 5,8 | 17,6 | 11,2 |

Fontovi (preload) su na svakoj ruti 2 fajla, 42,7 KB (≤ 90).

## Lijeni chunkovi

| Grupa | Kad se učitava | Veličina | Budžet |
|---|---|---|---|
| FX (`fx` + `renderer` + `points` + sitno) | poslije `load`, kad tier nije `static` | 162,4 | ≤ 180 |
| GSAP scroll animacije (`motion-gsap` + `ScrollTrigger`) | stranice sa scroll animacijama | 49,5 | ≤ 55 |
| GSAP Flip (`work-filter-flip` + `ScrollTrigger`) | filter na `/work` | 52,4 | ≤ 55 |
| Lenis | smooth scroll | 6,1 | – |
| `detect-gpu` + jedna od 16 benchmark tabela | određivanje FX tiera | 3,6 + najviše 11,9 | – |
| Debug panel | samo `?fx=debug` | 3,9 | – |

`ScrollTrigger` chunk je zajednički, pa `/work` s oba GSAP dijela skida oko 56 KB, od čega je dio naš kod (`motion-gsap`, `work-filter-flip`), a ne sama biblioteka.

FX i GSAP budžete trenutno ne provjerava nijedna skripta (`check:bundle` gleda samo početni JS), pa ih treba ponovo izmjeriti nakon veće FX ili animacijske promjene.

## Najveće stavke i zašto ostaju

- **`/contact`, skripta forme (28,6 KB):** uglavnom zod. Zbog iste sheme na klijentu i serveru (AGENTS.md §6.5) ostaje. Zod 4 `classic` API veže i JSON Schema dio uz svaku shemu (~15 KB prije kompresije), pa ga tree-shaking ne izbacuje. Ako `/contact` ikad zatreba manje: zod učitati lijeno pri prvom fokusu forme (procjena ~28 KB manje početnog JS-a), ili preći na `zod/mini` (nova direktna zavisnost, traži odobrenje).
- **`renderer` (127,4 KB):** three.js `WebGLRenderer`. Naš dio je oko 3 KB prije kompresije.
- **Mnogo sitnih fajlova (22+ po ruti):** skripte komponenti su zasebni fajlovi jer CSP ne dozvoljava inline module (P3.SEC.02). To su zahtjevi, ne suvišan kod.

## Provjereno, a nije uklonjeno

- Nema izvornih fajlova koje ništa ne importuje.
- `ArchitectureDiagram`, `Feature`, `Metric` i `VideoWalkthrough` (case study) trenutno koriste samo testovi. Spremljeni su za buduće case studyje i nisu u browser bundleu.
- `svelte` i njegovi lint/format paketi nemaju nijedan `.svelte` fajl; ostaju za kalkulator (P2.EST). Samo su dev zavisnosti.

## Kako ponoviti

```
pnpm build
pnpm check:bundle     # početni JS po ruti
pnpm check:budgets    # CSS i fontovi po ruti
```

Lijene grupe su mjerene jednokratnom skriptom: za svaki `import()` cilj sabrani su njegovi statički importi koji nisu već u početnom JS-u.
