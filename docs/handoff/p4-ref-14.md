# P4.REF.14 — Clients section optimization

Datum: 2026-12-30 · Status: implementirano, čeka vizuelnu i E2E provjeru.

- `src/components/sections/Clients.astro`: desktop prsten je sa `clamp(32rem, 82svh, 64rem)` prešao na `clamp(25rem, 58svh, 42rem)`; mobilni sa `clamp(32rem, 78svh, 38rem)` na `clamp(20rem, 47svh, 25rem)`. Izbor je zadržati i kompaktnu mobilnu orbitu umjesto statične mreže kako bi postojeći FX i dalje čitao stvarne položaje logotipa. Na 1280×800 visina samog prstena prema CSS-u pada sa 656 na 464 px, a na 375×812 sa 608 na približno 382 px (nije mjereno u browseru).
- Minimalni opacity logotipa je povećan s 0,4 na 0,85, smanjeno je skaliranje u dubini, a slike su ograničene dimenzijama mjesta. Hover cijelog prstena i fokus bilo kojeg logotipa pauziraju CSS kretanje bez zatamnjivanja ostalih. Nije dodano zasebno dugme za pauzu; dekorativne FX čestice i dalje imaju vlastito kretanje prema postojećem shaderu. Reduced motion i print ostaju statični i kompaktniji.
- Svih osam logotipa, linkovi, redoslijed, trajanje orbite i FX anchor ostaju isti. Nema promjena WebGL simulacije, novih zavisnosti ni promjena URL-ova. Nema potrebe za High implementacijom.
- `tests/e2e/clients.spec.ts`: dodani testovi za pauzu nad naslovom, nastavak animiranja nakon izlaza miša, izostanak zatamnjivanja kod fokusa i kompaktan prikaz na 375/1280 px.

## Provjera

- 19 ciljanih unit testova (clients i orbit) prolazi uz privremeni Vitest config koji uključuje isključivo ova dva speca i ne učitava Cloudflare plugin. Prvi pokušaj s preširokim filterom slučajno je uključio stare worktree specove; ponovljeno s tačnim include listama.
- `pnpm typecheck` prolazi: 0 grešaka, 0 upozorenja, 2 postojeća hinta. Ciljani ESLint, Stylelint, Prettier i `git diff --check` prolaze.
- `pnpm check` pada na postojećih 14 ESLint grešaka i 10 upozorenja u `.output/`. Standardni unit test i build blokirani su s `listen EPERM 0.0.0.0:9229`; E2E pada pri pokretanju dev servera. Prikaz, overflow, konzola, vizuelni snapshot i FX prelaz kroz skraćenu sekciju nisu potvrđeni u browseru.
- Izmjene su na postojećoj refinement grani; git metadata je read-only, nema commita ni PR-a. Task ostaje [~].

## Nastavak

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/clients.spec.ts tests/e2e/fx-flight.spec.ts
```

Pregledati prsten na 375 i 1280 px, preklapanje logotipa s naslovom kroz cijeli krug, hover/focus i obostrani prelaz na prvi projekat s aktivnim FX-om. Provjeriti reduced motion, no-JS i ažurirati vizuelni baseline tek nakon pregleda.
