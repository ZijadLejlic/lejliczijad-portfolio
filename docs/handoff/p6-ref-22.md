# P6.REF.22 — WebGL performance optimization

> **Završeno 2027-01-01.** Profil prije i poslije, test memorije i svi `fx-*` specovi prolaze na hardverskom Chromiumu. Nije mjereno na stvarnom telefonu ni kroz GPU timer. Vizuelni baseline na Linuxu se osvježava uz zajednički PR faze. Ostatak je zapis s početka provjere; tamo navedene blokade više ne važe.

1. januar 2027. · Implementirano lokalno, provjera na GPU-u i commit blokirani.

[Početni profil, lokalna poređenja i postupak za Task 27](../perf/p6-ref-22-webgl.md)

- `src/fx/boot.ts:88` i `core/browser-env.ts` dijele istu sondu. `core/renderer.ts:263`
  postavlja bafer i DPR odjednom. `core/loop.ts` izbjegava kopiju liste po frameu.
- `src/fx/index.ts:341` šalje adaptivni tier licu. `face/hero.ts`, `loader.ts` i
  `points.ts` mijenjaju broj tačaka bez nove geometrije ili mrežnog zahtjeva.
- `src/fx/vortex/orbit.ts:322` mjeri aktivne oblike i oslobađa logo pri navigaciji.
  `shields.ts:254` preskače nepromijenjene bafere.
- `astro.config.ts` uključuje `scripts/perf/fx-shaders.ts` samo za build.
  Ostaju postojeći izgled, broj tačaka mobilnog medium i format face.bin.

## Provjera

- Prolaze ciljani ESLint, Prettier, `pnpm lint:css`, `git diff --check` i
  `pnpm typecheck` (0 grešaka, 0 upozorenja, 2 postojeća hinta).
- 695/695 testova u 40 fajlova uz izolovani Vitest s aliasom `@` prema `src`
  i uključenim CSS-om kao u repou, bez Cloudflare plugina. Obuhvat je
  `tests/unit/fx/`, `components/face-scan.test.ts`, `fx-off.test.ts`,
  `lib/fx-shield.test.ts` i `initial-js.test.ts` iz istog unit direktorija.
- `pnpm check` staje na 14 lint grešaka i 10 upozorenja u postojećim lokalnim
  backupima i prototipovima unutar `.output/`. Ti fajlovi nisu mijenjani.
- `pnpm build` i ciljani produkcijski E2E staju na `listen EPERM 0.0.0.0:9229`.
  Brzi E2E ne može pokrenuti dev server. Lokalni Chromium ne može pokrenuti
  proces, a ugrađeni browser ne dozvoljava lokalni file URL.
- Neprovjereni su vizuelni rezultat i konzola novog builda, tastatura, overflow,
  navigacije i memorija, hardverski context loss/restore, FPS poslije, pravi telefon,
  ostali browseri i CI. Produkcijski debug panel bio je dostupan samo za početni profil.

## Nastavak

Git metadata je read-only (`.git/index.lock`), pa su Task 21 i 22 u istom radnom
direktoriju na `chore/batch-after-phase-5`. Na zajedničkoj grani faze 2 sačuvati
izmjene 21 i razdvojiti commitove po tasku, uključujući odvojene dijelove `prd.md`
i `tech.md`. Bez pusha, PR-a i mergea do Zijadove odluke.

Prvo ponoviti `pnpm check`, `pnpm build`, `pnpm check:bundle` i profil iz izvještaja,
zatim ciljane specove za boot, kvalitet, petlju, renderer, lice, oblike i slike.
Provjeriti EN/BS na 375, 768, 1280 i 1920 px, bez JS-a, reduced motion i FX off.
Zatvoriti task tek nakon potvrde mjerenja i vizuelne provjere.
