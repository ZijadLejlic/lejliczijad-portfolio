# P1.FACE.16: Hero kao portret

Zijad je izabrao skicu A i odobrio izgled na slikama 2026-12-24. Odluka: [ADR-024](../../adr/024-hero-portrait.md). Tehnika: [tech.md §7.4](../../../tech.md).

| Fajl | Šta prikazuje |
|---|---|
| [desktop.webp](desktop.webp) | Hero na 1440 × 900 |
| [phone.webp](phone.webp) | Hero na 390 × 844 |
| [768-1920-375.webp](768-1920-375.webp) | Tablet, široki ekran i mali telefon |
| [scroll-1280.webp](scroll-1280.webp) | Skrol na 0, 250, 500 i 900 px: glava, raspad, let, naslov projekata |
| [hero-1280.mp4](hero-1280.mp4), [hero-phone.mp4](hero-phone.mp4) | Pojavljivanje, okretanje prema mišu, skrol dolje i nazad |

Na snimcima je samo oblak tačaka koji sajt ionako prikazuje, bez teksture skena.

## Izmjereno

Izgrađeni sajt, headless Chromium s Metalom na Apple M4, high tier:

| Provjera | Rezultat |
|---|---|
| FPS u mirovanju i pri skrolu (1280 × 800, 1920 × 1080, 390 × 844) | 60 |
| Kontrast teksta preko glave (360, 375, 414, 768, 1280, 1920 px) | AA |
| `face.bin` | 280.040 B sirovo (limit 300 KB), 180.438 B Brotli (limit 200 KB) |
| FX kod (gzip) | 178,0 KB (limit 180 KB) |
| Memorija grafičke kartice nakon povrataka na Home | 15,34 MB, ne raste |

Slika s telefona je od 2026-12-25: 35.000 sitnijih tačaka i puna oštrina ekrana (tech.md §7.2 i §7.6). Video s telefona je snimljen prije toga, s krupnijim tačkama. Na pravom telefonu ovu verziju još niko nije probao.
