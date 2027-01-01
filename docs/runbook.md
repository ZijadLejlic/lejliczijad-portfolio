# Runbook: lejliczijad.com

> Task: P3.DOC.03 · Datum: 2026-12-21 · Vlasnik: Zijad Lejlić · Autor: agent (Claude)
> Izvori: [tech.md §9, §10, §17, §19](../tech.md), [AGENTS.md §11, §12, §17](../AGENTS.md), [`deploy.yml`](../.github/workflows/deploy.yml), [`cloudflare.config.ts`](../cloudflare.config.ts), [secrets-rotation.md](security/secrets-rotation.md).
> Ovo je **postupak za operacije**, ne evidencija stanja: dokument ne tvrdi šta je već postavljeno u produkciji (domena, monitoring, Resend, KV). Gdje stanje zavisi od otvorenih taskova, to piše uz korak.
> Komande se pokreću iz korijena repoa, prijavljen na Cloudflare nalog koji drži Worker `lejliczijad` (`pnpm exec wrangler login`).

---

## 0. Brzi pregled: šta je puklo?

| Simptom | Idi na |
|---|---|
| Sajt ne otvara ili vraća 5xx | §3 (rollback), pa §7 |
| Zadnji deploy je crven u GitHub Actions | §2.3 |
| Posjetilac kaže da forma ne šalje | §5 |
| Forma kaže "poslano", a email ne stiže | §6 |
| Sumnja na procurjelu tajnu | [secrets-rotation.md §5](security/secrets-rotation.md) (odmah, prije svega ostalog) |
| `/api/health` ne odgovara | §7.2 |

**Ko šta smije** (AGENTS.md §12, §17): agent dijagnosticira i predlaže komande, a `wrangler rollback`, `wrangler secret put`, promjene DNS-a i Cloudflare ili Resend podešavanja radi Zijad (ili agent tek uz Zijadovo eksplicitno odobrenje u chatu za taj korak). Vrijednosti tajni se nikad ne ispisuju u chat, log ni commit.

---

## 1. Okruženja i gdje šta živi

| Okruženje | URL | Kako se mijenja |
|---|---|---|
| development | `localhost:4321` | `pnpm dev` |
| preview | `https://pr-<broj>-lejliczijad.<subdomain>.workers.dev` (`noindex`) | svaki PR, `deploy.yml` → `cf previews deploy`; briše se kad se PR zatvori |
| production | `https://lejliczijad.com` (custom domain i `www` redirect su podešeni u Cloudflare dashboardu, ne u `cloudflare.config.ts`) | push na `main` → `deploy.yml` → `build:prod` → `cf deploy` |

| Šta | Gdje |
|---|---|
| Kod, sadržaj | GitHub `ZijadLejlic/lejliczijad-portfolio` (izvor istine) |
| Statične stranice | Worker `lejliczijad` (Static Assets); Worker se izvršava samo za `/api/*` |
| Worker secreti | Cloudflare (`wrangler secret put`), vidi §4 |
| Build varijable (javne) | `PUBLIC_*` u `deploy.yml`; produkcijski Turnstile site key je repo varijabla `TURNSTILE_SITE_KEY` |
| Deploy tajne | GitHub repo secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |
| Slanje emaila | Resend (domena `lejliczijad.com`, return-path `send.`) |
| Prijem emaila | Hostinger sanduče `support@lejliczijad.com` (MX ostaje na Hostingeru) |
| DNS | Cloudflare (nakon P0.DNS); DNS plan: `docs/dns-plan.md` kad nastane |
| Logovi | Workers Logs (Cloudflare dashboard → Workers & Pages → `lejliczijad` → Logs) i `wrangler tail` |

---

## 2. Deploy

### 2.1 Normalan tok
1. PR prolazi CI (`ci.yml`, `security.yml`, `lighthouse.yml`) i `deploy.yml` (job *Preview*) komentira preview URL.
2. Merge na `main` (radi Zijad, ili agent uz odobrenje za taj PR) pokreće job *Production (cf deploy)*:
   `pnpm build:prod` (content guard) → `cf deploy --prebuilt --message "main @ <sha>"` → smoke test.
