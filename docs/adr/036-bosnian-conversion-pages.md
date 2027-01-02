# ADR-036 · Proširenje bosanske verzije konverzijskih stranica

- **Status:** Accepted
- **Datum:** 2027-01-02
- **Task:** P6.REF.36
- **Odobrio:** Zijad (opcija B u chatu)

## Odluka
Dopunjuje ADR-034: prevode se /about, /process, /estimate i pet trenutno
objavljenih detaljnih stranica usluga (web-app-development, website-development,
promo-videos, educational-videos, seo). Slugovi, engleski default i x-default
ostaju. BS navigacija sada uključuje i nove prevedene stranice. Ne uvodi se
automatsko preusmjeravanje po jeziku niti pamćenje izbora.

API kalkulatora i email potvrda ostaju isti (email je na engleskom, uz vidljivu
napomenu). Pravne stranice, FAQ, vodič, Lab, blog i neobjavljene usluge ostaju na
engleskom, s označenim EN linkovima. Intro video na engleskom se ne prikazuje
na BS verziji. Cijene i poslovne tvrdnje dolaze iz postojećih EN podataka.

## Posljedice
Prevodi su u src/i18n/bs; engleski je izvor. Dijeljene stranice i kalkulator
biraju jezik iz URL-a; API schema i fragment kalkulatora ostaju nepromijenjeni.
SEO oznake i sitemap prate stvarne rute. Za nove prevode ažurirati
TRANSLATED_PAGES, sadržaj i testove, bez izmišljanja novih stranica.
