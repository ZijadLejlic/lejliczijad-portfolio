# Plan migracije DNS-a na Cloudflare (P0.DNS.02)

> Status: **odobren (Zijad, 2026-12-23).** Polazno stanje: [dns-backup.md](dns-backup.md) (2026-12-22); javni DNS je 2026-12-23 i dalje isti.
> Cilj: prebaciti nameservere na Cloudflare tako da `support@lejliczijad.com` ne primijeti razliku.

## 1. Princip

Prvo **preslikati, pa mijenjati**. Na dan migracije Cloudflare zona sadrži tačno ono što sadrži Hostinger zona: istih 11 zapisa, iste vrijednosti, sve **DNS only** (sivi oblak). Pošto oba para nameservera daju iste odgovore, sporo širenje promjene ne pravi prekid. Sve novo (Resend, DMARC izvještaji, Google, CAA, DNSSEC) dodaje se tek nakon što email test prođe.

## 2. Zapisi koji idu u Cloudflare (P0.DNS.03)

| # | Tip | Ime | Vrijednost | Prioritet | Proxy | TTL |
|---|---|---|---|---|---|---|
| 1 | A | `@` | `2.57.91.91` | – | DNS only | Auto |
| 2 | CNAME | `www` | `lejliczijad.com` | – | DNS only | Auto |
| 3 | MX | `@` | `mx1.hostinger.com` | 5 | DNS only | Auto |
| 4 | MX | `@` | `mx2.hostinger.com` | 10 | DNS only | Auto |
| 5 | TXT | `@` | `v=spf1 include:_spf.mail.hostinger.com ~all` | – | – | Auto |
| 6 | TXT | `_dmarc` | `v=DMARC1; p=none` | – | – | Auto |
| 7 | CNAME | `hostingermail-a._domainkey` | `hostingermail-a.dkim.mail.hostinger.com` | – | **DNS only** | Auto |
| 8 | CNAME | `hostingermail-b._domainkey` | `hostingermail-b.dkim.mail.hostinger.com` | – | **DNS only** | Auto |
| 9 | CNAME | `hostingermail-c._domainkey` | `hostingermail-c.dkim.mail.hostinger.com` | – | **DNS only** | Auto |
| 10 | CNAME | `autodiscover` | `autodiscover.mail.hostinger.com` | – | **DNS only** | Auto |
| 11 | CNAME | `autoconfig` | `autoconfig.mail.hostinger.com` | – | **DNS only** | Auto |