3. Smoke test provjerava: `/api/health` vraća `{ ok: true, version: <prvih 12 znakova SHA-a tog commita> }` (ponavlja provjeru do ~1 min, dok nova verzija ne odgovori), `/` odgovara, `robots.txt` linkuje sitemap, `sitemap-index.xml` je sitemap index.
4. Deploy-evi idu redom po merge-u i nikad se ne prekidaju na pola (`concurrency: deploy-production`).

### 2.2 Ručna provjera poslije deploya
```powershell
curl.exe -s https://lejliczijad.com/api/health
```
Očekivano: `{"ok":true,"version":"<sha>"}`. `version` mora biti SHA zadnjeg merge commita na `main` (`git rev-parse origin/main`).

### 2.3 Deploy pada
Pogledaj koji korak je crven (GitHub → Actions → Deploy → job *Production*):

| Korak koji pada | Uzrok | Šta uraditi |
|---|---|---|
| Build (production), poruka o `TODO(content)`, `lorem` ili `PLACEHOLDER` | Content guard (P1.ENV.18), **namjerno**: ništa se ne deploya | Nađi mjesto (`pnpm build:prod` lokalno ispiše fajl), popuni sadržaj ili ukloni. Ne zaobilaziti guard. |
| Build, `EnvInvalidVariables` ili Turnstile site key | Fali repo varijabla `TURNSTILE_SITE_KEY` ili je testni ključ (`1x…AA`, `2x…AB`) | Zijad: GitHub → Settings → Secrets and variables → Actions → Variables → `TURNSTILE_SITE_KEY` = javni site key pravog widgeta |
| Build, `PUBLIC_UMAMI_WEBSITE_ID` | ID fali ili nije UUID | Ispravi vrijednost u `deploy.yml` (javni ID, nije tajna) |
| Deploy, 401/403 ili "Authentication error" | Istekao ili preuzak `CLOUDFLARE_API_TOKEN` | [secrets-rotation.md §4.5](security/secrets-rotation.md) |
| Deploy, "Aborting the upload operation because of conflicts" | Worker je od zadnjeg deploya mijenjan u dashboardu ili preko API-ja; `cf` ne gazi tu izmjenu. Stara verzija ostaje živa | Log ispiše razliku. Izmjenu koja treba ostati prenesi u `cloudflare.config.ts` kroz PR. Ako smije nestati, Zijad odobri jedan `cf deploy --force` |
| Smoke test, `version` se ne poklapa | Deploy je stigao, ali ga je prestigao noviji (ili stariji) deploy, ili CDN još služi staro | Sačekaj minut i ponovi korak ("Re-run failed jobs"). Ako i dalje ne, `wrangler deployments list --name lejliczijad` i uporedi |
| Smoke test, ostalo | Sajt je deployan, ali je pokvaren | Odmah rollback (§3), pa dijagnoza |

"Re-run failed jobs" je siguran: deploy je idempotentan za isti commit. Ako nešto hitno treba izaći a CI ne radi, ručni `cf deploy` iz lokalnog checkouta **nije** dozvoljen kao redovan put (README: "Real deploys go through CI only"); to je izuzetak koji odobrava Zijad i radi ga on.

### 2.4 Provjera bez deploya
```powershell
pnpm build
pnpm exec cf deploy --prebuilt --dry-run
```
Provjerava bundle i bindinge, ne dira Cloudflare.

---

## 3. Rollback

Rollback vraća Worker (uključujući statične stranice, jer su dio iste verzije) na prethodnu verziju za nekoliko sekundi. **Radi se tek uz Zijadovo odobrenje** (AGENTS.md §17), osim ako Zijad sam radi.

### 3.1 Kada
- Produkcija vraća greške ili pokvarenu stranicu nakon deploya.
- Smoke test je pao nakon što je `cf deploy` već prošao.
- Ako je problem samo sadržaj (tipfeler, pogrešan link), brži je običan novi PR nego rollback.

