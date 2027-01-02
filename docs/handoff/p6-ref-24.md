# P6.REF.24 — Mobile hero refinement

> **Završeno 2027-01-01.** `hero.spec.ts` prolazi u sva 4 projekta, a snimci sa živim licem su pregledani na 6 dimenzija u EN i BS. Nije provjereno na stvarnom iPhoneu (notch, adresna traka). Vizuelni baseline na Linuxu se osvježava uz zajednički PR faze. Ostatak je zapis s početka provjere; tamo navedene blokade više ne važe.

1. januar 2027. · Implementirano lokalno na `chore/batch-after-phase-5`. Status `[~]`: browser i commit blokirani.

## Promjene

- `src/components/sections/Hero.astro`: na telefonima do 700 px visine uklonjen prazan grid red, kompaktni razmaci, fluidni H1, čitljiv lead iz body tokena i kompaktniji CTA padding (ostaje min. visina 48 px); na visinama do 600 px smanjen minimalni prostor za dekorativni portret. Na uskom landscape ekranu portret i tekst su u dvije odvojene kolone, sa prirodnim vertikalnim skrolom gdje ne stanu. Nema skrivanja teksta, dugmadi ni badgea.
- Zadržani su `svh` zbog stabilnosti pri povlačenju browser trake, safe-area padding gdje browser izloži inset, postojeći viewport meta, EN/BS copy, portret i statični fallback. Desktop stilovi od 64em nisu izmijenjeni. Nema izmjena FX pipelinea ili dependencyja.
- `tests/e2e/hero.spec.ts`: dodana matrica za oba jezika (320×568, 360×640/800, 375×667, 390×664/844, 393×852, 430×932, 768×1024, 1024×768), rotacija i promjena visine bez navigacije; provjeravaju se portret, vidljivost H1/leada/CTA, dodirne površine, preklapanje, horizontalni overflow i fallback bez JS-a. Očekivanja nisu još potvrđena u browseru.

## Provjere

- Ciljani ESLint, Stylelint, Prettier i `pnpm typecheck` prolaze (dva ranija hinta).
- Hero unit: 6/6 prolazi u izolovanom Vitestu preko Astro `getViteConfig(..., { configFile: false })`, da se ne učitava Cloudflare adapter. Standardna konfiguracija blokirana je na `listen EPERM 0.0.0.0:9229`.
- `pnpm check` blokiran je na postojećih 14 ESLint grešaka i 10 upozorenja iz `.output/`, koje Task 24 nije mijenjao. `pnpm build` blokiran je na Cloudflare `listen EPERM 0.0.0.0:9229`. Brzi E2E ne može pokrenuti dev server; sam Chromium se gasi s `bootstrap_check_in ... Permission denied (1100)`. Playwright `--list` pronalazi 56 testova u četiri projekta.
- Nije mjeren stvarni raspored, kontrast živog portreta, safe-area/notch i Safari address bar na uređaju, niti je snimljen novi vizuelni baseline. Skrol na izrazito niskom landscape ekranu ili uz uvećan font je namjeran umjesto skrivanja sadržaja. Na visokim telefonima ostaje prethodni raspored.
- `.git/index.lock` se ne može kreirati (read-only dozvole). Ranije lokalne izmjene nisu prepisane ni stageane; nema novog commita, pusha, PR-a ili mergea.

## Nastavak

Na hostu gdje browser i lokalni server rade:

```sh
pnpm check
pnpm test:unit tests/unit/components/hero.test.ts
pnpm test:e2e:fast tests/e2e/hero.spec.ts
pnpm build
```

Pogledati hero na ciljanim dimenzijama (uključujući landscape) u oba jezika, uz normalan i smanjen motion, WebGL i `?fx=off`, tastaturu, bez JS-a, zoom i stvarni iOS Safari (notch i povlačenje adresne trake). Provjeriti kontrast i 0 horizontalnog skrola; pregledati postojeće Home snapshotove uz zajedničke promjene i osvježiti ih samo gdje se očekivano razlikuju (`pnpm test:visual:update`, Linux/Docker). Ako su provjere zelene, označiti `[x]` i napraviti zaseban commit za Task 24 (uz njegov red u `prd.md` i odlomak u `tech.md`), bez pusha do dogovora o zajedničkom PR-u.
