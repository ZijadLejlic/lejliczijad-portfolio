# Provjera strukturiranih podataka (P3.SEO.02)

## Automatska provjera (svaki PR)
`pnpm check:schema` (`scripts/checks/schema.ts`, poslije `pnpm build`, u CI-u) za svaku stranicu osim 404 i `/_dev/*` provjerava: tačno jedan JSON-LD `@graph`, poznate tipove i property-je, obavezna polja, apsolutne `https` URL-ove, ISO datume, jedinstven `@id`, reference koje postoje i tipove koje vrsta stranice mora imati (tech.md §12.2). Novi tip ili property se dodaje u `RULES` tek kad je provjeren na schema.org.

Ne provjerava da li je stranica podobna za Google rich rezultate.

## Ručni nalaz, 2026-12-30
- **Lokalni build:** 28 stranica, 0 problema.
- **validator.schema.org (produkcija):** 15 od 28 URL-ova iz sitemapa, 0 grešaka i 0 upozorenja: `/`, `/about`, `/blog`, `/contact`, `/estimate`, `/faq`, `/guide/web-app-cost`, `/impressum`, `/lab`, `/lab/face-scan-explained`, `/privacy`, `/process`, `/services`, `/services/educational-videos`, `/services/promo-videos`.
- **Nije provjereno na validator.schema.org** (servis je vratio 503, pa 429): preostalih 13, među njima ostale usluge, `/terms`, `/work` i svi case studyji.
- **Google Rich Results Test:** nije pokrenut (stranica ima reCAPTCHA, radi se ručno).

## Otvoreno: Google rich rezultati na case studyjima
Po Google dokumentaciji (pročitano 2026-12-30), ovo je ispravan schema.org, ali nije podobno za rich rezultate:

| Šta | Gdje | Google pravilo |
|---|---|---|
| `SoftwareApplication` bez `offers` | case studyji aplikacija | [Software app](https://developers.google.com/search/docs/appearance/structured-data/software-app): `offers.price` je obavezan |
| `Review` bez `reviewRating` | case studyji s testimonijalom | [Review snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet): dokumentacija je dvosmislena |
| `Review` za `CreativeWork` | isto | `CreativeWork` nije na listi dozvoljenih `itemReviewed` tipova |

Cijena i ocjena se ne izmišljaju (AGENTS.md §0). Da li Search Console ovo prijavljuje kao grešku provjeriti u Rich Results Testu na `/work/avicena` (P3.SEO.04).
