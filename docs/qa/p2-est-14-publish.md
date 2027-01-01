# P2.EST.14: provjera `/estimate` poslije objave

Za produkciju, odmah poslije merge-a i uspješnog deploya. Brojke iz cjenovnika ovdje se ne zapisuju.

## Prije merge-a
- [x] `ESTIMATE_PRICING` postoji u produkciji (`wrangler secret list`, samo imena) i `POST /api/estimate` vraća 200 s rasponom (provjereno 2026-12-29)
- [ ] Ako se cjenovnik mijenjao od zadnjeg postavljanja: ponovo postaviti tajnu ([secrets-rotation.md §4.8](../security/secrets-rotation.md), korak 1)

## Stranica
- [ ] `https://lejliczijad.com/estimate` daje 200; footer ima link "Estimate"; Home i stranice usluga imaju dugme "Get an estimate"
- [ ] `/sitemap-0.xml` i `/llms.txt` sadrže `/estimate`
- [ ] `/privacy` ima odjeljak o kalkulatoru, `/terms` odjeljak "Project estimates"

## Izračun (na telefonu i računaru)
- [ ] Custom web app: odgovori na sva pitanja → raspon u € i sedmicama, uporediti s cjenovnikom
- [ ] Fast-track daje veću cijenu i kraći rok od Standard
- [ ] Jedan video tip: rezultat se prikaže
- [ ] Nazad i Naprijed mijenjaju korak, a kopiran link otvara istu procjenu

## Email (s telefona: Turnstile ne prolazi u ugrađenom browseru)
- [ ] "Email me this estimate" sa svojim imenom i drugom (ne support@) adresom → poruka uspjeha
- [ ] Email klijentu stiže (i nije u spamu), raspon je isti kao na stranici, link za konsultaciju radi
- [ ] Obavijest stiže na support@, s odgovorima i procjenom; Reply ide klijentu

## Umami (dashboard; bez ad blockera u browseru kojim se testira)
- [ ] `estimate_started`
- [ ] `estimate_step` sa `step` = `scope`, `features`, `timeline`, `result`
- [ ] `estimate_completed`
- [ ] `estimate_email_sent`
- [ ] Nijedan događaj nema odgovore ni cijene

## Ako nešto ne radi
- Poruka "could not be loaded": `wrangler tail lejliczijad`, log `misconfigured` i polje `step` ([runbook.md](../runbook.md)).
- Povrat: `wrangler rollback` ili revert PR-a (uz Zijadovo odobrenje).
