# P4.REF.01 — Global copy cleanup

Status: implementirano, provjera blokirana. Radna grana je izolovana od Claudeovog P2.WORK.08; bazni commit je `5af3f01`. Zijad je 2026-12-29 odobrio nastavak prije merge-a prethodnog taska. Plan 00 nije označen završenim.

## Šta je urađeno

Primijenjen je pripremljeni nacrt `.output/p4-ref-copy/01-copy.md`:

| Područje | Izmjena |
| --- | --- |
| Home / Clients | Uklonjeni eyebrow i uputa za klik; sačuvani naslov, pristupačno ime liste i linkovi. |
| Home / Testimonials | Uklonjen redundantni opis jezika; odobreni citati, prevodi i naslov su netaknuti. |
| Home / Process | Opis navodi pregled dizajna i sedmični demo. |
| Home / Final CTA | Konkretna radnja umjesto generičkog teksta; samo Home varijanta, postojeća dugmad ostaju. |
| Process | Konkretan naslov i opis faza; izbjegnuto dvostruko obećanje sedmičnog demoa unutar iste faze. |
| Contact | Prirodniji opisi poziva, naslov „Contact details“, uklonjen redundantni uvod forme. |
| Estimate | Objašnjena oba moguća rezultata bez emaila, opcionalnost checkboxova, konkretniji naslovi i meta description (159 znakova). |
| FAQ | Uklonjeni generički uvod i eyebrow; skraćeni odgovori o autoru projekta, trajanju i demonstraciji. ID-evi i JSON-LD struktura ostaju. |
| Footer | Uklonjen suvišan eyebrow; sačuvani poziv, email i navigacija. |

Nema promjena cijena, servera, URL-ova, pravnih tekstova, testimonijala, Heroa, Servicesa ni Abouta. Ponavljanja uslova plaćanja, podrške i vlasništva namjerno ostaju; isto važi za poruke validacije i pristupačne labele. Uklanjanje duplih CTA sekcija ostaje za Task 08.

## Provjera i nastavak

- `pnpm lint`, `pnpm lint:css`, Prettier za izmijenjene fajlove i `git diff --check`: prošli.
- `pnpm check`: lint i CSS prošli; Astro typecheck prekinut greškom `listen EPERM: operation not permitted 127.0.0.1`.
- `pnpm test:unit` i `pnpm build`: blokirani istom greškom pri pokretanju Cloudflare/Vite plugina.
- `pnpm test:e2e:fast`: dev server nije mogao startati. Testovi su ažurirani za nazive i prošireni za CTA, Clients, Footer i FAQ odgovore prema JSON-LD-u.
- Browser pregled, konzola, overflow, tastatura, reduced motion, no-JS, svi browseri i Linux visual snapshot baseline nisu provjereni. Footer zahtijeva temeljnu provjeru. Zbog izmjena vidljivog teksta postojeći visual baselineovi će vjerovatno zahtijevati osvježavanje.

Sljedeći korak: primijeniti patch na posebnu granu i pokrenuti:

```sh
pnpm check
pnpm build
pnpm test:e2e tests/e2e/{clients,home-testimonials,process-teaser,final-cta,process,contact,contact-form,estimate,faq,footer,scroll-motion}.spec.ts
pnpm test:visual:update
pnpm test:visual:docker
```

Pregledati izmijenjene snapshotove i stranice na 375/768/1280/1920 px, uz čistu konzolu, bez horizontalnog skrola, tastaturu, reduced motion, `?fx=off` i rad bez JS-a. Tek nakon uspješne provjere označiti task `[x]`, otvoriti PR i sačekati Zijadovo odobrenje za merge.

Rizik: vizuelni razmak nakon uklanjanja teksta i promjene naslova; cijene, forme i logika ostaju bez promjena. Rollback je revert PR-a.
