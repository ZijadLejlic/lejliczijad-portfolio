# Rotacija tajni

> Task: P3.SEC.17 · Datum: 2026-12-15 · Vlasnik: Zijad Lejlić · Autor: agent (Claude)
> Izvori: [tech.md §9.7](../../tech.md#97-env-varijable-i-bindingi), [§13](../../tech.md#13-sigurnost), [AGENTS.md §11, §17](../../AGENTS.md), `.github/workflows/deploy.yml`, `.dev.vars.example`.
> Ovo je **postupak**, ne evidencija stanja: dokument ne tvrdi koje su tajne već postavljene u produkciji. Tajne postavlja i rotira isključivo Zijad; agent nikad ne vidi vrijednosti (AGENTS.md §11, §12).

---

## 1. Inventar tajni

| Tajna | Gdje živi | Čemu služi | Ko je izdaje | Šta pukne dok se ne zamijeni |
|---|---|---|---|---|
| `TURNSTILE_SECRET` | Worker secret | `siteverify` poziv na `/api/contact` | Cloudflare → Turnstile → widget | Sve forme vraćaju 503 `internal_error` (fail closed) |
| `RESEND_API_KEY` | Worker secret | Slanje emailova (sending access, jedna domena) | Resend → API Keys | Forma prođe validaciju, a slanje vrati 502 `delivery_failed` |
| `LEAD_TOKEN_SECRET` | Worker secret | HMAC potpis download tokena | Zijad, nasumično (§3) | `/api/lead` vraća 503 (fail closed); poslije zamjene raniji linkovi ne rade |
| `IP_HASH_SALT` | Worker secret | Hash IP adrese za rate limit i logove | Zijad, nasumično (§3) | Rute koje ga koriste vraćaju 503 (fail closed) |
| `ESTIMATE_PRICING` | Worker secret | Cjenovnik kalkulatora (JSON, ADR-025) | Zijad, iz privatnog `content/intake/pricing.json` | `/api/estimate` i `/api/estimate/email` vraćaju 503 (fail closed); ostatak sajta radi |
| `CLOUDFLARE_API_TOKEN` | GitHub repository secret | `cf deploy` iz CI-a | Cloudflare → My Profile → API Tokens | Deploy i preview padaju na koraku "Check Cloudflare secrets" |

Nisu tajne (ne rotiraju se): `CLOUDFLARE_ACCOUNT_ID`, `PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_UMAMI_WEBSITE_ID` i sve `PUBLIC_*` varijable, bindingi `RL_*`, `CONTACT_TO`, `MAIL_FROM`.

Nalozi (GitHub, Cloudflare, Resend, Cal.com, Hostinger) imaju lozinke i 2FA, što pokriva P3.SEC.16, a ne ovaj dokument. Lozinka naloga se mijenja po istom pravilu kao tajna: odmah pri sumnji na kompromitaciju.

Preview okruženje ima **vlastite** secrete (README, "Deploy"): rotacija produkcije ih ne dira, i obrnuto. Svaki korak ispod koji kaže "Worker" važi i za preview, uz njegovu komandu (§4.5).

---

## 2. Kad se rotira

| Okidač | Rok | Obim |
|---|---|---|
| Tajna je ušla u git, log, chat, screenshot ili tuđi email | **Odmah** (AGENTS.md §17: prepisivanje historije nije dovoljno) | Samo ta tajna, uz §5 |
| Gitleaks (pre-commit ili CI) prijavi nalaz | Odmah, isto | Samo ta tajna |
| Gubitak ili krađa uređaja na kojem su tajne bile | Odmah | Sve tajne s tog uređaja, plus sesije naloga |
| Neko s pristupom (saradnik, agent, alat) više ne smije imati pristup | U roku od 24 h | Sve tajne kojima je imao pristup |
| Sumnjiv promet u Resendu ili Cloudflareu | Odmah | `RESEND_API_KEY`, `CLOUDFLARE_API_TOKEN` |
| Planirano | Prijedlog: jednom godišnje, prvi put 12 mjeseci nakon prvog postavljanja | Sve iz §1 |

Godišnji ritam je prijedlog, ne odluka iz dnevnika odluka: Zijad potvrđuje ili mijenja. Kad se potvrdi, zapisati ga u §7.

---

## 3. Pravila za sve rotacije

1. **Vrijednost nikad ne ide u chat, commit, issue, PR, screenshot ni shell historiju.** `wrangler secret put <IME>` sam traži vrijednost i ne upisuje je u argumente; ne koristiti `echo vrijednost | wrangler …` na dijeljenom računaru.
2. **Prvo nova, pa gašenje stare** (gdje servis to dozvoljava): nova se postavi i provjeri, tek onda se stara opoziva. Izuzetak je kompromitacija: stara se opoziva odmah, a kratki prekid je prihvatljiv.
3. **Nasumične vrijednosti** (`LEAD_TOKEN_SECRET`, `IP_HASH_SALT`): 32 slučajna bajta, base64. PowerShell, s kopiranjem u clipboard umjesto ispisa:

   ```powershell
   $b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b) | Set-Clipboard
   ```

   (macOS/Linux/Git Bash: `openssl rand -base64 32`.) Zalijepiti u prompt komande iz §4, zatim isprazniti clipboard.
4. **Poredak:** prvo produkcija i provjera, pa preview. Ne rotirati više tajni odjednom, osim pri kompromitaciji, da se greška može pripisati jednoj promjeni.
5. **Provjera poslije svake rotacije** je obavezna (§4, korak "Provjeri"). Rotacija bez provjere nije gotova.
6. Rotaciju bilježi Zijad u tabelu §7: datum, ime tajne, razlog. **Bez vrijednosti.**

---

## 4. Postupak po tajni

U svim komandama `wrangler` se pokreće iz korijena repoa (`pnpm exec wrangler …`), prijavljen na Cloudflare nalog koji drži Worker `lejliczijad`.

### 4.1 `TURNSTILE_SECRET`

1. Cloudflare dashboard → Turnstile → widget sajta → rotiraj secret key. Provjeriti u [Cloudflare dokumentaciji](https://developers.cloudflare.com/turnstile/) da li stari ključ ostaje važeći tokom prelaznog perioda i kako se on bira (ne pretpostavljati).
2. Postaviti novi: `pnpm exec wrangler secret put TURNSTILE_SECRET --name lejliczijad`
3. **Provjeri:** poslati testnu poruku kroz formu na produkciji (na vlastiti `CONTACT_TO`). Mora stići email i odgovor mora biti 200. U logu ne smije biti događaja `captcha_failed` ni 503 koji nastaju zbog siteverify greške.
4. Site key (`PUBLIC_TURNSTILE_SITE_KEY`) se ne mijenja rotacijom secreta.

### 4.2 `RESEND_API_KEY`

1. Resend → API Keys → novi ključ, **Sending access**, ograničen na domenu `lejliczijad.com`. Ne davati Full access.
2. `pnpm exec wrangler secret put RESEND_API_KEY --name lejliczijad`
3. **Provjeri:** testna poruka kroz formu; stižu oba emaila (obavijest i auto-reply), Resend dashboard ih prikazuje kao isporučene preko **novog** ključa.
4. Tek tada obrisati stari ključ u Resendu. Kod kompromitacije obrnuto: obrisati stari prvi.

### 4.3 `LEAD_TOKEN_SECRET`

Tokeni nemaju oznaku verzije ključa (tech.md §9.5: `payload.HMAC`, istek ≤ 7 dana), pa **svaka rotacija poništava sve već poslate linkove za vodič.** To je prihvatljivo jer linkovi ionako žive najviše 7 dana.

1. Generisati vrijednost (§3, tačka 3).
2. `pnpm exec wrangler secret put LEAD_TOKEN_SECRET --name lejliczijad`
3. **Provjeri:** zatražiti vodič kroz formu, otvoriti novi link (PDF se preuzima); zatim potvrditi da je link izdat prije rotacije odbijen s generičkom greškom, bez stack tracea.
4. Planirana rotacija: zakazati je izvan 7 dana poslije većeg slanja vodiča, ili prihvatiti da primaoci s ranijim linkom traže novi. Kod kompromitacije rotirati odmah.
5. Ako poništavanje linkova postane problem, rješenje je prihvatanje dva ključa pri provjeri (novi i prethodni, samo ≤ 7 dana). To je promjena koda i zaseban task; ovdje se ne radi (AGENTS.md §0, pravilo 2).

Tajna mora biti postavljena prije nego što se veže `GUIDES` bucket (tech.md §9.5); do tada `/api/lead` i `/api/guide/download` vraćaju 503, a linkovi se ne šalju.

### 4.4 `IP_HASH_SALT`

IP se hashira kao `sha256(ip + IP_HASH_SALT + YYYY-MM-DD)` (tech.md §13), pa se vrijednost ionako "okreće" svaki dan. Rotacija soli ima samo dvije posljedice: ključevi rate limita se mijenjaju (brojači kreću ispočetka) i hashevi u logovima prije i poslije se ne mogu povezati. Prekida nema.

1. Generisati vrijednost (§3, tačka 3).
2. `pnpm exec wrangler secret put IP_HASH_SALT --name lejliczijad`
3. **Provjeri:** `GET https://lejliczijad.com/api/health` vraća `{ ok: true, … }`, a slanje forme radi. Ako `/api/csp-report` vrati 503, sol nije stigla do Workera.

### 4.5 `CLOUDFLARE_API_TOKEN` (GitHub secret)

Token smije imati samo ono što `deploy.yml` traži: **Account → Workers Scripts: Edit** i **Account → Account Settings: Read**, za jedan nalog (P3.SEC.16). Svaka šira prava su nalaz.

1. Cloudflare → My Profile → API Tokens → novi token s gornjim pravima (ili "Roll" postojećeg). Po mogućnosti postaviti istek tokena.
2. GitHub → repo → Settings → Secrets and variables → Actions → ažurirati `CLOUDFLARE_API_TOKEN`.
3. **Provjeri:** pokrenuti ponovo zadnji uspješan workflow Deploy (ili otvoriti sitan PR i pustiti preview deploy). Korak "Check Cloudflare secrets" i `cf deploy` moraju proći.
4. Tek tada obrisati stari token u Cloudflareu (kod kompromitacije prije koraka 2).
5. Isto za `CLOUDFLARE_ACCOUNT_ID` nije potrebno: nije tajna.

### 4.6 Preview okruženje

Isti koraci kao 4.1–4.4, ali s komandom za preview secrete iz README-a (`wrangler preview secret put <IME>`). Preview koristi Turnstile **test** secret koji uvijek prolazi (tech.md §9.7), pa se `TURNSTILE_SECRET` tamo ne rotira. Tačnu sintaksu provjeriti uz `pnpm exec wrangler preview secret --help` pri prvom izvršenju, jer je komanda novija od ostalih.

### 4.7 Lokalno (`.dev.vars`, `.env`)

Lokalne vrijednosti su test vrijednosti (Turnstile test secret, nasumični lokalni ključevi) i ne rotiraju se po rasporedu. Ako je u `.dev.vars` ikad stajao **pravi** produkcijski ključ, tretirati ga kao kompromitovan i rotirati po §4.

### 4.8 `ESTIMATE_PRICING`

Nije nasumična vrijednost, nego cjenovnik: mijenja se kad se promijene cijene, a vrijednost dolazi iz fajla, pa ne ulazi u shell historiju. Komande se pokreću u PowerShellu iz korijena repoa.

1. Produkcija:
   ```powershell
   Get-Content content/intake/pricing.json -Raw | pnpm exec wrangler secret put ESTIMATE_PRICING --name lejliczijad
   ```
2. Svi **novi** previewi (osnovna konfiguracija; postojeći se ne mijenjaju). Preview treba i svoj `IP_HASH_SALT`:
   ```powershell
   Get-Content content/intake/pricing.json -Raw | pnpm exec wrangler preview base-config secret put ESTIMATE_PRICING --worker-name lejliczijad
   ```
3. Jedan postojeći preview: `wrangler preview secret put ESTIMATE_PRICING --worker-name lejliczijad --name pr-<broj>`, uz isti `Get-Content` ispred.
4. **Provjeri:** kalkulator na `/estimate` pokazuje raspon. Poruka "could not be loaded" i log `misconfigured` (`step: pricing`) znače da vrijednost fali ili nije ispravan JSON.

Curenje znači da je satnica javna: opoziva se samo promjenom cijena, pa o tome odlučuje Zijad.

---

## 5. Kompromitacija: redoslijed

Cilj je da stari ključ prestane važiti što prije, pa se ne čeka na provjeru.

1. **Opozvati** kompromitovanu tajnu u izvornom servisu (Resend, Cloudflare, GitHub). Ne čekati novu.
2. Izdati novu i postaviti je (§4).
3. Provjeriti rad (§4, "Provjeri").
4. Pregledati zloupotrebu: Resend dashboard (poslani emailovi koje nismo poslali), Cloudflare audit log (promjene Workera, DNS-a, tokena), GitHub audit log i Actions run-ove. Ako postoji trag zloupotrebe, javiti Zijadu odvojeno od taska, s procjenom težine (AGENTS.md §11).
5. Ako je tajna u git historiji: rotacija je obavezna i dovoljna; prepisivanje historije nije zamjena (AGENTS.md §17), a dijeljene grane se ne prepisuju (§12).
6. Zapisati incident u §7 (šta, kada, kako otkriveno, šta urađeno) i uzrok. Ako je uzrok rupa u procesu, otvoriti task.

---

## 6. Provjera da rotacija nije slomila produkciju

| Provjera | Kako | Očekivano |
|---|---|---|
| Worker živ | `GET https://lejliczijad.com/api/health` | `{ ok: true, version }` |
| Imena secreta postavljena | `pnpm exec wrangler secret list --name lejliczijad` | Sva potrebna imena (vrijednosti se ne prikazuju) |
| Forma radi | Poruka iz produkcije na vlastiti `CONTACT_TO` | Stižu obavijest i auto-reply |
| Deploy radi | Ponovno pokretanje Deploy workflowa | Zelen |
| Bez curenja | Logovi Workera nakon rotacije | Nema vrijednosti tajni, IP-a ni emailova (P3.SEC.18) |

---

## 7. Evidencija rotacija

Vodi Zijad. Samo datum, ime i razlog; **nikad vrijednost, ni djelimično.**

| Datum | Tajna | Razlog (planirano / incident) | Provjereno (§6) |
|---|---|---|---|
| – | – | – | – |

Dogovoreni ritam planirane rotacije: nije još potvrđen (§2).

---

## 8. Otvorena pitanja za Zijada

- Potvrditi ili promijeniti ritam planirane rotacije (prijedlog: jednom godišnje).
- Da li želi da se u zaseban task uvede prihvatanje dva `LEAD_TOKEN_SECRET` ključa pri provjeri (§4.3, tačka 5)? Preporuka: ne dok ima malo poslanih vodiča.
