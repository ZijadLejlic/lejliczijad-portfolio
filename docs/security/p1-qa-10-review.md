# P1.QA.10: brzi sigurnosni pregled prije v1 (2026-12-24)

Pregledano: `https://lejliczijad.com` (deploy `366d43b`) i lokalni Worker nad istim kodom. Agent: claude.

**Rezultat:** nema High nalaza. ZAP daje 0 High, 2 Medium i 5 Low; ručni pregled dodaje 3 Low (§4).

P3.SEC.04 (HSTS `preload`) je zavisnost ovog taska i još je otvoren, jer traži 2 sedmice stabilnog HTTPS-a.
Zijad je 2026-12-24 odobrio da se pregled uradi bez njega. HSTS bez `preload` je aktivan (1 godina,
`includeSubDomains`).

## 1. Headeri i TLS

| Provjera | Rezultat |
|---|---|
| Mozilla Observatory | A+ (130). Jedini minus je SRI za skripte treće strane (−5, P3.SEC.06) |
| securityheaders.com | A+ (provjereno isti dan u P3.SEC.01; headeri se od tada nisu mijenjali) |
| CSP, HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP | prisutni na 14 stranica iz sitemapa, 404, `/api/*`, `robots.txt`, manifestu, JS, CSS i fontu |
| CSP | bez `unsafe-inline`, `unsafe-eval` i `*` |
| CORS, kolačići | nema `Access-Control-Allow-Origin` ni `Set-Cookie` |
| Osjetljive putanje (`/.env`, `/.git/config`, `/.dev.vars`, `/wrangler.json`, `/_headers`, source mape) | 404 |
| `TRACE`, `PUT`, `DELETE` na `/` | 405 |
| TLS | 1.0 i 1.1 odbijeni, 1.2 i 1.3 prihvaćeni |
| `http://` i `www` | 301 na `https://lejliczijad.com/` |
| `pnpm audit` (sve zavisnosti) | 0 poznatih ranjivosti |

## 2. ZAP baseline

Zvanični image `ghcr.io/zaproxy/zaproxy:stable` (`sha256:5ca82326…e2d7`), `zap-baseline.py` na produkciji: samo
pasivna pravila, bez slanja formi. Obiđene su 143 adrese; 59 pravila je prošlo, 0 palo, 9 dalo upozorenje.

| Težina | Pravilo | Ocjena |
|---|---|---|
| Medium | Absence of Anti-CSRF Tokens (`/contact`) | Lažno pozitivan: nema sesije ni kolačića, a API prima samo JSON s tačnim `Origin`-om (§3) |
| Medium | Sub Resource Integrity Attribute Missing | Tačno, za Umami `script.js`; CSP ograničava izvore skripti. Rješava P3.SEC.06 |
| Low | Cross-Domain JavaScript Source File Inclusion | Ista Umami skripta, namjerno |
| Low | CSP: Notices | `report-uri` je zastario, ali namjerno ostaje uz `report-to` za starije browsere |
| Low | Cross-Origin-Embedder-Policy Missing | Namjerno: nije u tech.md §13.2, a sajt ugrađuje Cal.com, Turnstile i YouTube |
| Low | Cross-Origin-Resource-Policy | Header postoji (`same-site`); ZAP očekuje `same-origin` |
| Low | Multiple HREFs Redirect (`/api/`) | Cloudflareov standardni 301 na `/api`; ništa ne otkriva |

Ostala 4 upozorenja su informativna (keširanje, `noscript`). Za P3.SEC.08 (0 High/Medium u CI-u) treba riješiti SRI
i upisati izuzetak za CSRF pravilo.

## 3. Ručni test forme

**Lokalni Worker** (produkcijski kod, Cloudflareov testni Turnstile secret koji uvijek odbija, bez pravog Resend
ključa, pa nijedan email nije mogao otići): 52 od 52 slučaja daju očekivan odgovor, bez ponavljanja unosa u
odgovoru.

| Grupa | Primjeri | Rezultat |
|---|---|---|
| CSRF | `Origin` stran, `null`, izostavljen, sličan domeni, `http://`; tijelo kao form, multipart ili `text/plain` | 403 / 415 |
| Header i email injection | CRLF u imenu i emailu, dvije adrese, display name, dodatna polja `to` i `bcc` | 422 |
| JSON trikovi | `__proto__`, `constructor`, 7.000 nivoa ugnježđenja, neispravan UTF-8, prazno tijelo | 400 |
| Veličina i tipovi | tijelo > 16 KB, poruka od 5.001 znaka, nizovi umjesto teksta, `1e999` | 413 / 422 |
| Unicode | homoglif u emailu, bidi kontrole, NUL, samo nevidljivi znakovi | 422 |
| Botovi | popunjen honeypot, slanje za 100 ms | 200, a ništa se ne šalje |
| ReDoS | dug email i `Content-Type` | odgovor za manje od 60 ms |
| `/api/csp-report` | pogrešan tip, > 8 KB, pokušaj ubacivanja u log | 400 / 413 / 415; log ostaje jedan čist red |

- **Browser:** `<img onerror>`, `<script>` i `<svg onload>` u poljima ostaju tekst; ništa se nije izvršilo.
- **Email obavijest** renderovana s istim payloadom: svi tagovi su escapovani, a neispravna adresa ne ulazi u `Reply-To`.
- **Produkcija** (13 bezopasnih zahtjeva, svi odbijeni, nijedan email): stran ili izostavljen `Origin` 403, form tijelo
  415, prazan JSON 422, lažna captcha 400. Rate limit je dao 429 na 7. zahtjev u minuti; rotiranje
  `X-Forwarded-For` ga ne zaobilazi. Limit je 5, a Cloudflareov brojač nije potpuno tačan, pa je mali prelaz očekivan.

## 4. Nalazi

| # | Težina | Nalaz | Rješenje |
|---|---|---|---|
| 1 | Low | Produkcija je dostupna i na `lejliczijad.lejliczijad-79f.workers.dev` (`index,follow`, canonical na domenu). Buduća WAF i rate limit pravila domene (P3.SEC.15) tamo ne bi važila | Popravljeno u PR-u #219 (`workers_dev: false`, Zijad odobrio 2026-12-24); važi od prvog deploya poslije merge-a |
| 2 | Low | Kad fali bilo koja obavezna tajna, `/api/contact` vraća goli 500 bez JSON-a i sigurnosnih headera umjesto predviđenog 503 (`astro:env` puca pri učitavanju rute). Ništa ne curi i na produkciji su sve tajne postavljene | Popravljeno u PR-u #219: 503 JSON i log `misconfigured` |
| 3 | Low | Dnevni limit forme je isključen | P1.CONT.14 (već u planu) |
| 4 | Info | HSTS nema `preload`; Umami i Turnstile skripte nemaju SRI; `/api/health` prikazuje git SHA | P3.SEC.04, P3.SEC.06, [threat-model.md §8](threat-model.md) |

## 5. Nije provjereno

- ZAP ne ispisuje listu svih 143 adrese, pa nije potvrđeno da je među njima svaka od 14 stranica (headeri jesu, §1).
- Aktivni ZAP sken i napadi na `/api/*` (P3.SEC.09), nuclei (P3.SEC.10), puni pen test (P3.SEC.11), SSL Labs (P3.SEC.19).
- Ponovno korištenje pravog Turnstile tokena na produkciji: agent ne rješava captchu.
- Cloudflare podešavanja (WAF, Bot Fight Mode, prava tokena) nisu pregledana (P3.SEC.15, P3.SEC.16).
