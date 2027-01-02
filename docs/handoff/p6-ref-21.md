# P6.REF.21 — Work multi-category filters

> **Završeno 2027-01-01.** `pnpm check`, build i `work.spec.ts` prolaze u sva 4 projekta. Vizuelni baseline na Linuxu se osvježava uz zajednički PR faze. Ostatak je zapis s početka provjere; tamo navedene blokade više ne važe.

Datum: 2027-01-01 · Status: implementirano lokalno, puna provjera i commit blokirani.

## Izmjene

- `src/components/sections/work-filter.ts`: `projectWorkTypes()` izvodi web
  kategorije iz primarnog tipa i postojećih usluga, bez dupliranja kartica.
- `src/layouts/WorkIndexLayout.astro`, `WorkVideos.astro` i
  `work-filter-controller.ts`: isti skup kategorija za tabove, vidljivost i brojače.
  Primarni tip, SEO, postojeći URL, replaceState i FLIP nisu mijenjani.
- Frontmatter potvrđuje 8 projekata, 5 web aplikacija, 8 web stranica;
  7 projektnih + 3 zasebna videa. EN i BS koriste isti layout.
- ADR-035 bilježi zamjenu starog pravila. E2E očekivanja pokrivaju oba jezika,
  preklapanje, jedinstvene kartice, brojeve, Back/Forward i postojeće fallbackove.

## Provjera

- Ciljani ESLint i Stylelint, Prettier i `pnpm typecheck` prolaze
  (0 grešaka, 0 upozorenja, 2 postojeća hinta).
- Izolovani Vitest bez Cloudflare plugina: 10/10 ciljanih testova.
- `pnpm check` blokira postojeći lint lokalnih backup/prototip fajlova pod
  `.output/` (14 grešaka, 10 upozorenja); nisu mijenjani.
- Standardni Vitest i build: `listen EPERM 0.0.0.0:9229`.
  E2E: dev server se ne pokreće. Vizuelni pregled, konzola i CI nisu provjereni.
- Git metadata je read-only; pokušaj kreiranja grane vraća
  `index.lock: Operation not permitted`. Nema commita, pusha ni PR-a.
  Trenutni HEAD i `origin/main` imaju identične sadržaje (git diff je prazan).

## Nastavak

Zijadova odluka od 2027-01-01: **svi taskovi ove faze na jednoj zajedničkoj
grani; zasebni commitovi po tasku, jedan PR i merge kasnije.** Preporučena grana:
`chore/batch-refinement-phase-2` od `origin/main`. Sačuvati lokalne izmjene,
ne resetovati ih. Nakon deblokade:

```sh
git switch -c chore/batch-refinement-phase-2 origin/main
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/work.spec.ts
```

Provjeriti prikaz na 375 i 1280 px, konzolu i overflow; zatvoriti P6.REF.21
tek nakon potrebnih provjera. Commit za Task 21 treba uključiti samo njegove
izmjene, bez prethodno postojećeg lokalnog plana i bez drugih taskova.
