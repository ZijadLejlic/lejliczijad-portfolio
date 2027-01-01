# ADR-030 · Javne početne cijene uz kalkulator

- **Status:** Accepted; iznose je zamijenio [ADR-033](033-lower-starting-prices.md)
- **Datum:** 2026-12-31
- **Task:** P5.UP.09
- **Odobrio:** Zijad (plan upgradea, 2026-12-30)

## Kontekst
Odluka od 2026-11-23 je bila kalkulator umjesto cjenovnika: javni tekstovi nisu navodili iznose. Stranice usluga su pisale "Every project is different", pa posjetilac nije znao red veličine dok ne prođe kalkulator.

## Odluka
- Javno se navode samo dvije početne cijene: **web aplikacije od €6,000** i **poslovne web stranice od €2,000**.
- Stoje na Home i `/services` karticama, na dvije stranice usluga, u njihovom FAQ-u i na `/faq`, uz link ili uputu na kalkulator.
- Satnica, sati i cjenovnik ostaju tajni (ADR-025).

## Posljedice
- Kad se cjenovnik promijeni, ove dvije cijene treba provjeriti. Unit testovi drže karticu, stranicu usluge i `/faq` na istim iznosima, ali ne vide tajni cjenovnik.
- Objavljuje se s Fazom 5, zajedno s novom tajnom `ESTIMATE_PRICING`.