### 3.2 Kako
Cloudflare dashboard (najmanje rizika): Workers & Pages → `lejliczijad` → **Deployments** → odaberi prethodnu verziju → **Rollback**.

Ili iz terminala:
```powershell
pnpm exec wrangler deployments list --name lejliczijad
```
```powershell
pnpm exec wrangler rollback --name lejliczijad
```
Bez argumenta vraća na prethodnu verziju; sa `<version-id>` na tačno tu (ID iz `deployments list`). Wrangler traži potvrdu i poruku (`--message "rollback: <razlog>"`). Tačne opcije provjeriti sa `pnpm exec wrangler rollback --help` pri prvom izvršenju (v. §10).

### 3.3 Poslije rollbacka (obavezno)
1. Provjeri: `/api/health` odgovara, `/` i jedna unutrašnja stranica se otvaraju, forma radi (§5, korak 1). `version` u `/api/health` će sada biti **stariji** SHA; to je očekivano.
2. **`main` i dalje sadrži loš commit.** Sljedeći merge ponovo deploya loše stanje. Odmah otvori revert PR (`git revert <sha>`, grana `fix/...`) ili ispravku, i merge-uj ga čim je CI zelen.
3. Zapiši šta se desilo: kratka bilješka u PR-u revertа (uzrok, trajanje, kako je otkriveno).
4. Ako je uzrok rupa u procesu (test koji je fali, provjera u CI-u), otvori task.

### 3.4 Ograničenja rollbacka
- Ne vraća **DNS**, **Resend** ni Cloudflare podešavanja (Turnstile, rate limit namespace); to se mijenja ručno.
- Promjena secreta ili bindinga je zasebna promjena, ne dio verzije koda. Ako je problem nastao nakon `wrangler secret put`, rollback koda neće pomoći: vrati staru vrijednost secreta (§4).
- Preview okruženja se ne vraćaju; PR se ponovo gradi novim pushom.

---

## 4. Tajne

Potpun postupak (inventar, kad se rotira, redoslijed po tajni, provjera, evidencija) je u **[secrets-rotation.md](security/secrets-rotation.md)**. Ovdje samo ono što treba u hitnom slučaju.

| Tajna | Gdje | Postavlja |
|---|---|---|
| `TURNSTILE_SECRET`, `RESEND_API_KEY`, `LEAD_TOKEN_SECRET`, `IP_HASH_SALT`, `ESTIMATE_PRICING` | Worker secret | Zijad |
| `CLOUDFLARE_API_TOKEN` | GitHub repo secret | Zijad |
| `TURNSTILE_SITE_KEY` (javni ključ) | GitHub repo **variable** | Zijad |

Koja imena su postavljena (vrijednosti se ne vide):
```powershell
pnpm exec wrangler secret list --name lejliczijad
```

Postavljanje (komanda sama traži vrijednost, ne piše je u argumente):
```powershell
pnpm exec wrangler secret put RESEND_API_KEY --name lejliczijad
```

Pravila:
- Vrijednost nikad ne ide u chat, commit, issue, PR, screenshot ni log; agent je nikad ne vidi.
- `/api/contact` i `/api/csp-report` čitaju secrete iz Worker `env` (`envString()`, tech.md §9.7). Ako neki fali, ruta koja ga koristi vraća 503 `internal_error`. Prvo provjeri `wrangler secret list`.
- Preview ima vlastite secrete (`wrangler preview secret put`), nezavisne od produkcije.
- Procurila tajna: **prvo opozovi u izvornom servisu**, pa izdaj novu ([secrets-rotation.md §5](security/secrets-rotation.md)). Prepisivanje git historije nije zamjena za rotaciju.

---

## 5. Forma ne radi

Odnosi se na `POST /api/contact` (isti pipeline imaju `/api/lead` i `/api/estimate/email`, tech.md §9.1; `/api/estimate` samo računa, §9.3).

