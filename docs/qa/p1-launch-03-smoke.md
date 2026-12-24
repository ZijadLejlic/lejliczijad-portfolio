# P1.LAUNCH.03: smoke test produkcije (2026-12-24)

Provjereno na `https://lejliczijad.com`, deploy `6956dd19198c` (`/api/health`). Agent: claude.

| Stavka | Rezultat | Kako |
|---|---|---|
| Sve stranice iz sitemapa (13) vraćaju 200 | ✅ | skripta nad `sitemap-0.xml`; svaka ima jedan `h1`, canonical, bez `noindex` i `TODO(content)` |
| Interni linkovi i asseti (191 URL) | ✅ poslije popravke | bilo je 5 × 404 iz menija i footera (vidi ispod); `check:links:strict` nad buildom popravke: 0 pokvarenih |
| Redirecti: `http`, `www`, trailing slash | ✅ | 301 |
| 404 stranica, `/_dev/*`, `GET /api/contact` | ✅ | 404, 404, 405 |
| Security headeri i CSP | ✅ | prisutni na odgovoru |
| `robots.txt`, sitemap, `llms.txt` | ✅ | 200; linkovi iz `llms.txt` vraćaju 200 |
| Forma: učitavanje i validacija | ✅ | Turnstile widget se iscrta; API vraća 415 (nije JSON) i 422 (prazno) |
| Forma: stvarno slanje (P1.CONT.13) | ✅ | Zijad potvrdio prijem na `support@` (auto-reply stigao na Gmail, P1.LAUNCH.02); agent nije slao ni rješavao Turnstile |
| Cal.com | ✅ | modal se otvara i prikazuje termine; termini non-stop i vikendom su namjerni (Zijad, 2026-12-24) |
| Video | n/a | na produkciji još nema nijednog objavljenog videa |
| Analitika | ✅ | Umami `api/send` 200, Cloudflare `cdn-cgi/rum` 204 |
| Konzola (`/`, `/contact`), 375 px | ✅ | bez poruka, bez horizontalnog skrola, bez slomljenih slika |

## Nađeno i popravljeno

Meni i footer su linkovali `/about`, `/estimate`, `/resume`, `/guide/web-app-cost` i `/impressum`, koji još ne
postoje. `builtLinks()` sada prikazuje link tek kad stranica postoji, a u Privacy i Terms se rečenica koja
upućuje na Impressum izostavlja dok ga nema (P1.LEGAL.02).

## Sitno, nije blokada

- `title` na Home ima 63 znaka (AGENTS.md §8 traži ≤ 60).