Vrijednosti za email (3–5, 7–9) slažu se s [Hostingerovim uputama za vanjski DNS](https://www.hostinger.com/support/8671319-set-up-a-domain-for-hostinger-email-manually/).

**Zamke pri uvozu:**

- Cloudflare automatsko skeniranje **ne garantuje** sve zapise; posebno može promašiti DKIM s neuobičajenim imenom ([dokumentacija](https://developers.cloudflare.com/dns/zone-setups/reference/dns-quick-scan/)). Provjeriti svih 11 redova, ručno dodati što fali.
- A i CNAME zapisi mogu biti uvezeni kao **Proxied** (narandžasti oblak). Sve prebaciti na DNS only. Proxy na DKIM ili autodiscover CNAME-u kvari email.
- Obrisati sve što je skeniranje dodalo a nije u tabeli (ili prvo javiti agentu).

**Ne uključivati** pri dodavanju domene i poslije:

- **Email Routing** (zamjenjuje Hostinger MX zapise).
- **Email Address Obfuscation** i **Rocket Loader** (ubacuju skripte koje CSP sajta blokira).
- **Managed robots.txt / blokiranje AI botova** (sajt ima svoj `robots.txt`).

## 3. Redoslijed

| Korak | Ko | Šta | Uslov za sljedeći |
|---|---|---|---|
| 1 | Z | Cloudflare → Add domain → `lejliczijad.com` → Free; uvesti i ispraviti zapise po §2 | 11 zapisa, svi DNS only |
| 2 | A | Uporediti Cloudflare nameservere s backupom (§4) prije prebacivanja | Nema razlike |
| 3 | Z | Hostinger → Domains → Nameservers → upisati dva Cloudflare nameservera (P0.DNS.04) | Cloudflare status "Active" (do 24 h, ponekad do 48 h) |
| 4 | Z | Email test u oba smjera, Gmail ↔ `support@` (P0.DNS.05); u Gmailu "Show original": SPF, DKIM i DMARC = PASS | Sve PASS |
| 5 | A+Z | Zapisi iz §5 | – |

Prije koraka 3: DNSSEC je isključen (nema DS zapisa), pa ga ne treba gasiti. Preporučen termin je radni dan ujutro, kad Zijad može odmah testirati email.

**Hostinger DNS zonu ne brisati** ni mijenjati; ona je rezerva za povratak.

## 4. Provjera prije prebacivanja

Cloudflare pri dodavanju domene dodijeli dva nameservera (`<ime>.ns.cloudflare.com`). Pitati ih direktno, npr.:

```powershell
foreach ($q in "@ A","@ MX","@ TXT","www CNAME","_dmarc TXT","hostingermail-a._domainkey CNAME","hostingermail-b._domainkey CNAME","hostingermail-c._domainkey CNAME","autodiscover CNAME","autoconfig CNAME") { $n,$t = $q -split " "; $h = if ($n -eq "@") { "lejliczijad.com" } else { "$n.lejliczijad.com" }; "== $q"; Resolve-DnsName $h -Type $t -Server NAMESERVER.ns.cloudflare.com -DnsOnly | Format-List Name,Type,IPAddress,NameHost,NameExchange,Preference,Strings }
```

Ako nameserver ne odgovara dok je zona "Pending", uporediti tabelu u Cloudflare panelu sa §2 (screenshot agentu).

## 5. Nakon migracije

| Task | Zapis | Napomena |
|---|---|---|
| P0.DNS.06 | `TXT resend._domainkey`, `CNAME send` → `send.forge.rmta.net`, `CNAME rsend` → `rsend-euw1.forge.rmta.net` | Uneseno 2026-12-23 prema Resend panelu, DNS only. Raniji plan je predviđao `MX send` i `TXT send`, a panel sada traži CNAME. |
| P0.DNS.07 | root SPF | **Izmjena nije potrebna:** Resend koristi SPF na `send.`, ne na rootu ([Resend](https://resend.com/docs/dashboard/domains/cloudflare)). Root ostaje kao red 5; task se svodi na provjeru validatorom. |
| P0.DNS.08 | `_dmarc` → `v=DMARC1; p=none; rua=mailto:support@lejliczijad.com; fo=1` | Izmijeniti postojeći zapis, ne dodavati drugi. |
| P0.DNS.09 | `TXT @` → `google-site-verification=…` (vrijednost u prd.md, P0.ACC.08) | Pored SPF zapisa, ne umjesto njega. |
| P0.DNS.10 | DNSSEC: uključiti u Cloudflareu, DS unijeti u Hostingeru | Tek kad je zona "Active" i email radi. |
| P0.DNS.11 | CAA `0 issue` za `letsencrypt.org`, `pki.goog; cansignhttpexchanges=yes`, `ssl.com`; `0 iodef "mailto:support@lejliczijad.com"` | **Odstupa od tech.md §18**, koji navodi `digicert.com`: Cloudflare Universal SSL ga više ne koristi, a `ssl.com` koristi ([dokumentacija](https://developers.cloudflare.com/ssl/reference/certificate-authorities/)). Ponovo provjeriti na dan unosa. |
| P0.DNS.12 | SSL/TLS "Full (strict)" | Dok su A i `www` DNS only, ne utiče na web. Ne uključivati proxy na `2.57.91.91`. |

**Lansiranje (P1.LAUNCH.01, nije dio migracije):** obrisati `A @`, dodati Worker custom domain `lejliczijad.com` (Cloudflare sam kreira zapis; [postojeći CNAME ga blokira](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)), a `www` prebaciti na proxied zapis s 301 redirect pravilom na apex.

## 6. Povratak na staro

Ako email ne radi i uzrok se ne da brzo popraviti u Cloudflare zoni:

1. Hostinger → Nameservers → vratiti `apollo.dns-parking.com` i `athena.dns-parking.com`.
2. Provjeriti da Hostinger zona i dalje odgovara [dns-backup.md](dns-backup.md).
3. Ako je DNSSEC već uključen: **prvo** obrisati DS zapis i sačekati 24 h, pa tek onda mijenjati nameservere.

Širenje promjene nameservera može trajati do 48 h. Zato je prvi izbor uvijek popraviti zapis u Cloudflareu.

## 7. Šta nije provjereno

- Web na `2.57.91.91` i `www` nije odgovorio (timeout) 2026-12-23 s razvojne mašine. Zijad potvrdio 2026-12-23: tamo nema sajta koji treba sačuvati.
- Koji proxy status Cloudflare daje uvezenim zapisima i odgovaraju li nameserveri prije aktivacije: dokumentacija ne kaže, zato §2 i §4 to provjeravaju.
