# Backup DNS zapisa: lejliczijad.com (P0.DNS.01)

> Stanje **prije** migracije na Cloudflare, snimljeno 2026-12-22. Ovo je polazna tačka za `docs/dns-plan.md` (P0.DNS.02) i za povratak na staro ako migracija prekine `support@` email.
> Ne ažurirati nakon migracije. Svi zapisi su javno čitljivi; ovdje nema tajni.

**Izvor:** Zijadov screenshot DNS tabele u Hostinger panelu (Domains → lejliczijad.com → DNS / Nameservers), upoređen s javnim DNS upitima istog dana. Svih 11 zapisa se poklapa.

## Zapisi u zoni (11)

| Tip | Ime | Prioritet | Vrijednost | TTL | Služi za |
|---|---|---|---|---|---|
| A | `@` | – | `2.57.91.91` | 50 | Web |
| CNAME | `www` | – | `lejliczijad.com` | 300 | Web |
| MX | `@` | 5 | `mx1.hostinger.com` | 14400 | Email: prijem |
| MX | `@` | 10 | `mx2.hostinger.com` | 14400 | Email: prijem |
| TXT | `@` | – | `v=spf1 include:_spf.mail.hostinger.com ~all` | 3600 | Email: SPF |
| TXT | `_dmarc` | – | `v=DMARC1; p=none` | 3600 | Email: DMARC |
| CNAME | `hostingermail-a._domainkey` | – | `hostingermail-a.dkim.mail.hostinger.com` | 300 | Email: DKIM |
| CNAME | `hostingermail-b._domainkey` | – | `hostingermail-b.dkim.mail.hostinger.com` | 300 | Email: DKIM |
| CNAME | `hostingermail-c._domainkey` | – | `hostingermail-c.dkim.mail.hostinger.com` | 300 | Email: DKIM |
| CNAME | `autodiscover` | – | `autodiscover.mail.hostinger.com` | 300 | Email: podešavanje klijenata |
| CNAME | `autoconfig` | – | `autoconfig.mail.hostinger.com` | 300 | Email: podešavanje klijenata |

Panel za sve zapise osim MX prikazuje prioritet `0`; za te tipove prioritet ne postoji, pa je ovdje "–".

**Nema:** AAAA, SRV ni CAA zapisa.

## Izvan tabele zapisa (javni upiti)

| Šta | Vrijednost |
|---|---|
| Nameserveri | `apollo.dns-parking.com`, `athena.dns-parking.com` |
| SOA serial | `2026121701` |
| DNSSEC | isključen (nema DS zapisa u `.com` zoni) |
