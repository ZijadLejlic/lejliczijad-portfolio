# P4.REF.05 — Navigation optimization

Datum: 2026-12-29 · Status: implementirano, temeljna provjera blokirana.

## Izmjene

- `src/data/nav.ts`: Work, Services, About, Process, Estimate je zajednička lista za desktop, mobilni meni i fallback bez JS-a. Blog privremeno nije u glavnoj navigaciji; vratiti ga u `PRIMARY_NAV` kad bude objavljen prvi članak (ručno, ne automatski).
- `src/components/layout/Footer.astro`: koristi potpunu `FOOTER_NAV` listu, pa footer zadržava identične linkove i redoslijed, bez duplog Estimate linka. Ruta `/blog` i svi ostali URL-ovi ostaju isti.
- Sticky logika, breakpointi, CTA, fokus trap i animacije nisu mijenjani.
- Testovi prilagođeni novoj navigaciji, uključujući stvarni klik/dodir na Estimate, active state i podvlaku, tab redoslijed, vraćanje skrolovanog headera fokusom i fallback bez JS-a. PRD i tech dokumentacija usklađeni.

## Provjera

- Ciljani ESLint, Stylelint i Prettier prolaze; `pnpm typecheck`: 0 grešaka, 0 upozorenja, 2 postojeća hinta.
- Direktne Node assertion provjere liste i redoslijeda linkova, normalizacije i active statea za Estimate, stanja sticky headera (hide/show/focus) prolaze. To nije browser test.
- `pnpm check`: 14 postojećih grešaka i 10 upozorenja u `.output/`, staje na ESLintu.
- `pnpm build`, ciljani unit testovi i temeljni E2E: Cloudflare Vite plugin ne može otvoriti port 9229 (`listen EPERM`); testovi se ne pokreću. Brzi E2E takođe ne može pokrenuti dev server.
- Vizuelni pregled na 375/768/1280/1920 px, konzola, tastatura, reduced motion, bez JS-a, FX i screenshot baseline nisu provjereni u browseru. Potrebno osvježiti Linux vizuelne baseline u Dockeru za namjernu zamjenu Blog → Estimate.

## Nastavak

Na istoj postojećoj grani (Zijadova odluka za refinemente); nema commit/push/PR-a. Nakon deblokade lokalnog servera i globalnog linta:

```sh
pnpm check
pnpm build
pnpm test:unit tests/unit/components/{built-links,header,header-scroll,mobile-menu,footer}.test.ts
pnpm test:e2e:fast tests/e2e/{header,mobile-menu,footer}.spec.ts
pnpm exec playwright test tests/e2e/{header,mobile-menu,footer,no-js-reduced-motion}.spec.ts
pnpm test:visual:update
```

Pregledati vizuelne baseline prije prihvatanja, provjeriti sve četiri širine i konzolu. Označiti P4.REF.05 kao [x] tek nakon pune provjere i zelenog CI-ja.