### 5.1 Brza provjera
1. Pošalji testnu poruku sa sajta (vlastiti email). Otvori DevTools → Network → `contact` i zapiši **HTTP status** i `error.code` iz odgovora.
2. Paralelno pokreni log:
   ```powershell
   pnpm exec wrangler tail lejliczijad --format pretty
   ```
   Događaji su JSON linije (nivo `warn`), bez ličnih podataka (tabela u §7.1).
3. `GET /api/health` mora vratiti `{ ok: true }` (§7.2).

### 5.2 Status → uzrok → šta uraditi

| Status / `error.code` | Šta posjetilac vidi | Uzrok | Šta uraditi |
|---|---|---|---|
| Widget se ne pojavi, poruka s emailom | Poruka da se provjera nije učitala | Turnstile skripta blokirana (adblock, mreža, CSP) | Provjeri CSP izvještaje (`csp_violation` u logu) i `challenges.cloudflare.com` u CSP-u (`scripts/security/csp.ts`); posjetiocu preporuči direktan email |
| 400 `captcha_failed` | Greška provjere | Token istekao ili već iskorišten; ili site key i secret nisu iz istog widgeta; ili hostname/action ne odgovaraju (server traži hostname iz dozvoljenih origina i `action: contact`) | Cloudflare → Turnstile → widget: u listi hostnameova mora biti `lejliczijad.com`; provjeri da je `TURNSTILE_SITE_KEY` (GitHub) par secreta `TURNSTILE_SECRET` (Worker). Ako su različiti, ispravi pa ponovo deployaj (site key ulazi u build) |
| 503 `internal_error` | "Please email me directly" | Jedno od: `TURNSTILE_SECRET` prazan ili nevažeći; siteverify nedostupan; `IP_HASH_SALT` fali ili ima manje od 32 znaka; binding `RL_FORMS` fali; `RESEND_API_KEY`, `MAIL_FROM` ili `CONTACT_TO` fali (tada se Resend ni ne zove) | `wrangler secret list` (§4); `cloudflare.config.ts` ima `RL_FORMS` i vars; ako je siteverify privremeno nedostupan, sačekaj i provjeri status Cloudflarea |
| 500 `internal_error` | Opća greška | Neuhvaćena greška (`unhandled_error`, samo ime klase greške). Secret koji fali daje 503, ne 500 | Log `unhandled_error` |
| 502 `delivery_failed` | "Your message could not be sent. Please email me directly." | Resend je odbio ili je nedostupan | Idi na §6, korak 4 (`email_failed`) |
| 429 `rate_limited` | Pričekaj | Više od 5 zahtjeva u 60 s po IP-u. Normalno ponašanje; `Retry-After: 60`. Dnevni limit (20/dan) je isključen dok P1.CONT.14 nije gotov | Nije greška. Ako se desi stvarnim posjetiocima: provjeri `rate_limited` u logu (ima samo dnevni hash IP-a) |
| 403 `forbidden` | Greška | `Origin` nije `https://lejliczijad.com` (npr. `www.`, `http://`, ili workers.dev adresa na produkciji; produkcija prihvata samo `site.url`) | Provjeri `www` → apex redirect i da se forma ne otvara s workers.dev hosta. Preview prihvata svoj workers.dev origin |
| 413, 415, 422, 400 `invalid_json` | Poruka uz polje ili opća greška | Tijelo > 16 KB, pogrešan Content-Type, nevažeći unos ili bug u klijentu | 422 je normalna validacija. 413/415/400 kod običnih posjetilaca znače bug u formi: otvori task, priloži `error.code` |
| **200, a email ne stiže** | "Thanks" | Tihi drop: honeypot popunjen ili `elapsedMs < 3000` (`spam_dropped`), ili problem s emailom (§6) | `wrangler tail` → traži `spam_dropped` s `reason: honeypot` ili `too_fast`. Autofill ili vrlo brzo popunjavanje mogu pasti kao `too_fast`; ako se ponavlja kod pravih ljudi, otvori task (ne mijenjati prag bez Zijada) |

