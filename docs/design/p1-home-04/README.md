# P1.HOME.04: prsten s logotipima klijenata

Umjesto ravne trake, 8 logotipa kruži po prstenu od čestica oko naslova. Zijad je 2026-12-28 tražio traku „u stilu novog vortexa i animacija“ i ostavio smjer agentu. Tehnika: [tech.md §7.3](../../../tech.md#73-vortex-simulacija), „Prsten klijenata“.

- `ring-1280.webm` i `ring-375.webm`: od heroja do tunela prema projektima, snimljeno na dev serveru.
- `ring-375.jpg`, `ring-768.jpg`, `ring-1280.jpg`, `ring-1920.jpg`: prsten u mirovanju stranice.
- `hover-1280.jpg`: miš na logotipu. Prsten stane, ostali logotipi se priguše.

## Logotipi

Izvori su u `content/intake/logos/`. Pola ih na crnoj podlozi nestaje (APS, Promax, dio Karamujić Petrola i KP Baua), pa su svi u `src/content/clients/` jednobojni i svijetli. Oblik nije mijenjan: tamniji dijelovi originala su providniji, a kod Avicena Alignera i Rezervacije je izdvojen crtež iz obojene podloge. `astro:assets` ih servira kao AVIF i WebP.

Logo Rezervacije je samo 61×61 px (stari sajt), pa je na 2x ekranu mekši od ostalih.

## Izmjereno (2026-12-28, GTX 1050 Ti, headless Chromium na GPU-u, dev server)

Skrol od heroja do prstena, mirovanje i skrol do projekata. Konzola je čista i nema horizontalnog skrola.

| Ekran | FPS | p99 frame |
|---|---|---|
| 1280×800 | 59 | 16,8 ms |
| 1920×1080 | 60 | 16,8 ms |
| 768×1024 | 60 | 16,8 ms |
| 375×812 | 59 | 16,8 ms |

FX chunk: +0,8 KB gzip (mjereno zasebnim Vite buildom, prije i poslije).

Nije provjereno: stvarni telefon, Safari i Firefox s uključenim FX-om, `fx-memory`.
