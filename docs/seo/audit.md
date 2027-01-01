# Tehnički SEO audit (P3.SEO.01)

**Datum:** 2026-12-24 · **Meta:** produkcija, `https://lejliczijad.com` · **Ponavljanje:** `pnpm check:seo` (ili `pnpm check:seo <url>` za preview i lokalni `pnpm preview`)

## Rezultat
14 URL-ova, **0 grešaka, 1 upozorenje**.

| Provjera | Rezultat |
|---|---|
| Statusni kodovi | Svih 14 stranica 200; nepostojeća putanja 404 s `noindex` |
| Interni linkovi | Nijedan ne vodi na 404 ni na redirect |
| Sitemap | Ima istih 14 URL-ova koliko i crawl; nema `noindex` stranica |
| Canonical i `og:url` | Na svakoj stranici vlastiti apsolutni URL |
| Duplikati | Nema duplih title, description ni sadržaja `<main>` |
| Title (≤ 60) | 29–59 znakova |
| Description (140–160) | 140–159 znakova |
| Dubina | Najviše 2 klika od Home |
| Orphan stranice | Nema |
| `h1`, `lang`, OG slika | Po jedan `h1`, `lang="en"`, svaka OG slika 200 |
| Trailing slash | `/x/` → 301 na `/x` (13 stranica) |
| `http`, `www` | `http://` i `https://www.` → 301 na `https://` apex |
| robots.txt | `Allow: /`, `Disallow: /api/`, link na sitemap index |

## Nalazi
| # | Težina | Nalaz | Prijedlog |
|---|---|---|---|
| 1 | Niska | `/lab/face-scan-explained` ima link samo s jedne stranice (`/lab`), a AGENTS.md §8 traži ≥ 2 | Riješeno u P2.SEO.04: drugi link je na `/services/website-development` ([internal-links.md](internal-links.md)) |
| 2 | Vrlo niska | `http://www.lejliczijad.com/` ide u dva skoka: → `https://www.` → apex | Ostaviti; po želji jedno redirect pravilo u Cloudflareu (radi Zijad) |
| 3 | Info | `/index.html` i `/x.html` vraćaju 307, ne 301 (poznato, P1.SEO.06) | Ništa: niko ih ne linkuje, a canonical ih normalizuje |

## Šta audit ne pokriva
- **Stranice iz mape sajta (prd.md §5) koje još nisu na produkciji**, npr. `/about`, podstranice usluga, `/estimate`, `/resume`, blog postovi. Audit ponoviti kad budu objavljene i prije lansiranja v2.
- JSON-LD (P3.SEO.02), prikaz OG kartica (P3.SEO.03), Search Console (P3.SEO.04), Bing i IndexNow (P3.SEO.05).
- Eksterni linkovi (sedmični `external-links.yml`) i performanse (Lighthouse CI).
- Skripta ne izvršava JavaScript: vidi samo linkove iz HTML-a, kao i crawler pri prvom prolazu.
- `pnpm check:seo` nije dio CI-a; `check:headings` i `check:links` to već pokrivaju djelimično pri buildu.
