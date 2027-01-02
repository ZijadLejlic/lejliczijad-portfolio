# P6.REF.36 — SEO expansion & localization

Datum: 2027-01-02. Grana: `chore/batch-refinement-phase-2`.
Opcija B odobrena u chatu; ADR-036 dopunjuje ADR-034.

## Implementirano
- Osam BS ruta: About, Process, Estimate i pet postojećih detaljnih usluga.
  Dijeljeni predlošci i postojeća infrastruktura projekta, bez novih dependencyja.
- Prevod sadržaja, metapodataka, breadcrumbs, navigacije i linkova, obrazaca,
  validacije, napretka, sažetka i rezultata procjene. API, cijene,
  URL fragment i email potvrda ostaju isti; email i vodič eksplicitno označeni
  kao engleski. Kontakt forma i rezervacije nisu slane.
- Self-canonical, recipročne hreflang oznake za EN/BS, x-default na EN,
  lokalizovani OG alt i naziv, sitemap lastmod izvori i lokalizovani JSON-LD
  WebPage/ProfilePage/Service/FAQPage/BreadcrumbList. Person ostaje isti @id;
  postojeći SoftwareApplication i VideoObject ostaju u case study/work grafovima
  prema dokumentovanoj arhitekturi. Nema izmišljenih video podataka.
- Ključne riječi prema namjeri i postojeći blog kalendar u
  `docs/seo/keyword-map.md`; nema Search Console podataka ni objave članaka.
- EN fallback za FAQ, Lab, blog, vodič, pravne i buduće stranice; AI usluga
  još nema detaljnu stranicu ni na EN, pa nema BS rute.

## Provjera i ograničenja
- Ciljani ESLint, Stylelint, `git diff --check` i `pnpm typecheck` prolaze (0 grešaka, 2 postojeća hinta). 192 ciljana unit testa u 12 specova prolaze
  (izolovani Node Vitest, bez Cloudflare plugina), uključujući logiku i SEO pravila. E2E spec spreman za svih osam ruta, mocked estimate i no-JS.
- Globalni `pnpm check` pada zbog ranije postojećih `.output/**` backup
  skripti (14 grešaka i 10 upozorenja). `pnpm build` blokira Cloudflare inspector: `listen EPERM 0.0.0.0:9229`;
  brzi E2E ne može pokrenuti dev server. Izgenerisani HTML/OG/sitemap,
  schema checker nad buildom, stvarni browser, responsive, tastatura,
  reduced motion i konzola još nisu potvrđeni.
- `.git` read-only i više ranijih taskova ima necommitovane izmjene u
  istim fajlovima. Nemoj commitovati tuđe izmjene: zaseban commit nije napravljen,
  nema pusha/PR-a. Task ostaje [~]. Prije merge-a Zijad treba odobriti
  prevedeni sadržaj usluga.

## Nastavak
U lokalnom okruženju koje može pokrenuti server, izvršiti:
```sh
pnpm check
pnpm build
pnpm check:schema
pnpm check:headings
pnpm check:links
pnpm test:e2e:fast tests/e2e/expanded-bosnian.spec.ts tests/e2e/bosnian.spec.ts tests/e2e/estimate.spec.ts tests/e2e/recruiter-experience.spec.ts
pnpm test:e2e tests/e2e/expanded-bosnian.spec.ts
```
Provjeriti generisani sitemap, OG slike i recipročne alternate linkove, 375/768/1280/1920 px,
reduced motion, tastaturu, no-JS i 0 horizontalnog skrola. Nakon lokalnih
provjera ažurirati status i napraviti odvojene commitove na zajedničkoj
grani prema dogovoru. Search Console/indeksaciju provjeriti uz pristup.
