# ADR-021 · MPL-2.0 i LGPL dozvoljeni za alate koji rade samo pri buildu ili u testovima

- **Status:** Accepted
- **Datum:** 2026-12-21
- **Task:** P3.SEC.13
- **Odobrio:** Zijad (chat, 2026-12-21, "Da, proširi")
- **Dopunjuje:** AGENTS.md §11 (dozvoljene licence), ADR-018

## Kontekst
Audit zavisnosti ([docs/security/dependency-audit.md](../security/dependency-audit.md)) je našao pakete koje §11 nije pokrivao: `lightningcss` (MPL-2.0, vite minifikuje CSS pri buildu), `axe-core` i `@axe-core/playwright` (MPL-2.0, a11y testovi) i `sharp`/libvips (`@img/sharp-*`, Apache-2.0 AND LGPL-3.0-or-later, obrada slika pri buildu, dolazi s Astrom). Nijedan se ne isporučuje posjetiocu. Izuzetak iz ADR-018 vrijedio je samo za satori i resvg.

## Odluka
- MPL-2.0 i LGPL-3.0 su dozvoljeni za pakete koji rade **samo pri buildu ili u dev/test alatima** i ne ulaze u browser bundle ni u Worker.
- Za browser i Worker lista iz §11 (plus GSAP, ADR-019) ostaje neizmijenjena.
- GPL i AGPL ostaju zabranjeni svuda.

## Posljedice
- Svaka nova zavisnost s MPL/LGPL licencom mora biti dokazano build/dev only; inače traži novi ADR.
- `pnpm licenses list --prod` se pregleda pri svakom auditu zavisnosti; ako se ovakav paket pojavi u `dist/`, izuzetak ne važi za njega.
