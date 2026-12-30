# P1.ABOUT.01 — Task 04: About storytelling

Status: implementiran nacrt na postojećoj grani `content/p4-ref-01-global-copy`, čeka Zijadovo odobrenje i objedinjenu provjeru. Označen `[~]` u PRD-u.

- `src/layouts/about.ts`: kraći H1 („A developer with firsthand business experience“), priča iz iskustva u Aviceni i konkretni primjeri rada za Karamujić Petrol, Limont i KP Bau. Opisi su izvedeni iz odobrenih case studyja i `content/intake/about-notes.md`, bez novih brojki ili tvrdnji o stranim klijentima.
- `src/pages/about.astro`: direktan link na objavljeni Avicena case study; postojeći dizajn i sekcije zadržani.
- Stack je grupisan prema namjeni (web aplikacije, websites, backend/data, deployment/email); Java je vraćena iz potvrđenog iskustva u AtisNetu. Timeline zadržava potvrđene datume, obrazovanje i certifikat. Remote komunikacija i plaćanje usklađeni s postojećim FAQ-om i Process stranicom.
- Ažurirani meta description, unit i E2E očekivanja. Nisu mijenjani layout, FX, CTA, URL-ovi, zavisnosti ili pravila plaćanja.

## Provjera

- Ciljani ESLint, Stylelint i Prettier prolaze. `pnpm typecheck`: 0 grešaka, 0 upozorenja, 2 postojeća hinta.
- `pnpm check` pada na postojeće ESLint greške i upozorenja u `.output/` (14 grešaka, 10 upozorenja).
- Ciljani unit test nije pokrenut: Cloudflare Vite plugin ne može otvoriti port 9229 (`listen EPERM`).
- E2E, build, konzola, vizuelni snapshoti i responsive pregled nisu provjereni zbog ranije prijavljenih ograničenja dev servera; provjeriti objedinjeno s Taskovima 01–03. Nema commit/push/PR-a u ovoj sesiji.

## Nastavak

Zijad treba odobriti novi About copy, uključujući H1. Zatim pokrenuti:

```sh
pnpm check
pnpm build
pnpm test:unit tests/unit/layouts/about.test.ts
pnpm test:e2e:fast tests/e2e/about.spec.ts
```

Pregledati /about na 375 i 1280 px, konzolu, overflow, link i relevantne vizuelne snapshotove. Tek poslije odobrenja, provjere i zelenog CI-ja označiti task `[x]`.
