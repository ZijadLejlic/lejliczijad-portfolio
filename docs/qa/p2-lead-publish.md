# P2.LEAD.03 i 05: objava vodiča `/guide/web-app-cost`

## Prije merge-a
- [x] `LEAD_TOKEN_SECRET`, `RESEND_API_KEY`, `TURNSTILE_SECRET` i `IP_HASH_SALT` postoje u produkciji (`wrangler secret list`, samo imena, 2026-12-29)
- [x] Dnevni limit (P1.CONT.14) i `/estimate` su na produkciji
- [x] Zijad je odobrio tekst i izgled stranice (2026-12-29)
- [x] R2 je uključen na Cloudflare nalogu (2026-12-29)
- [x] Privatni bucket `lejliczijad-guides` postoji, bez javnog pristupa (`r2.dev` i custom domena isključeni)
- [x] Tamna verzija PDF-a je u bucketu pod ključem `web-app-cost-guide-2027.pdf` (isti SHA-256 kao lokalni fajl)

**Merge prije toga ne raditi:** deploy s bindingom na bucket koji ne postoji pada, a bez bucketa forma vraća grešku.

## Poslije deploya
- [ ] `/guide/web-app-cost` daje 200; footer ima link "Free guide"; `/sitemap-0.xml` sadrži stranicu
- [ ] `/privacy` ima odjeljak "When you request the free guide" i novi datum
- [ ] `/api/guide/download?token=x` daje 303 na `/guide/web-app-cost?expired=1`, a stranica prikaže obavijest
- [ ] Zahtjev sa stvarnom adresom (s telefona: Turnstile ne prolazi u ugrađenom browseru): email stiže, link preuzima PDF od 16 stranica
- [ ] Obavijest stiže na support@
- [ ] Workers Logs: u URL-u preuzimanja nema tokena

## Povrat
Revert PR-a ili `wrangler rollback`, uz Zijadovo odobrenje ([runbook.md](../runbook.md)).
