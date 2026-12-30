# Threat model (STRIDE): API endpointi

> Task: P3.SEC.07 · Datum: 2026-12-15 · Vlasnik: Zijad Lejlić · Autor: agent (Claude)
> Izvori: [tech.md §9](../../tech.md#9-api-specifikacija), [§13](../../tech.md#13-sigurnost), kod u `src/server/**` i `src/pages/api/**`.
> Ovaj dokument opisuje **stvarno stanje koda na dan 2026-12-15**. Tamo gdje se tvrdi da kontrola postoji, postoji u repou; sve što još nije napravljeno je jasno označeno ("PLAN" ili "OTVORENO").
> Ovo je ulaz za P3.SEC.08 (ZAP baseline), P3.SEC.09 (ZAP active) i P3.SEC.11 (ručni pen test), a ne njihov zamjenski nalaz: ništa ovdje nije aktivno testirano napadom.

---

## 1. Obim

| Endpoint | Metoda | Stanje | Šta radi |
|---|---|---|---|
| `/api/contact` | POST | **implementiran** | Prima formu, šalje email Zijadu (Resend) i potvrdu posjetiocu |
| `/api/csp-report` | POST | **implementiran** | Prima CSP izvještaje browsera, samo ih loguje (204) |
| `/api/health` | GET | **implementiran** | `{ ok: true, version }` za smoke test i uptime |
| `/api/estimate` | POST | **implementiran** (P2.EST.09), vraća 503 bez `ESTIMATE_PRICING` | Računa procjenu iz odgovora i vraća raspon; ne prima lične podatke i ništa ne šalje |
| `/api/estimate/email` | POST | **implementiran** (P2.EST.10, tech.md §9.3), vraća 503 bez `ESTIMATE_PRICING` | Ponovo računa procjenu, šalje je posjetiocu i obavijest Zijadu |
| `/api/lead` | POST | **implementiran** (P2.LEAD.04), radi samo na produkciji; preview nema `GUIDES` bucket i vraća 503 (tech.md §9.5) | Šalje link za vodič emailom |
| `/api/guide/download` | GET, HEAD | **implementiran** (P2.LEAD.05), radi samo na produkciji; preview nema `GUIDES` bucket i vraća 503 (tech.md §9.5) | Vraća PDF iz R2 uz HMAC token |
| `/media/<fajl>.mp4` | GET, HEAD | **implementiran** (P2.WORK.07, tech.md §9.8) | Vraća javni video iz `public/video/`, cijeli ili jedan opseg bajtova |

Van obima: statične stranice (CSP i headeri: P3.SEC.01/02), treće strane (Turnstile, Resend, Umami, Cal.com), Cloudflare nalog i DNS, build lanac. Spominju se samo kao zavisnosti ili rizici koji utiču na endpoint.

Planirani endpointi su analizirani **iz specifikacije**, ne iz koda. Kad se implementiraju (P2.EST, P2.LEAD), ovaj dokument se ažurira u istom PR-u (vidi §9).

## 2. Sistem i granice povjerenja

```
 Browser (nepouzdan)
    │  HTTPS, same-origin fetch
    ▼
 Cloudflare edge (TLS, DDoS; WAF i edge rate limit: P3.SEC.15, još nisu uključeni)
    │  run_worker_first: ["/api/*", "/media/*"]
    ▼
 Worker (Astro, src/middleware.ts dodaje security headere)
    ├─► Turnstile siteverify   (challenges.cloudflare.com)   [treća strana]
    ├─► Resend API             (api.resend.com)              [treća strana]
    ├─► Rate Limiting binding  (RL_FORMS, RL_CSP, RL_DOWNLOAD, RL_ESTIMATE)
    ├─► KV RL_DAILY            (dnevni brojač za forme)
    └─► Workers Logs           (JSON događaji, bez PII)
```

Granice povjerenja:
1. **Internet → Worker:** sve što stiže (tijelo, headeri, query, Origin, User-Agent) je nepouzdano. Jedini header kojem se vjeruje je `CF-Connecting-IP`, koji postavlja Cloudflare.
2. **Worker → treće strane:** odgovori Turnstilea i Resenda se provjeravaju (`success`, `hostname`, `action`, `id`); nedostupnost se tretira kao greška, ne kao uspjeh.
3. **Worker → Zijadov inbox:** sadržaj koji napadač kontroliše stiže u mail klijent osobe. Ovo je glavni "izlazni" rizik (XSS/HTML injection/phishing kroz email).

### Imovina (šta štitimo)
| ID | Imovina | Zašto je važna |
|---|---|---|
| A1 | Zijadov inbox i pažnja | Napadač kontroliše sadržaj; spam i phishing troše vrijeme i povjerenje |
| A2 | Resend ugovor (domena, kvota, reputacija pošiljaoca) | Zloupotreba može zaustaviti slanje ili staviti domenu na crnu listu |
| A3 | Tajne: `TURNSTILE_SECRET`, `RESEND_API_KEY`, `IP_HASH_SALT`, `LEAD_TOKEN_SECRET`, `ESTIMATE_PRICING` | Kompromitacija znači lažiranje ili zloupotrebu servisa; `ESTIMATE_PRICING` otkriva satnicu |
| A4 | Lični podaci posjetilaca (ime, email, poruka, IP) | GDPR; ne smiju u logove ni treće strane mimo potrebe |
| A5 | Dostupnost forme (jedini kanal za upite) | Gubitak upita je direktan poslovni gubitak |
| A6 | Workers Logs kao izvor istine | Zagađeni ili lažni logovi kvare detekciju |
| A7 | (plan) PDF vodič u R2 | Gating iza emaila; curenje je nizak rizik, ali je ugovor s korisnikom |

### Napadači
| ID | Napadač | Sposobnost |
|---|---|---|
| N1 | Anonimni bot / spamer | Masovni zahtjevi, skripte, rotirajući IP-evi |
| N2 | Ciljani napadač | Ručno pravi payloade (XSS, HTML/header injection, JSON trikovi) |
| N3 | Zlonamjerna web stranica | Tjera browser žrtve da šalje zahtjeve (CSRF) |
| N4 | Maliciozni posjetilac prema trećoj osobi | Koristi formu da tuđu adresu zaspe mailovima |
| N5 | Kompromitovana ili nedostupna treća strana | Turnstile/Resend padaju ili vraćaju neočekivano |

## 3. Zajedničke kontrole

Koriste ih svi POST endpointi (`src/server/http.ts`, redoslijed iz tech.md §9.1). Per-endpoint tabele ispod pozivaju se na ove oznake.

| Oznaka | Kontrola | Gdje | Napomena |
|---|---|---|---|
| C1 | Metoda: samo `POST` (405 + `Allow`); `OPTIONS` 204 bez CORS headera | `guardMethod`, ruta izvozi `ALL` | Same-origin only |
| C2 | `Content-Type: application/json` (415) | `guardContentType` | Forsira CORS preflight za cross-site pozive |
| C3 | `Origin` mora tačno odgovarati dozvoljenom originu (403) | `guardOrigin`, `allowedOrigins()` | Bez headera, `null`, `http://`, `www.` odbija se. U produkciji samo `site.url` |
| C4 | Limit tijela 16 KB, stream čitanje, UTF-8 | `guardContentLength`, `readBody` | I bez `Content-Length`, i chunked |
| C5 | `JSON.parse` s reviverom; odbija `__proto__`, `constructor`, `prototype` na svakoj dubini | `parseJson` | 400 `invalid_json` |
| C6 | Zod `.strict()`, normalizacija (NFC, zero-width, kontrolni i bidi znakovi), 422 bez eha ulaza | `validate`, `schemas/*` | Ključevi i poruke dolaze iz sheme |
| C7 | Honeypot + minimalno vrijeme popunjavanja (3 s) → tihi lažni 200 | `spamReason` | Bot ne vidi šta ga je odalo |
| C8 | Rate limit `RL_FORMS` 5/60 s po `<endpoint>:<hash(ip+salt+dan)>`; dnevni KV 20/dan | `checkRateLimit` | IP samo iz `CF-Connecting-IP` |
| C9 | Turnstile siteverify (`success`, `hostname`, `action`, `idempotency_key`), fail closed | `verifyTurnstile` | Padom daje 400 ili 503 |
| C10 | Izlazno kodiranje emaila: `escapeHtml`, `escapeMultiline`, `headerText`, `safeReplyTo` | `email/escape.ts` | Posjetilac ne može dodati header, primaoca ni markup |
| C11 | Generičke greške `{ ok:false, error:{code,message} }`, bez stack tracea | `errorResponse` | Kodovi iz tech.md §9.1 |
| C12 | Security headeri na svaki Worker odgovor (HSTS, `nosniff`, `X-Frame-Options`, strogi API CSP `default-src 'none'`) i `Cache-Control: no-store` na JSON | `src/middleware.ts`, `security-headers.ts`, `json()` | Test drži dvije kopije jednakim |
| C13 | Logovi bez PII: samo događaj, endpoint, razlog i dnevni hash IP-a | `log.ts` | Nikad ime, email, poruka ni sirov IP |
| C14 | Tajne samo kao Worker secreti, nikad u kodu ni bundleu; `astro:env` `access: 'secret'` | `wrangler`, `astro.config.ts`, Gitleaks | `pnpm check:dist-leaks` (P3.SEC.12) |

## 4. `POST /api/contact`

Najveća površina: prima slobodan tekst, zove dvije treće strane i šalje email.

### 4.1 Tok
`guardPost` (C1–C4) → `parseJson` (C5) → `validate` (C6) → honeypot/vrijeme (C7) → rate limit (C8) → Turnstile (C9) → Resend notify Zijadu → Resend potvrda posjetiocu (`waitUntil`, neuspjeh se samo loguje) → 200.

### 4.2 STRIDE

| ID | Kategorija | Prijetnja | Napadač | Kontrole | Preostali rizik | Ocjena* |
|---|---|---|---|---|---|---|
| CON-S1 | **S**poofing | Napadač šalje formu s tuđom adresom u `email`; Zijad odgovara žrtvi, ili žrtva dobije potvrdu koju nije tražila | N4 | C6 (samo ASCII email, bez display name), C10 `safeReplyTo`, potvrda je fiksan tekst bez ličnih podataka | Adresa se **ne verifikuje** (nema double opt-in). Žrtva može dobiti jedan fiksni mail po prolazu Turnstilea i rate limita | Nizak |
| CON-S2 | Spoofing | Lažiranje porijekla zahtjeva (forged `Origin`, curl) | N1, N2 | C3 | `Origin` nije autentikacija: ne-browser klijent ga može postaviti. Stvarna zaštita od botova je C7–C9 | Nizak |
| CON-S3 | Spoofing | Rotacija ili lažiranje IP-a za zaobilaženje limita (`X-Forwarded-For`) | N1 | C8 čita samo `CF-Connecting-IP`; XFF se ignoriše; IPv6 se broji po /64 mreži (P3.SEC.11) | Distribuirani botnet s mnogo IP-eva i dalje ima 5 zahtjeva/60 s po IP-u | Srednji |
| CON-T1 | **T**ampering | XSS ili HTML injection kroz `name`, `company`, `message` u email Zijadu | N2 | C6 (markup prolazi kao tekst), C10 `escapeHtml` na svakoj dinamičkoj vrijednosti, nema `set:html` | Greška u novom šablonu bi probila zaštitu; ovisi o testovima šablona. Ručni test: P3.SEC.11 | Srednji |
| CON-T2 | Tampering | CRLF / header injection kroz `name` (subject) ili `email` (Reply-To) | N2 | C6 odbija CR/LF, U+2028/2029 i bidi znakove u jednorednim poljima; C10 `headerText` (max 60) i `safeReplyTo` | Resend JSON API ne gradi sirove SMTP headere, što dodatno smanjuje rizik | Nizak |
| CON-T3 | Tampering | Prototype pollution i JSON trikovi (`__proto__`, duplikati ključeva, duboko gniježdenje, BOM) | N2 | C5, C6 `.strict()`, C4 | Duboko gniježdenje je ograničeno samo ukupnom veličinom (16 KB) | Nizak |
| CON-T4 | Tampering | Manipulacija vrijednostima (enum van liste, `consent:false`, `elapsedMs` lažiran) | N1 | C6 | `elapsedMs` šalje klijent pa ga bot lako lažira; zato C7 nije jedina zaštita | Nizak |
| CON-T5 | Tampering | CSRF: tuđa stranica tjera browser žrtve da pošalje formu | N3 | C2 (JSON forsira preflight, a CORS se ne odobrava), C3, cookie sesije ne postoji | Nema autentifikovane akcije koju CSRF može iskoristiti; šalje se samo upit u Zijadov inbox | Nizak |
| CON-R1 | **R**epudiation | Pošiljalac poriče slanje ili Zijad ne može dokazati šta se desilo | N1 | Logovi događaja (`spam_dropped`, `rate_limited`, `email_failed`) s dnevnim hashom IP-a | Namjerno nema trajnog zapisa poruka ni sirovog IP-a (privatnost); istorija je samo u Zijadovom inboxu i Resend logu. Dnevna sol onemogućava korelaciju između dana | Nizak (prihvaćeno) |
| CON-I1 | **I**nformation disclosure | Greške odaju interne detalje, stack, postojanje secreta | N2 | C11, `internal_error` za pogrešnu konfiguraciju | Secret koji fali daje isti generički 503 JSON kao i svaka druga greška konfiguracije (`envString()`, tech.md §9.7) | Nizak |
| CON-I2 | Information disclosure | Lični podaci u logovima ili kod trećih strana | N5 | C13; Turnstile prima `remoteip` samo iz `CF-Connecting-IP`; Resend prima samo ono što je nužno | Resend i Cloudflare su obrađivači podataka; mora biti u Privacy Policyju (tech.md §15) | Nizak |
| CON-I3 | Information disclosure | Razlika u odgovoru otkriva koja provjera je uhvatila bota (honeypot vs. rate limit) | N1 | C7 vraća isti 200 kao uspjeh; 429 je ipak vidljiv | Rate limit je vidljiv po dizajnu (legitimni korisnik mora znati) | Nizak |
| CON-D1 | **D**enial of service | Flood zahtjeva troši Worker i Turnstile pozive | N1 | C8 prije siteverify; C4 limit tijela; Cloudflare edge | Edge pravilo za `/api/*` još nije uključeno (**OTVORENO: P3.SEC.15**). Brojač `RL_FORMS` je po dokumentaciji Cloudflarea lokalan za lokaciju i "permissive" (**provjeriti u P3.SEC.09**) | Srednji |
| CON-D2 | Denial of service | Iscrpljivanje Resend kvote ili reputacije slanjem spama kroz formu | N1, N4 | C7–C9 ograničavaju stopu; `Idempotency-Key` sprječava dupli email kod retryja | Dnevni limit 20/IP (KV `RL_DAILY`, P1.CONT.14). Jedan prolaz formu troši **dva** emaila (notify + potvrda). Bez alarma na kvotu | Nizak |
| CON-D3 | Denial of service | Otkaz Turnstilea ili Resenda blokira formu | N5 | Fail closed: 503/502 s porukom "Please email me directly"; Resend retry jednom | Forma ne radi dok traje otkaz; kontakt email je vidljiv na stranici | Nizak |
| CON-D4 | Denial of service | KV `RL_DAILY` nije atomičan; paralelni zahtjevi prelaze 20 | N1 | Minutni limit drži burstove | Dokumentovano (tech.md §9.1, koraci 7–8) | Nizak |
| CON-E1 | **E**levation of privilege | Prelazak sa slanja forme na izvršavanje koda ili čitanje tajni | N2 | Nema `eval`/`innerHTML`; ulaz je zod-validiran; tajne nisu u bundleu (C14) | Rizik je u zavisnostima (P3.SEC.13) | Nizak |
| CON-E2 | Elevation of privilege | Zloupotreba `waitUntil` ili potvrde za slanje na proizvoljne adrese | N4 | Potvrda ide samo na `safeReplyTo(email)` (jedna ASCII adresa), `From` i `To` iz Worker varijabli | Svaka validna adresa je dozvoljena po dizajnu (vidi CON-S1) | Nizak |

\* Ocjena je procjena vjerovatnoće × uticaja uz postojeće kontrole (Nizak / Srednji / Visok); nije CVSS.

## 5. `POST /api/csp-report`

Javni, neautentikovan, **namjerno bez provjere Origina** (browseri ga kod izvještaja ne šalju pouzdano). Samo loguje i vraća 204.

### 5.1 Tok
Metoda → media type (`application/csp-report` ili `application/reports+json`, 415) → deklarisana veličina (413) → rate limit `RL_CSP` → čitanje do 8 KB (413) → `parseJson` → shema (bez `.strict()`, nepoznata polja se izbacuju) → log → 204 bez tijela.

### 5.2 STRIDE

| ID | Kategorija | Prijetnja | Kontrole | Preostali rizik | Ocjena |
|---|---|---|---|---|---|
| CSP-S1 | Spoofing | Bilo ko šalje lažne izvještaje (nema autentikacije) | Podaci se tretiraju kao nepouzdani; ništa se ne izvršava ni ne prosljeđuje | Lažni izvještaji mogu zamagliti stvarne napade u logu | Nizak |
| CSP-T1 | Tampering | Log injection: kontrolni znakovi, novi redovi, lažni JSON u poljima | Whitelist polja, `sample` ≤ 40 znakova bez kontrolnih znakova, polja ≤ 200 znakova, JSON serijalizacija | Napadač kontroliše tekst vrijednosti (ne strukturu) | Nizak |
| CSP-T2 | Tampering | Prototype pollution kroz tijelo | `parseJson` odbija `__proto__`, `constructor`, `prototype` (400) | – | Nizak |
| CSP-R1 | Repudiation | Napadač zagađuje log pa se stvarna povreda ne primijeti | Max 10 izvještaja po zahtjevu, rate limit 30/60 s po hashiranom IP-u, poseban `RL_CSP` | Dovoljno distribuiran napad može preplaviti log | Nizak |
| CSP-I1 | Information disclosure | Izvještaj nosi lične podatke (query, fragment u URL-u) | URL-ovi svedeni na origin + path; ne loguju se `referrer`, `originalPolicy`, `user_agent` ni IP | Path može teoretski sadržavati identifikator (npr. token u putanji); trenutno nijedna ruta to ne radi | Nizak |
| CSP-D1 | Denial of service | Flood troši Worker i log kvotu | Rate limit **prije** čitanja tijela, limit 8 KB; `RL_CSP` odvojen da ne troši budžet forme | Isti uslov kao CON-D1 (edge pravilo: P3.SEC.15); log kvota Workers Logs nije praćena | Srednji |
| CSP-D2 | Denial of service | Binding ili `IP_HASH_SALT` ne postoji, pa se sve odbija | 503 bez logovanja (fail closed), sol se čita direktno iz `env` da tuđi secret ne ruši rutu | Pogrešan deploy gasi prikupljanje izvještaja (ne utiče na stranice) | Nizak |
| CSP-E1 | Elevation of privilege | Izvještaj izaziva izvršavanje ili SSRF | Nema `fetch`, nema renderovanja, nema `eval`; izlaz je samo `console.warn` | – | Nizak |

## 6. `GET /api/health`

| ID | Kategorija | Prijetnja | Kontrole | Preostali rizik | Ocjena |
|---|---|---|---|---|---|
| HLT-I1 | Information disclosure | Javno se vidi `version` (git SHA) | Odgovor sadrži samo `ok` i `version`; `no-store` | SHA otkriva koji je commit u produkciji (repo je javan ili privatan: **potvrditi**; ako je privatan, SHA pomaže napadaču da zna kad je zakrpa stigla) | Nizak |
| HLT-D1 | Denial of service | Flood na endpoint | Odgovor je trivijalan, bez I/O i bez tajni | Nema rate limita; spada pod edge pravilo (P3.SEC.15) | Nizak |
| HLT-T1 | Tampering | Healthcheck daje lažnu sliku (200 iako Resend/Turnstile ne rade) | – | `health` provjerava samo da Worker odgovara, ne zavisnosti. Ovo je ograničenje za uptime monitoring, ne napad | Nizak (informativno) |

Spoofing, Repudiation i Elevation of privilege nisu primjenjivi: nema ulaza, stanja ni autentikacije.

## 7. Planirani endpointi (iz specifikacije)

Analiza prije implementacije, da se zahtjevi ugrade od početka. Svi su sada u kodu: `/api/lead` (P2.LEAD.04), `/api/guide/download` (P2.LEAD.05), `/api/estimate` (P2.EST.09) i `/api/estimate/email` (P2.EST.10).

### 7.1 `POST /api/estimate`, `POST /api/estimate/email` i `POST /api/lead`
`/api/estimate/email` i `/api/lead` nasljeđuju C1–C14 i imaju isti profil prijetnji kao `/api/contact`. `/api/estimate` samo računa (ADR-028). Dodatno:

| ID | Kategorija | Prijetnja | Zahtjev za implementaciju |
|---|---|---|---|
| EST-T1 | Tampering | Klijent šalje lažnu cijenu ili procjenu | Server **ponovo računa** `estimate(input)` istom funkcijom; klijentski izračun se ignoriše (tech.md §9.3). Shema ne smije prihvatiti polje s cijenom |
| EST-T2 | Tampering | Neograničeni brojevi ili liste u ulazu (`features`) | Samo enumi i ograničeni brojevi; ograničen broj elemenata niza |
| EST-I1 | Information disclosure | Satnica ili cjenovnik izađu kroz odgovor, grešku ili log, ili se izračunaju iz mnogo upita | Odgovor nosi samo zaokružen raspon; greška i log nemaju brojke; limit 10/60 s po IP-u. Računanje iz mnogo upita je prihvaćen rizik (ADR-025) |
| EST-D2 | Denial of service | Flood na izračun bez Turnstilea | Tijelo ≤ 2 KB, ograničeni brojevi, čista računica bez vanjskih poziva, `RL_ESTIMATE` odvojen od formi |
| EST-D1 | Denial of service | Turnstile `action` se dijeli između endpointa pa token iz jedne forme važi za drugu | Poseban `action` po endpointu (`estimate`, `lead`) i provjera u `verifyTurnstile` |
| LEAD-D1 | Denial of service / abuse | Lead forma šalje email s linkom na bilo koju adresu (email bombing) | Isto kao CON-S1/CON-D2; uključiti dnevni KV limit prije lansiranja ovih ruta; razmotriti double opt-in |
| LEAD-I1 | Information disclosure | Token ili email u URL-u završi u logovima | Logovi ne smiju sadržavati query string; `Referrer-Policy` je već `strict-origin-when-cross-origin` |

**Stanje za `/api/estimate` (2026-12-28, P2.EST.09):** EST-T1, EST-T2, EST-I1 i EST-D2 pokrivaju testovi u `tests/api/estimate.test.ts`. Ako limiter baci grešku, zahtjev ide dalje bez druge prepreke (fail open): posljedica je samo više jeftinih izračuna. EST-D1 važi za `/api/estimate/email`.

**Stanje za `/api/estimate/email` (2026-12-28, P2.EST.10):** EST-T1, EST-T2, EST-I1 i EST-D1 pokrivaju testovi u `tests/api/estimate-email.test.ts`: cijena u tijelu daje 422, a token druge forme 400. Slanje na tuđu adresu ima isti profil kao LEAD-D1 i djelimično je ublaženo: email nema ništa što je posjetilac upisao (ni ime), uz Turnstile, 5 zahtjeva/60 s i 20 dnevno po IP-u. Adresa se ne verifikuje (rizik 4 u §8).

**Stanje za `/api/lead` (2026-12-25):** EST-D1 je riješen (`action: 'lead'`, test odbija token kontakt forme). LEAD-I1: token nosi samo skraćeni hash emaila, a `/api/lead` ne loguje ni link ni adresu. LEAD-D1 je djelimično ublažen: email je fiksni tekst bez ičega što je posjetilac upisao (ni ime), uz Turnstile i 5 zahtjeva/60 s po IP-u. Dnevni limit (P1.CONT.14) je uključen.

### 7.2 `GET /api/guide/download?token=`
Prvi endpoint s tajnom za potpis (`LEAD_TOKEN_SECRET`) i čitanjem iz R2.

| ID | Kategorija | Prijetnja | Kontrola iz specifikacije | Šta mora provjeriti test |
|---|---|---|---|---|
| DL-S1 | Spoofing | Falsifikovan token | HMAC-SHA256, `crypto.subtle.verify` (constant-time) | Izmijenjen payload ili potpis, drugi `v`, prazan i predugačak token |
| DL-T1 | Tampering | Produžavanje roka (`exp`) | `exp > now` **i** `exp - now ≤ 7 dana` | Token s `exp` daleko u budućnosti pada |
| DL-T2 | Tampering | Path traversal / izbor proizvoljnog fajla | Ključ R2 objekta je **hardkodiran**, nikad iz parametra | Nijedan parametar ne utiče na ključ |
| DL-R1 | Repudiation | Token se dijeli dalje, pa se ne zna ko je preuzeo | Token nosi samo skraćeni hash emaila; nema sirovog emaila | Prihvaćen rizik: vodič nije osjetljiv (A7) |
| DL-I1 | Information disclosure | Curenje tokena kroz `Referer`, logove ili keš | `Cache-Control: private, no-store`; `Referrer-Policy`; logovi bez query stringa | Odgovor i log ne sadrže token |
| DL-I2 | Information disclosure | Razlika u odgovoru otkriva zašto je token odbijen | Sve greške → isti 303 na `/guide/web-app-cost?expired=1` | Isti odgovor za loš potpis, istek i format |
| DL-D1 | Denial of service | Preuzimanje u petlji troši R2 i Worker | Rate limit 10/60 s po IP-u (`RL_DOWNLOAD`) | – |
| DL-E1 | Elevation of privilege | Open redirect preko `expired` ili parametra | Odredište redirecta je fiksno | Nema parametra koji bira odredište |
| DL-E2 | Elevation of privilege | Rotacija ključa poništava sve tokene ili stari ključ ostaje važiti | Postupak rotacije: P3.SEC.17 (`secrets-rotation.md`) | Planirati prozor važenja (7 dana) |

**Stanje (2026-12-26, P2.LEAD.05):** DL-S1, DL-T1, DL-T2, DL-I2, DL-D1 i DL-E1 pokrivaju testovi u `tests/api/guide-download.test.ts` i `tests/unit/server/guide-token.test.ts`. DL-I1: odgovor i naš log ne sadrže token, a `redactQueryString` u `cloudflare.config.ts` ga uklanja iz Cloudflareovog invocation loga; to još nije provjereno na produkciji. DL-D1 važi uz istu ogradu kao CON-D1 (limit je po IP-u i po lokaciji); ako limiter baci grešku, zahtjev ide dalje, ali PDF i tada traži ispravan token. DL-R1 i DL-E2 su prihvaćeni kako je opisano u tabeli.

### 7.3 `GET /media/<fajl>.mp4` (implementiran, P2.WORK.07)
Fajlovi su javni i isti sadržaj je dostupan i kao statika, pa nema povjerljivosti ni identiteta koje treba štititi.

| STRIDE | Prijetnja | Kontrola |
|---|---|---|
| T, I | Čitanje drugog fajla preko imena (`../`, kodirane kose crte) | Ime mora odgovarati strogom obrascu (kebab-case, `.mp4`); čita se samo iz `/video/` |
| I | Greška otkriva detalje | `withErrorBoundary` i generičke poruke |
| D | Mnogo zahtjeva ili mnogo sitnih opsega troši Worker zahtjeve | Prihvaćeno: samo jedan opseg po zahtjevu, tijelo se ne učitava cijelo u memoriju, čitanje staje kad posjetilac ode. Edge pravila su rizik #2 |

## 8. Registar otvorenih rizika

Sortirano po prioritetu. Ovo su stvarne praznine, ne teorija.

| # | Rizik | Ref. | Vlasnik | Šta zatvara | Status |
|---|---|---|---|---|---|
| 1 | Dnevni limit po IP-u je bio isključen, a jedan prolaz formu troši dva emaila | CON-D2, CON-D4 | Zijad (kreira KV), agent (uključuje) | P1.CONT.14 (KV `RL_DAILY`) | RIJEŠENO (P1.CONT.14) |
| 2 | Nema edge rate limita ni WAF-a za `/api/*`; ponašanje `RL_FORMS` na više lokacija nije provjereno | CON-D1, CSP-D1, HLT-D1, CON-S3 | Zijad (Cloudflare), agent vodi | P3.SEC.15, provjera u P3.SEC.09 | OTVORENO |
| 3 | Nema alarma na Resend kvotu/bounce stopu ni na nagli rast `rate_limited` / `spam_dropped` | CON-D2, CSP-R1 | Zijad | Uptime/alerting (P1.LAUNCH.05) i Resend dashboard upozorenje | OTVORENO |
| 4 | Email adresa se ne verifikuje (potvrda ide na neprovjerenu adresu) | CON-S1, CON-E2, LEAD-D1 | Agent | Odluka: prihvatiti za contact; za `lead` razmotriti double opt-in | OTVORENO (odluka Zijadova) |
| 5 | XSS/HTML injection u emailu zavisi od discipline u svakom novom šablonu | CON-T1 | Agent | Testovi šablona + `tests/api/pentest.test.ts` za sve tri forme (P3.SEC.11, bez nalaza); novu formu dodati u taj test | PRAĆENO |
| 6 | `/api/health` otkriva git SHA | HLT-I1 | Agent | Odluka: ostaviti (smoke test ga koristi) ili ukloniti `version` iz javnog odgovora | OTVORENO (nizak prioritet) |
| 7 | Slanje procjene emailom (`/api/estimate/email`) nije imalo kod ni testove | §7 | Agent | P2.EST.10 | RIJEŠENO (P2.EST.10) |
| 8 | Zavisnost od Turnstilea i Resenda (jedan pružalac po funkciji) | CON-D3 | – | Prihvaćeno; kontakt email je vidljiv kao rezervni kanal | PRIHVAĆENO |
| 9 | Produkcija je dostupna i na `workers.dev` adresi, mimo budućih WAF i rate limit pravila domene | [P1.QA.10](p1-qa-10-review.md) | Zijad (odluka), agent | `workers_dev: false` (PR #219); neobjavljeni URL-ovi pojedinačnih verzija ostaju, jer dijele `preview_urls` s PR previewima | RIJEŠENO |
| 10 | Kad fali obavezna tajna, `/api/contact` vraća goli 500 bez JSON-a i headera umjesto 503 | [P1.QA.10](p1-qa-10-review.md) | Agent | `envString()` i log `misconfigured` (PR #219) | RIJEŠENO |
| 11 | Limiti po IP-u su se zaobilazili rotacijom IPv6 adresa iz iste /64 mreže | [pen test](pentest-report.md), CON-S3 | Agent | `rateLimitSubject()` | RIJEŠENO (P3.SEC.11) |

## 9. Održavanje dokumenta

Ažurirati u **istom PR-u** koji:
- dodaje ili mijenja endpoint u `src/pages/api/**`,
- mijenja redoslijed ili sadržaj zaštite u `src/server/http.ts` (tech.md §9.1),
- dodaje novu treću stranu ili novi secret,
- dodaje novi email šablon (C10, CON-T1).

Dodatno: pregled prije lansiranja (P1.LAUNCH) i poslije P3.SEC.11, kad se nalazi pen testa upišu nazad u registar (§8).

## 10. Veza s ostalim sigurnosnim taskovima

| Task | Šta uzima iz ovog dokumenta |
|---|---|
| P3.SEC.08 / P3.SEC.09 | Lista endpointa i očekivano ponašanje (405/415/403/413/400/422/429); provjera `RL_FORMS` na više lokacija |
| P3.SEC.11 | Test-slučajevi iz kolona "Prijetnja": CON-T1…T5, CON-S3, CSP-T1, DL-* (kad postoji) |
| P3.SEC.15 | Rizik #2 |
| P3.SEC.17 | Rotacija `TURNSTILE_SECRET`, `RESEND_API_KEY`, `IP_HASH_SALT`, `LEAD_TOKEN_SECRET` (DL-E2) |
| P3.SEC.18 | Potvrda C13 (logovi bez PII) |
