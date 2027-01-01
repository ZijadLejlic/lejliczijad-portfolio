# ADR-032 · Mirni portret u heroju dok se lice učitava

- **Status:** Accepted
- **Datum:** 2026-12-31
- **Task:** P5.UP.18
- **Odobrio:** Zijad (plan upgradea, 2026-12-30)
- **Mijenja:** izbor od 2026-12-26 da Home bez WebGL-a prikazuje sliku vortexa i izbor od 2026-12-25 da intro glave igra pri svakom učitavanju (sada samo na About)

## Kontekst
Živa glava stiže tek nakon `load`, FX koda i `face.bin`. Do tada je desna strana heroja bila prazna, na sporom telefonu i po nekoliko sekundi. Uređaj bez WebGL-a je umjesto lica dobijao vortex, jer se slika glave tražila tek kad se zna da FX ne radi, pa je kao LCP kasnila (5,5 s u CI-u).

## Odluka
- Slika glave stoji u heroju od prvog prikaza za sve i preloaduje se, pa ne čeka JavaScript.
- Snimljena je u pozi u kojoj živa glava miruje. Živa glava kreće iz te poze, a slika se pretopi u nju za 400 ms.
- Na Home nema intra: lice koje već stoji ne smije nestati pa se ponovo složiti.
- Bez WebGL-a, nakon greške ili izgubljenog konteksta portret ostaje.

## Posljedice
- Svi posjetioci Home stranice preuzimaju ~20 KB više.
- Slika može biti LCP element. LCP treba potvrditi u Lighthouse CI-u prije objave Faze 5.
- Kad se promijeni izgled ili poza glave, slika se snima ponovo (tech.md §6.3).
