# ADR-027 · Kalkulator u Astro + vanilla TS, stanje u fragmentu URL-a

- **Status:** Accepted
- **Datum:** 2026-12-28
- **Task:** P2.EST.03, P2.EST.08
- **Odobrio:** Zijad (Astro + vanilla TS umjesto Sveltea, 2026-12-28)

## Kontekst
ADR-004 predviđa Svelte 5 za interaktivne islands, a kalkulator je bio zadnji planirani. `@astrojs/svelte` nikad nije uključen: kontakt forma, filter i Lab eksperiment su Astro + vanilla TS, a polja forme (`RadioCard`, `FieldGroup`) već postoje kao Astro komponente.

## Odluka
- Svi koraci kalkulatora (P2.EST.03–13) su Astro komponente s jednim vanilla TS kontrolerom. Bez nove zavisnosti i bez Svelte runtimea.
- Odgovori i korak su u fragmentu (`/estimate#type=web-app&roles=3&step=features`), ne u query stringu. Astro router promjenu fragmenta tretira kao istu stranicu, pa Nazad i Naprijed mijenjaju korak bez fetcha i prelaza. S query stringom bi svaki korak bio nova stranica (isti problem kao kod filtera, P1.WORK.02).

## Posljedice
- Fragment ne stiže do servera ni u Umami (`data-exclude-hash`), pa odgovori ostaju u browseru dok ih posjetilac sam ne pošalje ili ne podijeli link.
- Server ne može pročitati procjenu iz linka; `POST /api/estimate` je dobija u tijelu zahtjeva i ponovo je validira.
- ADR-004 ostaje na snazi za eventualne buduće islands.
