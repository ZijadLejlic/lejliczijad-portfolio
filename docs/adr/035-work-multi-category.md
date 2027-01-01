# ADR-035 · Work filteri s više kategorija

- **Status:** Accepted
- **Datum:** 2027-01-01
- **Task:** P6.REF.21
- **Odobrio:** Zijad (2027-01-01, odobren početak Taska 21)

## Kontekst
P4.REF.06 je filtrirao samo primarni tip projekta. Pet postojećih web aplikacija
ima i uslugu izrade web stranice, pa ih posjetioci nisu mogli pronaći pod Websites.

## Odluka
- Primarni `type` projekta ostaje nepromijenjen za kartice, case study i SEO.
- Kategorije filtera su unija primarnog tipa i postojećih usluga
  `web-app-development` i `website-development`.
- Video usluge ne dodaju web projekt u Videos: njegovi videi imaju vlastite kartice.
- Svaki projekat ima jednu karticu. URL, replaceState, FLIP i fallback bez JS-a ostaju isti.

## Posljedice
- Trenutni sadržaj: 8 projekata u All, 8 u Websites, 5 u Web apps i 10 videa.
- Oba jezika koriste isti layout i pravila; shemu sadržaja ne treba mijenjati.
