# P6.REF.29 — Services visual refinement

Datum: 2027-01-02. Grana: `chore/batch-refinement-phase-2`.

## Implementirano

- `src/components/sections/ServiceOffer.astro`: postojeće dvije glavne kartice, s naslovom, opisom i početnom cijenom prije slike; prikaz cijele slike bez cropa, jasniji hover i focus-within, linkovi ispod slike, kompaktniji razmaci.
- Home prikazuje objavljenu laboratorijsku tablu Avicena s demo podacima (nije ponovljena cover slika iz Selected Work) i Promax Home. Pregled usluga prikazuje Limont i Avicena Aligner. Primjeri imaju odgovarajuće EN/BS labele i linkove; nisu dodane nove tvrdnje ili slike.
- `src/components/sections/Services.astro`: kompaktnije rezervisano mjesto particle simbola na manjim ekranima. FX implementacija i redoslijed usluga nisu mijenjani.
- Četiri dodatne usluge, postojeći URL-ovi, cijene iz ADR-033, linkovi kalkulatora i izvorni copy ostaju.
- Dopunjeni unit i E2E kriteriji za različite primjere, EN/BS, cijene, fokus, poredak sadržaja, prikaz bez cropa, prikaz bez JS-a i overflow.

## Provjere i blokade

- Ciljani ESLint, Stylelint i Prettier prolaze; `pnpm typecheck` prolazi bez grešaka.
- `pnpm check` staje na lokalnim, prethodno postojećim skriptama u `.output/**` (14 grešaka i 10 upozorenja); nisu mijenjane.
- `pnpm test:unit` i `pnpm build` blokirani: Cloudflare plugin ne može otvoriti port 9229 (`listen EPERM`). Dev server se ne pokreće, pa ciljani E2E staje prije prvog testa.
- Vizuelni pregled, stvarni FX simbol, tastatura u browseru, testovi i Linux vizuelni baselineovi nisu potvrđeni. Docker daemon nije dostupan.
- Git commit nije moguć u trenutnom okruženju (`.git/index.lock`: Operation not permitted). Nema pusha/PR-a. Task ostaje `[~]`.

## Sljedeći korak

Na istoj grani, u okruženju koje može pokrenuti lokalni server i pisati u .git:

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/services.spec.ts tests/e2e/services-index.spec.ts
pnpm test:visual:update --grep 'home(-bs)? at'
```

Provjeriti Home i /services u EN i BS na 375 i 1280 px (uz 320 px reflow), stvarni FX simbol, hover/fokus, reduced motion i `?fx=off`; pregledati izmjene baselineova. Nakon provjera označiti task završenim i commitovati samo fajlove Taska 29, bez postojećih nepovezanih lokalnih fajlova.
