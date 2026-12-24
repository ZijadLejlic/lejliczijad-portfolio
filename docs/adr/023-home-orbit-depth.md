# ADR-023 · Orbita, druga verzija

- **Status:** Accepted
- **Datum:** 2026-12-24
- **Task:** P1.FX.23, P1.FX.24, P1.FX.25, P1.FX.26, P1.HOME.14
- **Odobrio:** Zijad (chat, 2026-12-24, „Sve kao u skici“ i „ikone bez Lottie biblioteke“)
- **Dopunjuje:** ADR-022 (Orbita na početnoj stranici), ADR-006 (three.js + GPGPU), ADR-007 (GSAP + Lenis)

## Kontekst
Prva Orbita (P1.FX.22) crta ravan prsten i čuva lice maskom. Između sekcija sabira pozicije svih pet sekcija s težinama, pa se čestice na pola puta skupe u čvor. Zijad je odobrio video skicu nove verzije.

## Odluka
Nadogradnja ide u pet taskova. Zijad gleda svaki prije sljedećeg.

| Task | Šta donosi |
|---|---|
| P1.FX.23 | Dubina: prsten iza glave i ispred ramena, prelazi bez čvorova, svjetlo kroz korake |
| P1.FX.24 | Let kroz vortex od hero sekcije do projekata |
| P1.FX.25 | Slike projekata nastaju iz čestica |
| P1.FX.26 | 3D znakovi za šest usluga i prsten oko završnog dugmeta |
| P1.HOME.14 | Ikone usluga koje se same crtaju |

- **Let dodaje malo skrola:** najviše jedan ekran visine, i samo dok FX radi.
- **Slike projekata se crtaju u WebGL-u** dok FX radi, jer je canvas iza sadržaja i čestice ne mogu preći preko HTML slike. HTML slika ostaje u stranici zbog alt teksta, SEO-a i čitača ekrana.
- **Ikone se crtaju linijom** (`stroke-dashoffset`), CSS-om ili GSAP-om koji je već na sajtu. To je izuzetak od AGENTS.md §6.3 samo za te ikone.
- **Nema Lottie biblioteke** ni druge nove zavisnosti.

## Posljedice
- Prva četiri taska idu jedan za drugim, jer mijenjaju iste FX fajlove. P1.HOME.14 može paralelno.
- Broj čestica po tieru, ostale stranice, reduced motion i `?fx=off` ostaju kakvi jesu.
- Pozicije čestica su sada 3D i dijele kameru i dubinu s glavom. Promjena kamere ili occludera glave mijenja i Orbitu, pa ih treba provjeriti zajedno.
- Povratak: vratiti PR zadnjeg taska. Svaki task je zaseban PR.
