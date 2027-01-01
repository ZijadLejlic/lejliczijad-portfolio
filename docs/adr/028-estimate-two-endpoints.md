# ADR-028 · Procjena i njeno slanje emailom su dva endpointa

- **Status:** Accepted
- **Datum:** 2026-12-28
- **Task:** P2.EST.07, P2.EST.09
- **Odobrio:** Zijad (dva endpointa, 2026-12-28)

## Kontekst
tech.md §9.3 je predviđao jedan `POST /api/estimate` koji traži ime, email i Turnstile i rezultat šalje samo emailom. Stranica obećava rezultat bez ostavljanja emaila, a ADR-025 dozvoljava računanje samo na serveru. Oboje nije moglo važiti.

## Odluka
- `POST /api/estimate` prima samo odgovore iz kalkulatora i odmah vraća raspon. Ima korake 1–6 iz tech.md §9.1 i vlastiti limit `RL_ESTIMATE` (10 zahtjeva / 60 s po IP-u), bez honeypota, vremena popunjavanja, Turnstilea i dnevnog brojača: ne prima lične podatke, ništa ne šalje i ništa ne čuva.
- Slanje procjene emailom je `POST /api/estimate/email` (P2.EST.10), s punom zaštitom formi i Turnstile `action: 'estimate'`. Server i tamo sam računa procjenu iz odgovora.

## Posljedice
- Rezultat se vidi bez Turnstile skripte i bez ličnih podataka.
- Ko automatizovano šalje mnogo različitih unosa može približno izračunati satnicu. Rizik je prihvaćen u ADR-025; ublažavaju ga zaokruživanje i limit po IP-u.
- Dnevni brojač formi se ne troši, pa isprobavanje kalkulatora ne može blokirati kontakt formu.
