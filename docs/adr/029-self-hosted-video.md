# ADR-029 · Videi projekata su na samom sajtu, bez YouTubea

- **Status:** Accepted
- **Datum:** 2026-12-29
- **Task:** P2.WORK.07
- **Odobrio:** Zijad (bez YouTubea, fajlovi u repou, video pacijenta, sve 2026-12-29)

## Kontekst
Odluka od 2026-11-23 je bila YouTube s lite embedom. YouTube plejer i uz `youtube-nocookie.com` prikazuje ime i sliku kanala, a Zijad ne želi da posjetioci dolaze na njegov nalog.

Cloudflare static assets ne podržavaju zaglavlje `Range`: na produkciji vraćaju `200` s cijelim fajlom (provjereno s curl). Safari prvo traži `bytes=0-1` i bez odgovora `206` ne pušta video. Fajl u `public/` zato nije dovoljan za iPhone.

## Odluka
- Komprimovani videi su u repou, u `public/video/` (H.264 High, AAC, najviše 720 px po kraćoj strani, `faststart`). Pravi ih `scripts/video/compress.sh`; originali ne ulaze u repo.
- Stranice ih traže preko `GET /media/<fajl>.mp4`, Worker rute koja čita isti fajl preko `ASSETS` bindinga i vraća tražene bajtove (tech.md §9.8).
- Prikazuje ih `VideoPlayer` s kontrolama browsera. Prije klika se učitava samo poster.
- Projekat ih navodi u polju `videos` (tech.md §5.1). `type: video` traži `videos` ili `youtubeId`.
- `LiteYouTube` i YouTube u CSP-u ostaju dok se ne odluči gdje ide intro video (P1.ABOUT.05). Nijedan objavljeni sadržaj ih trenutno ne koristi.

### Izuzetak za video pacijenta
AGENTS.md §7 zabranjuje lične podatke pacijenata na snimcima. `avicena-smile.mp4` prikazuje zube, a pred kraj i cijelo lice jednog pacijenta klinike. Zijad je potvrdio da je pacijent pristao i na prikaz u ovom portfoliju i odobrio objavu. Izuzetak važi samo za taj video. Ime pacijenta nije u imenu fajla, tekstu ni posteru, a na posteru je samo osmijeh.

## Odbačeno
- **R2 bucket:** repo bi ostao mali i ne bi bilo granice od 25 MiB, ali traži poseban bucket i poseban upload za svaki video.
- **HLS ili Cloudflare Stream:** kvalitet se prilagođava vezi, ali traži dodatnu biblioteku ili plaćeni servis. Videi traju 30–80 sekundi.
- **Fajl direktno iz `public/`:** ne radi u Safariju (gore).

## Posljedice
- Oko 76 MB videa (48 MB iz P2.WORK.07 i 28 MB iz P2.WORK.05) trajno ostaje u historiji javnog repoa, i nakon brisanja fajla. Ako pacijent povuče pristanak, video se odmah skida sa sajta, a uklanjanje iz historije je posebna radnja koju odobrava Zijad.
- Fajl mora biti manji od 25 MiB (granica Cloudflarea). To provjeravaju skripta i `tests/unit/content/project-videos.test.ts`.
- Svako puštanje i premotavanje troši Worker zahtjeve. Ruta nema rate limit, jer su fajlovi javni i ionako dostupni kao statika.
- Nema prilagođavanja kvaliteta sporoj vezi.
- Imena fajlova nemaju hash, pa zamijenjen video može do 24 sata ostati u kešu browsera.
