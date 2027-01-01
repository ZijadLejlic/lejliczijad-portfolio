# P6.REF.25 — Client orbit optimization

> **Završeno 2027-01-01.** `clients.spec.ts` i `fx-flight.spec.ts` prolaze u sva 4 projekta. Ispravljeno je preklapanje logotipa na 320–375 px (`clientLogoShape()`), uz test punog kruga. Kontrola pauze je jedno dodatno zaustavljanje tastature između logotipa i projekata. Vizuelni baseline na Linuxu se osvježava uz zajednički PR faze. Ostatak je zapis s početka provjere; tamo navedene blokade više ne važe.

1. januar 2027. · Varijanta A odobrena u chatu; implementirano lokalno na `chore/batch-after-phase-5`. Status `[~]` do browser provjere i commita.

## Promjene

- `src/components/sections/Clients.astro`: desktop ostaje orbita, mobilni dobija istu, kompaktniju izvedbu. Visina prstena je sada `clamp(22rem, 52svh, 38rem)` na desktopu i `clamp(19rem, 42svh, 23rem)` na mobilnom. Smanjen je vanjski razmak sekcije da i s novom kontrolom pauze ostane kraći put do projekata. Na mobilnom je naslov manji (postojeći H3 token, semantički ostaje H2).
- Svih osam logotipa ostaju vidljivi cijelo vrijeme, uz manje promjene veličine, bez animacije opacity i bez povećavanja iznad izvorne rezolucije u pipelineu slika. Podloga u boji stranice neposredno ispod slike sprječava da čestice prolaze kroz prozirne dijelove logotipa. Nema promjene WebGL shadera, broja čestica ni dodatnih GPU shieldova.
- Nativni checkbox s EN/BS labelom pauzira rotaciju preko CSS-a, uključujući bez JS-a. Hover i fokus i dalje zaustavljaju logotipe. `client-orbit-controller.ts` dodaje pauzu izvan viewporta i u skrivenom tabu, ne resetuje CSS fazu, a pri navigaciji oslobađa observer i listener kroz `onPage()`. Particle repovi i dalje prate postojeće DOM ankere, dok ostalo kretanje WebGL pozadine nije zamrznuto kontrolom za logotipe. Uz reduced motion i u printu ostaju statični redovi bez kontrole.
- Procjena iz CSS-a, ne browser mjerenje: na 375×812 sekcija (prsten + vertikalni razmaci + kontrola od 44 px) je približno 409 px umjesto 438 px; na 1280×800 približno 508 px umjesto 573 px. Stvarna visina može zavisiti od fontova, zumiranja i prikaza viewporta.

## Provjere

- Izolovani Vitest s Vite aliasom `@` i bez Cloudflare plugina: 39/39 testova u četiri fajla (clients, client-orbit-controller, orbit, lifecycle). Novi unit testovi pokrivaju rušenje offscreen/hidden pauze, kombinaciju razloga, fallback bez IntersectionObservera i cleanup.
- Ciljani ESLint, Stylelint, Prettier i `git diff --check` prolaze. `pnpm typecheck` prolazi bez grešaka (dva ranija hinta).
- `pnpm check` pada na 14 postojećih ESLint grešaka i 10 upozorenja iz `.output/`. `pnpm test:e2e:fast tests/e2e/clients.spec.ts` nije mogao pokrenuti lokalni dev server. `pnpm build` pada na Cloudflare `listen EPERM 0.0.0.0:9229`. Playwright `--list` pronalazi 56 instanci testova u četiri projekta; novi scenariji uključuju ručnu i offscreen pauzu, EN/BS, no-JS i još širina.
- Nisu potvrđeni stvarni raspored, kontrast, 0 overflowa, pristupačnost i ponašanje čestica u browserima; nema novog vizuelnog baselinea niti animiranog snimka. Nema novih dependencyja, promjene URL-a ili servera.
- `.git` je read-only, što blokira zaseban commit. Raniji taskovi 21–24 ostaju u radnom direktoriju; ništa nije stageano, pushano, mergano ili objavljeno.

## Nastavak

Na hostu na kojem dev server i browseri rade:

```sh
pnpm check
pnpm test:unit tests/unit/components/{clients,client-orbit-controller}.test.ts tests/unit/fx/orbit.test.ts tests/unit/lib/lifecycle.test.ts
pnpm test:e2e:fast tests/e2e/clients.spec.ts
pnpm build
```

Pregledati EN/BS prsten na 320, 375 i 1280 px (po potrebi i međuvrijednosti), `?fx=off`, WebGL i reduced motion; provjeriti da logotipi ne prekrivaju naslov ni jedni druge tokom punog kruga, kontrolu tastaturom i dodirom, kontrast, konzolu i horizontalni overflow. Provjeriti povratak iz case studyja, stvarni put do Selected Work i postojeće Home snapshotove. Snimiti GIF/video za zajednički PR, osvježiti baseline nakon potvrde. Nakon zelenih provjera, označiti task `[x]` i napraviti zaseban commit sa ovim fajlovima, izdvajanjem samo njegovog reda u `prd.md` i odlomka u `tech.md`. Bez pusha do dogovora o zajedničkom PR-u.