### 5.3 Ako ništa od toga ne objašnjava
1. Provjeri zadnji deploy (Actions) i uporedi vrijeme prvog izvještaja o grešci s vremenom deploya. Poklapanje znači rollback (§3).
2. Provjeri da li je netko mijenjao Cloudflare (Turnstile, rate limiting) ili Resend: Cloudflare audit log, Resend dashboard.
3. Reproduciraj lokalno: `pnpm build`, `.dev.vars` iz `.dev.vars.example`, `pnpm preview`. Lokalno Turnstile test secret uvijek prolazi, pa se lokalno ne može reproducirati `captcha_failed` iz produkcije.
4. Privremeno rješenje za posjetioce: sajt već nudi `support@lejliczijad.com` kao direktan kontakt; ostavi ga vidljivim dok se forma ne popravi.

---

## 6. Email ne stiže

Lanac: **forma → Worker → Resend → Hostinger sanduče `support@`** (obavijest Zijadu), te **Resend → posjetilac** (auto-reply). Cilj je naći u kojoj karici se prekida.

### 6.1 Korak po korak
1. **Da li je forma vratila 200?** Ako nije, to je problem forme (§5). Ako je 200, nastavi.
2. **Nije li tihi drop?** `spam_dropped` u logu za to vrijeme znači da email nikad nije ni poslan (§5.2, zadnji red).
3. **Je li Resend primio zahtjev?** Resend dashboard → Emails. Traži poruku po vremenu i primaocu (`support@lejliczijad.com`).
   - **Nema je:** Worker nije stigao do Resenda; idi na korak 4.
   - **Ima je, status "Delivered":** Resend je isporučio; problem je na prijemu, korak 5.
   - **"Bounced", "Complained" ili "Suppressed":** primalac ili domena odbija; pročitaj razlog u detaljima, korak 5 i 6.
4. **`email_failed` u logu** (`wrangler tail` ili Workers Logs). Polja: `endpoint`, `template`, `reason`, `status`, `code`.

   | `reason` | Značenje | Šta uraditi |
   |---|---|---|
   | `misconfigured` | Fali `RESEND_API_KEY`, `MAIL_FROM` ili `CONTACT_TO`; Resend nije ni pozvan (forma vraća 503) | `wrangler secret list`; vars u `cloudflare.config.ts` |
   | `rejected` | Resend je trajno odbio: 401/403 (ključ nevažeći ili domena nije verifikovana), 422 (loš zahtjev), 429 s kvotom (`daily_quota_exceeded` ili `monthly_quota_exceeded`) | `code` kaže tačno. Ključ: [secrets-rotation.md §4.2](security/secrets-rotation.md). Domena: korak 6. Kvota: Resend dashboard → Usage; sačekaj reset ili nadogradi plan (Zijad) |
   | `unavailable` | Mreža, timeout ili 5xx nakon jednog ponavljanja | Resend status stranica; ponovi test kasnije. Poruka koju je posjetilac pokušao poslati nije sačuvana nigdje (nema baze), pa treba tražiti da ponovi |

5. **Resend kaže "Delivered", a u sandučetu je nema.** Provjeri redom:
   - spam/junk folder u Hostinger webmailu i u klijentu koji čita `support@`;
   - da li je sanduče puno ili suspendovano (Hostinger panel → Emails);
   - da li radi dolazna pošta uopće: pošalji iz Gmaila na `support@` (P0.DNS.05 test);
   - da li MX zapisi pokazuju na Hostinger (Cloudflare → DNS; MX mora biti "DNS only").
