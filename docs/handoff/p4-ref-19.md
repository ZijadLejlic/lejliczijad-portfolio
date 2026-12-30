# P4.REF.19 — Microcopy & consistency cleanup

Status [~]: djelimično implementirano 30.12.2026; pregled i verifikacija nisu završeni.

- Home link usluga sada opisuje odredište. U kalkulatoru su pojašnjeni opcionalni izbori i poruka tokom računanja.
- Prazna stanja bloga i projekata više ne obećavaju buduće objave ili rad koji nije potvrđen. Pripadajući testovi teksta su ažurirani.
- Pregledane su neke CTA oznake, filteri, kalkulator, stanja bloga i Worka te obrasci internih linkova. Kompletan pregled svih tooltipova, linkova, pravopisa i nedostupnog sadržaja ostaje otvoren.
- Ciljani ESLint je prošao. `pnpm check` pada na postojećim greškama i upozorenjima u `.output/`. `pnpm build` i standardni Vitest blokirani su `listen EPERM` na portu 9229; nije bilo moguće provjeriti browser niti generisane interne linkove.
- Nastaviti puni pregled copyja i linkova, zatim pokrenuti `pnpm check`, `pnpm build`, `pnpm check:links` i relevantne E2E testove, te provjeriti 375 i 1280 px.
