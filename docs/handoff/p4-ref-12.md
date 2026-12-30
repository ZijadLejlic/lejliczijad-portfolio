# P4.REF.12 — Project media presentation

Datum: 2026-12-30 · Status: implementirano, puna provjera blokirana.

## Izmjene i odluke

- `CaseStudyLayout.astro`: postojeća video sekcija pomjerena između sažetka i MDX priče; nema sekcije za projekte bez videa. `ProjectVideos.astro` koristi postojeći `VideoPlayer`, naslov, opis i trajanje iz frontmattera. Na širokom ekranu dvije Avicena kartice stoje jedna pored druge; na telefonu naslov i opis su iznad vertikalnog plejera. Fotografije i video imaju isti radius.
- `video-player.css`: play indikator je u donjem lijevom uglu da ne zaklanja centralni detalj postera; cijela površina ostaje dugme, s nativnim fokusom. Učitavanje, titlovi, kontrole, analytics, no-JS fallback i Worker ruta nisu mijenjani.
- `Screenshot.astro`: Feature i Gallery prikazuju nekropiranu sliku kroz postojeći Picture, uz nativni link na optimizovan WebP do 1200 px, bez prefetchinga ili novih skripti. Galerija ostaje jedna kolona na telefonu. Link radi bez JS-a; povratak je nativni Back.
- Postojeći video fajlovi i posteri nisu mijenjani. Pregledano svih sedam postera (kontaktni pregled), te provjeren codec, trajanje, dimenzije i dekodiranje framea na 10. sekundi svih sedam MP4 fajlova putem ffprobe/ffmpeg. Puna reprodukcija nije pregledana. Svi su portretni H.264, 30–80 s, posteri odgovaraju omjeru. Nisu dodavane nove tvrdnje, zavisnosti ili promjene URL-ova.

## Provjera

- 51 ciljani unit test (tri speca) prolazi uz privremenu Astro/Vitest konfiguraciju bez Cloudflare adaptera. Provjerava postojeće video fajlove, brzi MP4 indeks, komponente, JSON-LD, nepostojanje aktivnog video src prije klika i linkove na veće slike.
- `pnpm typecheck`: 0 grešaka, 0 upozorenja, 2 postojeća hinta. Ciljani ESLint, Stylelint, Prettier i git diff check prolaze.
- Dodani E2E scenariji za prikaz sedam postera u šest case studyja, položaj prije MDX tijela, odsustvo MP4 zahtjeva prije klika i mobilni link na WebP.
- `pnpm check` i dalje blokira postojeći lint u `.output/` (14 grešaka, 10 upozorenja); `pnpm build` pada na `listen EPERM 0.0.0.0:9229`. `pnpm test:e2e:fast` pada jer dev server ne može startati. Zato nisu potvrđeni novi E2E scenariji, prikaz na 375/1280 px, konzola, overflow i vizuelni snapshot, niti reprodukcija u stvarnom browseru/iPhoneu.
- Rad je na postojećoj refinement grani s prethodnim taskovima prema ranijoj uputi. Git metadata je read-only; nema commita ni PR-a. Status ostaje [~].

## Nastavak

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/video-player.spec.ts tests/e2e/case-study.spec.ts
```

Pregledati posebno Avicenu (dva videa), APS (kratki case study), KP Bau (puni) i Aligner (titlovi), na 375 i 1280 px. Provjeriti play na tastaturi, mrežne zahtjeve, veće slike i konzolu. Provjeriti na stvarnom iPhoneu prema P2.WORK.07 i ažurirati vizuelni baseline nakon odobrenja izgleda.