6. **Autentikacija domene** (uzrok spama ili odbijanja). Provjeri u Cloudflare DNS i Resend dashboardu (Domains → `lejliczijad.com` mora biti "Verified"):
   - `resend._domainkey` (DKIM) i `send` (MX + TXT, return-path) postoje i poklapaju se s vrijednostima iz Resenda;
   - SPF na `@`: **jedan** `v=spf1` zapis koji uključuje Hostinger (i Resend ako ga Resend traži na rootu), do 10 DNS lookupa;
   - DMARC `_dmarc` postoji (`p=none` s `rua`, kasnije strože, P3.SEC.20);
   - test: pošalji poruku na adresu s mail-tester.com; cilj ≥ 9/10 (tech.md §10).
   Dok P0.DNS zadaci nisu gotovi, domena u Resendu nije verifikovana i slanje će davati `rejected`.

### 6.2 Auto-reply posjetiocu ne stiže
Ovo je **zaseban, nesmetan kvar**: obavijest Zijadu može stići, a auto-reply ne.
- Auto-reply se šalje tek nakon uspješne obavijesti, i samo na adresu koja prođe `safeReplyTo()` (jedna gola ASCII adresa). Adrese s imenom, zarezom ili ne-ASCII znakovima ne dobijaju ga, i to nije greška.
- Njegov pad se samo loguje (`email_failed` s `template: contact-autoreply`), a posjetilac i dalje dobija 200, jer je poruka stigla (ponovni pokušaj bi duplirao obavijest).
- Najčešći razlog u praksi je spam folder primaoca; provjeri status u Resend dashboardu.
- Auto-reply ne sadrži ništa što je posjetilac upisao (namjerno, zaštita od zloupotrebe), pa se po njemu ne može provjeriti sadržaj forme.

### 6.3 Ako treba odgovoriti na poruku koja nije stigla
Poruke se ne čuvaju (nema baze, ADR-003). Ako se utvrdi prekid, napiši posjetiocu preko drugog kanala ako je poznat; inače javi na sajtu (ako je pad dug) da koriste `support@lejliczijad.com` ili Cal.com intro poziv.

---

## 7. Monitoring i logovi

### 7.1 Događaji u Workers Logs
Svi su JSON, nivo `warn`, **bez ličnih podataka** (bez emaila, imena, poruke, tokena; IP samo kao dnevni hash). Pregled sedmično (tech.md §19).

| `event` | Značenje | Pažnja kad |
|---|---|---|
| `spam_dropped` | Honeypot ili prebrzo slanje (`reason`) | Skok broja = bot talas (normalno), ili pravi ljudi (autofill) |
| `rate_limited` | Pogođen limit (`scope`: `minute` ili `daily`) | Stalno za više različitih hashova |
| `rate_limit_error` | Binding za limit je bacio grešku, zahtjev je propušten (fail open) | Svaka pojava: provjeri Cloudflare |
| `misconfigured` | Fali tajna ili binding (`step`: `rate_limit` = `IP_HASH_SALT` ili `RL_FORMS`, `turnstile` = `TURNSTILE_SECRET`, `guide_link` = `LEAD_TOKEN_SECRET` ili `GUIDES` bucket, `guide_file` = PDF nije u bucketu; `pricing` = `ESTIMATE_PRICING` fali ili nije ispravan JSON; za `guide-download` je `rate_limit` = `RL_DOWNLOAD`, a za `estimate` `RL_ESTIMATE`; `estimate-email` je slanje procjene i koristi `RL_FORMS`); ruta vraća 503 | Svaka pojava, `wrangler secret list` |
| `email_failed` | Slanje nije uspjelo (`template`, `reason`, `status`, `code`) | Svaka pojava, §6 |
| `unhandled_error` | Neuhvaćena greška (samo `name`) | Svaka pojava |
| `csp_violation` | CSP izvještaj iz browsera | Novi izvor ili direktiva poslije deploya |

Uživo: `pnpm exec wrangler tail lejliczijad --format pretty`. Historija: Cloudflare dashboard → Workers & Pages → `lejliczijad` → Logs (uključeno, 100 % sampling).

