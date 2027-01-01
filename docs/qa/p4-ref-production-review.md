# P4.REF: završna provjera na produkciji

Datum: 2026-12-30 · Agent: claude · Verzija na produkciji: `5f80d80` (PR 282). Ovo zamjenjuje napomene "provjera blokirana" u `docs/handoff/p4-ref-*.md`.

## Šta je provjereno

| Provjera | Rezultat |
|---|---|
| CI na `main` (`5f80d80`) | Zelen: lint, tipovi, unit, build, E2E (Chromium, WebKit, Pixel 7, iPhone 15), vizuelni snapshoti |
| 26 stranica na 320, 375, 768, 1280 i 1920 px | Nema horizontalnog skrola ni teksta izvan margina |
| axe (WCAG 2.2 A i AA) na 375 i 1280 px | 0 grešaka na svih 26 stranica |
| Konzola | Čista. Izuzetak: Turnstile u headless Chromiumu javlja "No available adapters" na `/contact` i `/guide/web-app-cost` |
| Interni i vanjski linkovi, sidra, JSON-LD sintaksa | Ispravno. LinkedIn odbija automatske zahtjeve (999), pa taj link nije potvrđen |
| Tekstovi svih stranica (osim pravnih) | Pročitani; dvije ispravke u FAQ-u |
| Work filteri, `#type=` linkovi za kalkulator, uvećanje slika (Esc, povratak fokusa), 0 zahtjeva za video prije klika | Radi na produkciji |
| FX na grafičkoj GTX 1050 Ti: prelazi, let, prsten, slike, lice, skrol | Prolazi (lokalni dev server) |
| Pokretanje FX-a (`fx-boot`) | Prolazi u CI-u. Lokalno na grafičkoj jedan test nije prošao: na dev serveru je status ostao "loading" duže od 5 s. Na produkciji je ista provjera statusa prošla |
| FPS u sekcijama za čitanje (high, medium, low) | 60 na sva tri nivoa |
| Memorija na produkciji (50 navigacija + 10 min mirovanja) | JS heap +6,2 % (granica 10 %), memorija grafičke +0 % |
| Kontrast teksta iznad živog vortexa | Najmanje 4,72:1 za običan i 3,31:1 za veliki tekst |

## Šta je nađeno i ispravljeno

1. **Zatamnjen tekst dok se vidi poster** (reduced motion, bez WebGL-a, bez JS-a i prve sekunde učitavanja): podloga bloka je prelazila preko zadnjeg reda bloka iznad. Podloga je sada ispod teksta; regresioni test je u `tests/e2e/fx-shield.spec.ts`.
2. **Podnožje:** dostupnost i lokalno vrijeme su padali u drugi red i stajali neporavnato. Sada su u istom redu s linkovima.
3. **FAQ:** jezici usklađeni s About stranicom (osnovni njemački) i ispravljena fraza "agree on".
4. **Vizuelni test** je mogao uslikati stranicu prije nego se učita poster (CSS pozadina). Sada čeka poster.

## Nije provjereno

- Stvarni telefon: swipe na testimonijalima i video na iPhoneu provjereni su samo u emulaciji.
- Slanje forme i emaila na produkciji nije ponavljano; PR 282 nije mijenjao server.
