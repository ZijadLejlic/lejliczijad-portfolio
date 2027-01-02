# P6.REF.30 — Case study gallery improvement

Datum: 2027-01-02. Grana: `chore/batch-refinement-phase-2`. Task 29 ima ranije necommitovane izmjene; nisu uključene u ovaj task.

## Implementirano

- `src/components/case-study/Lightbox.astro`: responzivni viewport, EN/BS kontrole prethodna/sljedeća, indikator, +/−, zatvaranje. Slika prvo stane u viewport bez cropa.
- `src/components/case-study/lightbox-controller.ts`: kružni redoslijed svih postojećih Screenshot linkova projekta (Feature i Gallery, HTML redoslijed), zoom do 4× prikaza, pinch oko tačke dodira, drag/pan uvećane slike, swipe kad slika nije uvećana, strelice na tastaturi. Dok je uvećani viewport fokusiran, strelice služe za pomjeranje slike. Na promjeni slike zoom se resetuje. Samo aktivna slika se traži; nema preloada ostalih. Listeneri i ResizeObserver se čiste pri zatvaranju i navigaciji.
- Koristi se postojeći modal controller (Escape, scroll lock, fokus i backdrop) i nativni linkovi bez JS-a, odnosno Ctrl/Cmd+klik. Nema izmjena sadržaja ili zavisnosti.
- `src/components/case-study/lightbox.ts`: čiste funkcije za fit, zoom, navigaciju i swipe.
- Dopunjeni unit i E2E testovi (`case-study.test.ts`, `case-study.spec.ts`) za geometriju, navigaciju, jednoslikovnu galeriju, EN/BS, zoom, simulirani pinch/swipe, lazy DOM, vraćanje fokusa i pozicije. Tehnička dokumentacija dopunjena.

## Provjere i blokade

- Ciljani ESLint, Stylelint i Prettier prolaze. `pnpm typecheck`: 0 grešaka, 2 postojeća hinta. 13 direktnih Node assert provjera nad čistim helperima prolazi.
- `pnpm check` staje na 14 grešaka i 10 upozorenja iz ranije postojećih lokalnih skripti u `.output/**`, koje nisu dirane.
- Unit i build blokirani na Cloudflare pluginu: `listen EPERM 0.0.0.0:9229`. Dev server za E2E ne može startati. Samostalni Chromium launch je takođe blokiran macOS sandboxom (Mach port permission).
- Stvarni desktop/tablet/mobile prikaz, zoom/pan, swipe/pinch, fokus, scroll pozicija, konzola i vizuelni baseline nisu potvrđeni.
- `.git` je read-only u ovom okruženju. Nema commita, pusha ili PR-a. Task ostaje `[~]`.

## Sljedeći korak

U okruženju koje može pokrenuti server/browser i pisati u `.git`:

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/case-study.spec.ts
```

Provjeriti lightbox na 320/375, 768 i 1280 px (portret i landscape), uključujući stvarni pinch/swipe, tastaturu, reduced motion, bez JS-a i fokus/scroll na zatvaranju. Napraviti screenshot otvorenog lightboxa za vizuelnu provjeru. Nakon prolaznih provjera ažurirati status i napraviti zaseban commit Taska 30, ne miješati s Taskom 29. Zajednički PR tek uz Zijadovo odobrenje.
