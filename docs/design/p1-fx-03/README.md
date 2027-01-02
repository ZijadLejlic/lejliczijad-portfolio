# P1.FX.03: statični poster

Poster je CSS gradijent u istom okviru kao canvas. Komponenta i ugovor su u [tech.md §7.1](../../../tech.md#71-životni-ciklus).

Do P6.REF.28 (2027-01-01) ispod njega je mogla stajati i slika starog vortexa. Uklonjena je zajedno s vortexom, kao i skripta koja ju je snimala (`scripts/fx/capture-poster.ts`). Od dvije slike ostala je samo `src/assets/fx/vortex-poster-portrait.avif` (1080×1920), jer je koristi `scripts/pdf/guide.ts` za korice PDF vodiča. Ne može se ponovo snimiti iz današnjeg koda.

## Šta se provjerava
`tests/e2e/fx-poster.spec.ts` (5 Playwright projekata): poster je dekorativan, `pointer-events: none`, ispod canvasa; pokriva viewport na 375/768/1280/1920 bez horizontalnog skrola; sakrivanje i vraćanje ne daju layout shift; poster nije LCP element (Chromium); mirne slike portreta i oblika stoje gdje FX ne radi.
