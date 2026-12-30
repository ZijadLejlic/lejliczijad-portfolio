# P4.REF.06 — Work multi-category filters

Datum: 2026-12-29 · Status: implementirano, puna provjera blokirana.

## Izmjene

- `projectWorkTypes()` izvodi kategorije iz postojećeg primarnog tipa, web app/website usluga i stvarnih klijentskih video radova iz `videos`. Nema nove sheme ni dupliranja frontmattera. Primarni tip kartice, case study layout i SEO ostaju isti.
- `WorkIndexLayout.astro` renderuje svaku karticu jednom. `data-project-types` sadrži sve kategorije; kontroler koristi članstvo u kategoriji za prikaz i broj rezultata.
- URL `?type=app|website|video`, postojeći `replaceState`, redoslijed i FLIP animacija nisu mijenjani. Videos najavljuje broj projekata s videima, ne broj pojedinačnih videa.
- Trenutni sadržaj: All 8, Web apps 5 (Avicena, Karamujić Petrol, KP Bau, Limont, Rezervacija), Websites 8, Videos 6 (Avicena, Avicena Aligner, APS Aluminium, KP Bau, Limont, Rezervacija). Preklapanje je namjerno; All broji svaki projekat jednom.
- Preporuka za poslije merge-a: zadržati Videos jer sada vodi na šest konkretnih klijentskih projekata. Websites trenutno daje isti skup kao All; ne uklanjati ga bez Zijadove odluke. Video filter prikazuje case study kartice, ne zasebne video kartice.

## Provjera

- Ciljani ESLint, Stylelint, Prettier i typecheck prolaze (2 postojeća hinta u typechecku). Izolovani Vitest bez Astro/Cloudflare plugina: 11 testova prolazi. Direktna provjera stvarnog frontmattera daje gore navedene brojeve.
- Standardni `pnpm check` pada na postojećem lintu u `.output/` (14 grešaka, 10 upozorenja). Standardni unit i build padaju na `listen EPERM 0.0.0.0:9229`. Brzi Chromium E2E ne može pokrenuti dev server.
- E2E testovi su ažurirani za preklapanje kategorija, tačne brojeve, jedinstvene kartice, URL, history, keyboard, no-JS i FLIP. Nisu izvršeni; vizuelni pregled, konzola i baseline nisu provjereni.

## Nastavak

Na postojećoj grani za refinemente, prema Zijadovoj odluci. Nema commit/push/PR-a (git metadata dostupna samo za čitanje). Nakon deblokade:

```sh
pnpm check
pnpm build
pnpm test:unit tests/unit/components/work-filter.test.ts
pnpm test:e2e:fast tests/e2e/work.spec.ts
```

Pregledati /work na 375 i 1280 px, konzolu i overflow, pa osvježiti i pregledati Linux Work vizuelne baseline zbog pojave Videos taba. Označiti P4.REF.06 kao [x] nakon provjere i zelenog CI-ja.
