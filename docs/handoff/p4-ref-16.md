# P4.REF.16 — Personal branding & imagery

Datum: 2026-12-30 · Status: djelimično implementirano, čeka browser provjeru.

- About: postojeći portret bez jakog maskiranja, u jednostavnom okviru s postojećim tokenima; maksimalno 400 CSS px zbog ograničenog izvornog detalja. Uz H1 su ime, titula, GitHub, LinkedIn i pristup iskustvu.
- Home: novi kompaktni `AboutTeaser.astro` između Testimonials i Process, s lazily loaded portretom, potvrđenim iskustvom u Aviceni i konkretnim primjerima poslovnih sistema iz postojećeg About copyja. Linkovi na About, iskustvo/CV i GitHub.
- `careerLink()` koristi postojeći `pageExists()`: vodi na `/about#timeline-title` dok ne postoji `/resume`; nakon implementacije rute (P2.PAGES.03–05) automatski vodi na Resume. Nema objave starih privatnih CV PDF-ova, lažnog linka ili nove zavisnosti. PDF download nije implementiran. Footer već skriva nepostojeće rute.
- Nisu mijenjani FX, fontovi, paleta ili URL-ovi. Izmjene su na postojećoj refinement grani, bez commita i PR-a zbog read-only git metadata i prethodnog dogovora.

## Nova fotografija (Zijad)

Preporuka: stvarna profesionalna fotografija, vertikalni portret 3:4 (min. 2000 px po dužoj strani), tamna neutralna pozadina, meko bočno svjetlo, kadar do grudi s malo prostora oko glave, neutralna jednobojna odjeća. Sačuvati original u `content/intake/photo/` (P0.CNT.15). S novim originalom treba potvrditi crop za Home i About, ažurirati alt prema stvarnoj slici i pregledati prikaz. Do tada koristiti postojeću fotografiju; nije generisan novi portret.

## Provjera

- 13 ciljanih unit testova prolaze (About i llms-txt, izolovani Vitest config bez Cloudflare plugina). Typecheck 0 grešaka, 0 upozorenja, 2 ranija hinta. Ciljani ESLint, Stylelint, Prettier i git diff --check prolaze.
- `pnpm check` pada na postojeće ESLint probleme u `.output/` (14 grešaka, 10 upozorenja). `pnpm build` pada na `listen EPERM 0.0.0.0:9229`; E2E dev server se ne pokreće.
- Dodani E2E testovi za portret, lazy loading, profilne linkove, tastaturu, iskustvo bez JS-a i overflow na Home pri 375/1280 px. Runtime, konzola, vizuelni pregled, baseline i accessibility u browseru još nisu potvrđeni.
- Task ostaje [~]; CV download, nova fotografija i puna provjera nisu završeni.

## Nastavak

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/about.spec.ts tests/e2e/about-teaser.spec.ts
```

Pregledati Home i About na 375/1280 px, fokus, link prema timelineu, kontrast, konzolu i vizuelne snapshotove. Nakon implementacije Resume rute ažurirati E2E očekivanja za novu destinaciju.
