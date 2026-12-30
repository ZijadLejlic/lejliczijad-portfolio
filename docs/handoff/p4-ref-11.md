# P4.REF.11 — Case study hierarchy

Datum: 2026-12-30 · Status: implementirano, puna provjera blokirana.

## Izmjene i odluke

- Zajednički layout za svih osam projekata: H1 i zadnja stavka breadcrumbsa koriste postojeći kratki naziv klijenta. Namjena (`cardDescription`) je iznad H1, potvrđeni `outcome` je istaknuti lead iznad covera, a `summary` daje kontekst. Isti kraći naziv je u JSON-LD breadcrumbsu; SEO title, puni naziv projekta u grafu, slug i URL ostaju.
- Kompaktniji metapodaci s manjom tipografijom i sekundarnim stack redom. Rezultat se ne ponavlja u Summary kartici; samostalna komponenta može i dalje prikazati rezultat.
- H2 sekcije imaju jasnu vizuelnu granicu, a Feature screenshotovi zauzimaju dvije trećine prostora na širokom ekranu; na telefonu tekst ostaje iznad slike.
- Engineering odluke izdvojene kao H3 u svih pet punih case studyja. Dodana provjerljiva implementacijska činjenica o odvojenim unit testovima poslovnih pravila u Karamujić Petrolu (iz `content/intake/karamujic-petrol-notes.md`) i statičkom generisanju s on-demand revalidacijom u KP Bau (iz `content/intake/kp-bau-notes.md`). Ostalo su postojeće činjenice; bez novih brojki ili tvrdnji o poslovnom rezultatu. Rezervacija ostaje u previewu prema postojećem tekstu.
- Next project je jedan nativni link s opisnim thumbnailom, namjenom, nazivom i rezultatom, bez stack tagova. Kružni redoslijed rute, All projects i footer CTA su sačuvani. Nema novog JS-a, zavisnosti niti FX izmjena.

## Provjera

- Typecheck: 0 grešaka, 0 upozorenja, 2 postojeća hinta (674 fajla).
- Ciljani ESLint, Stylelint, Prettier i git diff check prolaze. 41 unit test u dva case study speca prolazi u privremenoj izolovanoj Astro/Vitest konfiguraciji (MDX, bez Cloudflare adaptera; konfiguracija uklonjena).
- Dodani E2E scenariji za rezultat prije covera, skraćene breadcrumbs, next link, funkcionalnost i tastaturu bez JavaScripta. Ažurirana postojeća očekivanja i fixture.
- Puni `pnpm check` blokiraju postojeće lint greške u `.output/` (14 grešaka, 10 upozorenja); build blokira `listen EPERM 0.0.0.0:9229`. Zbog toga E2E, vizuelni pregled, overflow, konzola, FX kontrast i Linux snapshot baseline nisu potvrđeni.
- Postojeće izmjene prethodnih taskova sačuvane. Rad na trenutnoj refinement grani, bez commita, pusha i PR-a (git metadata read-only).

## Nastavak

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/case-study.spec.ts
```

Pregledati 375/1280 px, tastaturu, konzolu i FX-on/reduced-motion prikaz; provjeriti dizajn na punom i kratkom projektu. Dodati/odobriti Linux vizuelni baseline u postojećem Docker toku nakon vizuelne provjere. Zijad treba odobriti izmijenjeni case study sadržaj prije merge-a. Označiti task `[x]` tek nakon ispunjenih kriterija.
