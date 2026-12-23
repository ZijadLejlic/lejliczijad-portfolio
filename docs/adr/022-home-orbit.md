# ADR-022 — Orbita na početnoj stranici

Zijad je 23. 12. 2026. u chatu odobrio skicu Orbita za Home. Odluka dopunjava smjer C iz prd.md §13. Na desktopu se glava sada vidi cijela iznad reda s dugmadima. Na telefonu ostaje iznad naslova. Ostaju postojeći sken, fontovi, tekst hero sekcije i paleta.

## Odluka

- P1.HOME.13 donosi redove projekata s jednim pregledom, šest usluga koje se otvaraju, pet koraka s aktivnim opisom i centriran završni poziv. Prvih pet dostupnih projekata prati redoslijed sa /work, s izdvojenim projektima na vrhu. Pravilo o nacrtima ostaje isto.
- P1.FX.22 koristi isti WebGL canvas i postojeće čestice. Povezuje oznake `data-orbit` na Homeu. Ostale stranice zadržavaju svoj vortex.
- Tekst i navigacija ne zavise od WebGL-a. Bez JS-a su opisi koraka dostupni u listi, a usluge koriste nativne kontrole. Uz smanjeno kretanje ostaje poster.

## Posljedice

Položaj čestica prati raspored sadržaja. Pri izmjeni broja ili redoslijeda usluga i koraka provjeriti i simbole i putanju. Za povratak prvo vratiti FX promjenu, zatim Home raspored.
