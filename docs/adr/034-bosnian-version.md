# ADR-034 · Bosanska verzija glavnih stranica

- **Status:** Accepted
- **Datum:** 2026-12-31
- **Task:** P5.UP.25
- **Odobrio:** Zijad (2026-12-31, u chatu, zajedno s tekstovima)

> Opseg objavljenih BS stranica proširen je odlukom [ADR-036](036-bosnian-conversion-pages.md). Ostala pravila ostaju na snazi.

## Kontekst
Sajt je od početka bio samo na engleskom (odluka 2026-11-23), a struktura spremna za `/bs/` (P1.SEO.07). Dosadašnji klijenti su iz Bosne i Hercegovine, a njihove izjave su na bosanskom.

## Odluka
- Na bosanskom postoje: `/bs`, `/bs/work`, svi case studies `/bs/work/<slug>`, `/bs/services` i `/bs/contact`. Slugovi ostaju engleski, jer je adresa ista na oba jezika osim prefiksa.
- **Ostale stranice su samo na engleskom.** Linkovi na njih s bosanskih stranica nose oznaku "(EN)" i `hreflang="en"`. Bosanski glavni meni prikazuje samo prevedene stranice; engleske su u footeru.
- **Nema automatskog preusmjeravanja** po jeziku browsera ni lokaciji. Jezik bira posjetilac: "BS"/"EN" u headeru, puni naziv u mobilnom meniju i footeru. Izbor se ne pamti (bez kolačića).
- Engleski ostaje default i `x-default`. `hreflang` parovi se ispisuju samo na stranicama koje postoje u oba jezika.
- Engleski tekst je izvor. Bosanski se piše prirodno, ali bez tvrdnji i brojki kojih nema u engleskom.
- Izjave klijenata se na bosanskim stranicama prikazuju samo u originalu, bez engleskog prevoda.

## Posljedice
- Promjena teksta na prevedenoj stranici traži izmjenu na oba jezika. Nov case study bez `bs.mdx` ruši build.
- Email s potvrdom, Privacy Policy, kalkulator i stranice pojedinih usluga ostaju na engleskom. Ako zatreba, to je novi task.
- Intro video je na engleskom, pa ga bosanska početna nema.
