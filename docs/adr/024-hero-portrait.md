# ADR-024 · Hero kao portret

- **Status:** Accepted
- **Datum:** 2026-12-24
- **Task:** P1.FACE.16
- **Odobrio:** Zijad (izbor skice A i odobrenje izgleda na slikama, 2026-12-24)
- **Mijenja:** P1.FACE.12 (vortex oko glave) i P1.FACE.13 (mobilni hero u oku vortexa) u heroju
- **Dopunjuje:** ADR-022 i ADR-023 (Orbita na početnoj stranici)

## Kontekst
Glava u heroju je bila mala i slabo osvijetljena, a prsten čestica oko nje je vukao pažnju s lica. Zijad je dobio tri skice (A, B i C) i izabrao A: portret bez prstena.

## Odluka
- **Velika glava desno od teksta**, okrenuta prema naslovu. Na telefonu stoji iznad teksta, između headera i naslova.
- **Jako svjetlo slijeva**, duboka sjena desno i plavi rub u boji `--color-accent`.
- **Bez prstena u heroju.** Potiljak se raspada u struju plavih čestica koja ide desno.
- **Jedan put raspada.** Intro, mirovanje i skrol pomjeraju isti rub preko glave, pa struja na skrol postaje let ka projektima (P1.FX.24), i nazad, bez skoka.
- **Isti broj tačaka.** Ostaje 35.000 (limiti 300 KB sirovo i 200 KB Brotli). Tačke su preraspoređene: više na licu, manje na vratu i iza ušiju.
- **Raspored:** dugmad ispod podnaslova, badge dolje desno. Labela "Scroll" i linija iznad dugmadi su uklonjene, a na telefonu i mono labele.

## Posljedice
- Uklonjeni su poza diska oko glave, utišavanje vortexa i svojstva `--fx-face-vortex` i `--fx-face-vortex-quiet`.
- `face.bin` dijele hero i Lab stranica "Face scan explained", pa su i njena slika i brojke ažurirane. Ta stranica zadržava mekše svjetlo.
- Statični poster (`?fx=off`, reduced motion, bez WebGL-a) i dalje prikazuje disk vortexa. Dijele ga sve stranice, pa bi poster s portretom bio poseban task.
- Povratak: revert PR-a za P1.FACE.16.
