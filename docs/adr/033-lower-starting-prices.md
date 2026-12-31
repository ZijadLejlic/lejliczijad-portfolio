# ADR-033 · Niže početne cijene i javna cijena održavanja

- **Status:** Accepted
- **Datum:** 2026-12-31
- **Task:** P5.UP.27
- **Odobrio:** Zijad (2026-12-31, u chatu)

## Kontekst
ADR-030 je naveo web aplikacije od €6,000 i poslovne web stranice od €2,000. Zijad traži nekoliko manjih projekata uz posao, a ulazna cijena aplikacije je bila visoka za klijenta koji ga još ne poznaje. Mala aplikacija s nekoliko uobičajenih dodataka izlazila je preko €8,000 već na donjoj granici. Dio posla danas ide brže uz AI alate.

## Odluka
- Javne početne cijene su: **web aplikacije od €3,000**, **poslovne web stranice od €1,250** i **održavanje od €100 mjesečno** (neobavezno).
- Mijenja se samo obim rada u tajnom cjenovniku; način obračuna i pravilo "gornja granica oko 2x donje" ostaju (ADR-025, P5.UP.08).
- Mjesta na kojima cijene stoje ostaju ista kao u ADR-030. Održavanje se navodi na dvije stranice usluga, na `/faq` i u PDF vodiču. Nije u kalkulatoru.
- Rokovi u kalkulatoru se računaju istim tempom kao i prije.

## Posljedice
- Objavljuje se s Fazom 5, zajedno: tekstovi, tajna `ESTIMATE_PRICING` i novi PDF vodiči. Ako ode samo dio, stranice protivrječe kalkulatoru.
- Unit test nad privatnim cjenovnikom provjerava početne cijene kad je privatni repo kloniran; u CI-u se preskače.
- Šta tačno pokriva održavanje dogovara se pisano s klijentom, sajt to ne obećava.
