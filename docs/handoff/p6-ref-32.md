# P6.REF.32 — Particle face storytelling

Datum: 2027-01-02. Grana: `chore/batch-refinement-phase-2`. Postojeće necommitovane izmjene drugih taskova nisu dio Taska 32.

## Implementirano

- `src/components/sections/Hero.astro`: mali tekstualni link „How I built this“ u gornjem desnom uglu portreta, odvojen od `aria-hidden` sidra i glavnih CTA dugmadi. Nativni tooltip objašnjava odredište. Na `/bs` link je preveden i označen `(EN)` prema ADR-034. Bez dodatnog JS-a, novih dependencyja ili prefetchinga Lab stranice.
- `src/pages/about.astro`: link iz sekcije tehnologija na postojeći eksperiment, s konkretnim tehnologijama koje se koriste.
- `src/content/lab/face-scan-explained.mdx`: interni link nazad na About stack; zadržane veze prema Home i Contact. Uklonjena zastarjela formulacija o vortex intru.
- `tests/e2e/particle-face-story.spec.ts`: desktop hover i tastatura, BS mobilni touch i overflow, linkovi između stranica bez JavaScripta.
- WebGL, animacija lica, hero copy i CTA-ovi nisu mijenjani.

## Provjere i blokade

- Ciljani ESLint, Stylelint i Prettier prolaze; `pnpm typecheck` prolazi s dva ranije postojeća hinta.
- `pnpm check` pada na 14 grešaka i 10 upozorenja u ranije postojećim `.output/**` skriptama.
- `pnpm build` blokiran na Cloudflare pluginu (`listen EPERM 0.0.0.0:9229`), a E2E dev server ne može startati. Stvarni mobilni i desktop izgled, hover, touch, fokus, kontrast, reduced motion i konzola nisu potvrđeni u browseru.
- `.git` je read-only u ovom okruženju; zaseban commit nije napravljen. Nema pusha ni PR-a. Task ostaje `[~]`.

## Nastavak

U okruženju s pristupom serveru/browseru i upisom u `.git` pokrenuti:

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/particle-face-story.spec.ts tests/e2e/hero.spec.ts
```

Vizuelno provjeriti 375 i 1280 px, uključujući živu glavu, fallback, reduced motion, tastaturu, touch i konzolu. Posebno provjeriti da link ne preklapa lice ili CTA na kratkim telefonima i da ne narušava prethodni mobilni refinement. Nakon provjera ažurirati `prd.md` i napraviti zaseban commit za Task 32.
