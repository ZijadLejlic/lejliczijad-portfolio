# P4.REF.13 — Typography & spacing refinement

Datum: 2026-12-30 · Status: djelimično implementirano, vizuelna provjera blokirana.

- Ublažen negativni razmak slova i povećan line-height za display, H1 i H2. Fluidne veličine i postojeći fontovi ostaju isti.
- Smanjen zajednički vertikalni razmak sekcija; tekst komponente s `subtle` tonom koristi postojeću `muted` boju radi boljeg kontrasta. Paleta nije mijenjana.
- Pregledan postojeći `--measure-prose`, koji već koriste Prose i više tekstualnih blokova. Nije uvedeno globalno ograničenje širine za svaki paragraf jer bez prikaza nije moguće sigurno procijeniti uticaj na različite komponente; ujednačavanje širina ostaje za vizuelnu provjeru.
- `pnpm typecheck`, ciljani ESLint, Stylelint, Prettier i `git diff --check` prolaze. Typecheck prijavljuje dva postojeća hinta.
- `pnpm check` pada na postojećih 14 ESLint grešaka i 10 upozorenja u `.output/`. `pnpm dev` i ciljani `pnpm test:e2e:fast tests/e2e/hero.spec.ts` ne mogu pokrenuti server. Zato nisu provjereni prikaz na 375 i 1280 px, responsivni prelomi, overflow, konzola niti stvarni vizuelni kontrast iznad FX-a. Tracking je promijenjen, ali vizuelno poređenje nije izvedeno.
- Rad je na postojećoj grani s prethodnim promjenama. Nema commita ni PR-a; task ostaje otvoren.

Nakon osposobljavanja lokalnog servera pregledati Home, Work, About i case study na 375 i 1280 px, posebno duge naslove i širine blokova, pa po potrebi korigovati. Ponoviti `pnpm check` i ciljani E2E.
