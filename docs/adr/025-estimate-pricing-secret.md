# ADR-025 · Cjenovnik kalkulatora u Worker tajni

- **Status:** Accepted
- **Datum:** 2026-12-26
- **Task:** P2.EST.02 (prd.md, pitanje Q8)
- **Odobrio:** Zijad (varijanta A, 2026-12-26)

## Kontekst
Repo je javan, a satnica se nikad ne prikazuje. Da su brojke u `src/data/pricing.ts` ili u klijentskom JS bundleu, svako bi ih mogao pročitati.

## Odluka
- Procjena se računa **samo na serveru**. Browser dobija samo raspon cijene i sedmica, ili "From €…".
- Brojke su u Worker tajni `ESTIMATE_PRICING` (JSON). Server je čita kroz `parsePricingConfig()` i bez ispravne vrijednosti odbija zahtjev (fail closed).
- Javni kod drži samo tipove, limite unosa, shemu i formulu. Testovi koriste izmišljene brojke.
- Original je privatni `content/intake/pricing.md`, a JSON za tajnu je `content/intake/pricing.json` (repo `lejliczijad-private`).

## Posljedice
- Kalkulator za rezultat mora pozvati server; bez njega nema procjene.
- Zijad postavlja tajnu (`wrangler secret put ESTIMATE_PRICING`), zasebno i za preview.
- Promjena cijena je nova vrijednost tajne, bez builda i bez PR-a u javnom repou.
- Ko pošalje mnogo različitih unosa može približno izračunati satnicu iz rezultata. Rizik se prihvata; ublažavaju ga zaokruživanje i rate limit.
