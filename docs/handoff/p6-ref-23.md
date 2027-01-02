# P6.REF.23 — Selected Work particle animation

> **Završeno 2027-01-01.** `fx-pictures.spec.ts` prolazi s pravim GPU-om (desktop i Pixel 7), a dio bez FX-a i u WebKitu. Hover test pada samo kad je stvarni kursor iznad `--headed` prozora. Vizuelni baseline na Linuxu se osvježava uz zajednički PR faze. Ostatak je zapis s početka provjere; tamo navedene blokade više ne važe.

1. januar 2027. · Implementirano lokalno na `chore/batch-after-phase-5`. Otvorena je provjera u browseru.

## Promjene

- `src/fx/pictures/pictures.ts:220` prepušta sliku WebGL-u kada je kartica u viewportu i teksture su spremne. Udio orbite više ne odlučuje kada će se vidjeti screenshot. Isti prsten se zadržava i ako je kartica već izašla iz kadra dok orbita napušta sekciju.
- `src/fx/shaders/project-picture.frag.glsl` mijenja dvije cijele slike. `home-orbit.glsl` formira rubove i štiti sredinu od čestica tunela. `morph.ts` omogućava trajanja za projekte od 360 ms za ulaz i 300 ms za promjenu, bez izmjene znakova usluga.
- `src/components/sections/SelectedWork.astro:84` zadržava animaciju teksta od 320 ms. `work-preview.ts:29` na interakciju s View work pokreće učitavanje naslovnih slika. Spremna slika ostaje vidljiva dok se druga učitava. Prije dolaska prve slike i dalje je moguć placeholder.
- Testovi pokrivaju kretanje u oba smjera, brzi povratak, fokus i hover, spor i neuspješan prijenos, prekid dekodiranja pri navigaciji i oslobađanje tekstura. Dodani E2E scenariji za EN/BS i mobilni skok čekaju pokretanje.

## Rezultati

- Tri testa u `tests/unit/fx/pictures.test.ts` reprodukovala su problem prije izmjene. Sada prolaze 682 testa u 41 fajlu. Korišten je izolovani Vitest s Astro `getViteConfig`, `configFile: false`, aliasom `@` za `src` i CSS-om iz unit konfiguracije, bez Cloudflare plugina.
- Ciljani ESLint, Prettier, `pnpm lint:css`, `git diff --check` i `pnpm typecheck` prolaze. Typecheck ima dva ranija hinta.
- Apple Software Renderer je kompajlirao i povezao programe za Home, ostale stranice i plohu preko desktop GLSL 150 uz odgovarajući prefiks. Za plohu 128 × 64 s dvije jednobojne teksture svih 121 kadar ima neprozirnu unutrašnjost i isti rezultat u oba smjera. Ovaj izolovani test ne pokriva WebGL2 u browseru ni cijelu scenu.
- `pnpm check` staje na 14 lint grešaka i 10 upozorenja u ranijim lokalnim fajlovima u `.output/`. Standardni Vitest, build i produkcijski E2E staju na Cloudflare `listen EPERM 0.0.0.0:9229`. Brzi E2E ne može pokrenuti dev server. Chromium i WebKit se gase pri pokretanju. Playwright je preko `--list` pronašao 148 testova u četiri ciljana speca na četiri projekta.
- Git ne može kreirati `.git/index.lock` zbog read-only dozvola. Izmjene 21 i 22 ostaju u radnom direktoriju. Pri zasebnom commitu za 23 izdvojiti samo njegov red u `prd.md` i dio o slikama i trajanju znakova u `tech.md`. Bez pusha, PR-a ili mergea.

## Nastavak

Prvo ponoviti provjere gdje su dozvoljeni lokalni server i browseri.

```sh
pnpm check
pnpm build
pnpm test:unit tests/unit/fx/ tests/unit/components/{work-preview,selected-work,hero}.test.ts tests/unit/lib/{motion,lifecycle}.test.ts
pnpm exec playwright test tests/e2e/{fx-pictures,selected-work,fx-memory,hero}.spec.ts
```

Provjeriti EN i BS na 375, 768, 1280 i 1920 px, high/medium/low/static, sporiju mrežu, reduced motion, `?fx=off` i bez JS-a. Provjeriti tastaturu, View work, brzi i obrnuti skrol, povratak iz case studyja, konzolu, overflow, kontekst, FPS i memoriju. Snimiti video ili GIF za zajednički PR. CI čeka završetak faze.