### 7.2 Uptime
- `GET /api/health` → `{ ok: true, version }` (`Cache-Control: no-store`). Ako ne odgovara: sajt statika i dalje radi (ne ide kroz Worker), ali forme ne rade. Provjeri zadnji deploy (§2.3), pa rollback (§3).
- Statika (`/`) pada samo kad Cloudflare ima problem ili DNS nije u redu: Cloudflare status stranica, DNS zapisi (Worker custom domain `lejliczijad.com`, `www` → 301 na apex).
- Uptime alarm (P1.LAUNCH.05): UptimeRobot, besplatni plan, provjera svakih 5 min, alarm na email UptimeRobot naloga. Dva monitora: `lejliczijad.com` (HTTP) i `/api/health` (Keyword: incident kad `"ok":true` **ne** postoji). Za probni alarm privremeno upisati nepostojeću ključnu riječ u drugi monitor, sačekati Down email, pa vratiti `"ok":true`. Prije namjernog gašenja sajta ili API-ja monitore pauzirati (**Pause**).

---

## 8. Ostali incidenti

| Situacija | Postupak |
|---|---|
| CI pada na `main` | Stani s novim radom, javi Zijadu, predloži revert PR (AGENTS.md §17) |
| Slučajno commitovana tajna | Odmah javi Zijadu; tajna se rotira ([secrets-rotation.md §5](security/secrets-rotation.md)) |
| DNS ili SSL greška | Cloudflare → DNS i SSL/TLS. Ne mijenjati zapise bez backupa (`docs/dns-backup.md` i `docs/dns-plan.md`, tech.md §18; nastaju u P0.DNS). MX ostaje na Hostingeru |
| Sumnjiv promet ili napad | Cloudflare → Security → Events; privremeno pooštri pravila (Zijad). Ne gasi sigurnosne provjere u CI-u |
| Preview ne radi | Ne utiče na produkciju. Provjeri korak *Check Cloudflare secrets* u Deploy workflowu i [README → Deploy](../README.md) |
| Ranjivost | Prijavi odmah, odvojeno od taska, s procjenom težine (AGENTS.md §11) |

---

## 9. Korisne komande

| Šta | Komanda |
|---|---|
| Zadnji deployi i verzije | `pnpm exec wrangler deployments list --name lejliczijad` |
| Rollback | `pnpm exec wrangler rollback --name lejliczijad` (§3) |
| Imena secreta | `pnpm exec wrangler secret list --name lejliczijad` |
| Log uživo | `pnpm exec wrangler tail lejliczijad --format pretty` |
| Provjera bundlea bez deploya | `pnpm build` zatim `pnpm exec cf deploy --prebuilt --dry-run` |
| Lokalni Worker | `pnpm preview` (nad buildom; `.dev.vars` mora postojati **prije** builda) |
| Health | `curl.exe -s https://lejliczijad.com/api/health` |

---

## 10. Šta ovaj dokument nije provjerio

Dokument je pisan iz koda, workflowa i tech.md; nijedan korak nije izvršen na produkciji.
- **Rollback:** ponašanje `wrangler rollback` (zastavice, potvrda, tretman secreta i bindinga pri vraćanju) nije izvršeno ni provjereno u Cloudflare dokumentaciji u ovom tasku. Prije prvog stvarnog rollbacka pročitati `pnpm exec wrangler rollback --help` i [Cloudflare Workers rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/), te po potrebi ispraviti §3.
- **Dashboard putanje** (nazivi menija u Cloudflareu, Resendu, Hostingeru) mogu se promijeniti.
- **Stanje produkcije:** domena i produkcijske tajne su postavljene 2026-12-24 (P1.LAUNCH.01 i .02), uptime alarm 2026-12-25 (P1.LAUNCH.05); dnevni KV limit po IP-u je uključen 2026-12-26 (P1.CONT.14).
- **Rollback i forma su vježbani samo kroz kod i testove**, ne kroz stvarni incident. Poslije prvog stvarnog incidenta ažurirati ovaj dokument.

### Pretpostavke (potvrditi ili promijeniti)
- Uptime alarm ide na email UptimeRobot naloga (§7.2).
- Agent ne pokreće `wrangler rollback` sam: samo uz Zijadovo odobrenje u chatu (AGENTS.md §17).
