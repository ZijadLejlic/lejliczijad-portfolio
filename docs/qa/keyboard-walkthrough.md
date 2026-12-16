# P1.QA.04: ručni test samo tastaturom (F1 i F5)

Datum: 2026-12-16 · Browser: Chromium (Playwright, samo `keyboard.press`, bez miša) · `pnpm dev`, `?fx=off` · Širine: 1280 i 375 px.
Cal.com i YouTube su stubirani (provjerava se naš kod, ne njihov sadržaj).

## F1: Google → usluga/case study → testimonijal → "Book a call" → `/contact` → Cal.com

| # | Korak (tastatura) | Rezultat |
|---|---|---|
| 1 | Prvi `Tab` na Home | ✅ "Skip to main content" |
| 2 | `Enter` na skip linku | ✅ fokus na `main#main-content`, hash `#main-content` |
| 3 | Redoslijed fokusa Home (1280): skip → logo → 5 nav linkova → Book a call → hero CTA-ovi → footer | ✅ prati vizuelni redoslijed, 0 zamki, svi imaju vidljiv fokus (outline/shadow), meta ≥ 40 px visine |
| 4 | Isto na 375: header ima "Open menu" dugme umjesto nav linkova | ✅ |
| 5 | `Enter` na "Book a call" (header) | ✅ vodi na `/contact`, fokus na `h1` ("Let's talk about your project") |
| 6 | Redoslijed fokusa `/contact`: header → 2 call kartice → 10 polja forme → Send → email → footer | ✅ logičan, sva polja dostižna |
| 7 | `Enter` na "Book an intro call" | ✅ otvara se Cal dijalog, fokus na "Close booking calendar", iframe ima `title` |
| 8 | `Tab` kroz dijalog | ✅ close → iframe → "Open on Cal.com instead" → close (fokus ne bježi iza dijaloga) |
| 9 | `Esc` | ✅ dijalog se zatvara, fokus se vraća na "Book an intro call" |
| 10 | Prazna forma, `Enter` na "Send message" | ✅ fokus na prvo polje s greškom (`contact-name`), `aria-invalid` na 6 polja, `aria-describedby` pokazuje na poruku greške |
| 11 | Mobilni meni (375): `Enter` na "Open menu" | ✅ fokus ulazi u meni, `Tab` ostaje u meniju (ciklus), `Esc` zatvara, fokus na "Open menu", `aria-expanded=false` |

## F5: Hero → "Meet me" → modal s videom → "Book a call"

Na živom heroju dugme ne postoji dok `site.introVideoYoutubeId` nije postavljen (video nije snimljen, P1.ABOUT.04–05). Test je rađen na `/_dev/ui#hero-meet-me` (demo ID).

| # | Korak | Rezultat |
|---|---|---|
| 1 | `Enter` na "Meet me" | ✅ modal se otvara, fokus na "Close intro video" |
| 2 | `Tab` ciklus | ✅ Play → Book a call → Close → Play (zamka radi u oba smjera, `Shift+Tab` ispravan) |
| 3 | `Enter` na Play | ✅ kreira se jedan iframe, fokus u playeru |
| 4 | `Esc` dok je fokus u playeru | ⚠️ ne zatvara modal (poznato ograničenje cross-origin playera, tech.md §6.3; zatvara se X dugmetom, pokriveno u `meet-me.spec.ts`) |
| 5 | `Enter` na "Book a call" u modalu | ✅ vodi na `/contact`, modal zatvoren, fokus na `h1` |

## Nije pokriveno
- **F1 početak (usluga, case study, testimonijal):** ne postoji nijedna stranica (kolekcije `services`, `projects`, `testimonials` su prazne). Tok je testiran od Home do Cal-a. Ponoviti kad postoje (P1.SERV, P1.WORK).
- **F5 na živom heroju:** vidi gore, čeka video.
- Pravi Cal.com i YouTube (stubirani), Safari/Firefox (CI ih vrti za postojeće specove, ovaj ručni prolaz je samo Chromium), pravi tastatura na mobilnom.
- Devtools: 9 linkova iz headera i footera vode na 404 jer stranice još ne postoje (`PENDING_ROUTES`, P1.QA.07); fokus na njima radi, ali odredišta nema.
- Dev toolbar (`astro-dev-toolbar`) hvata 4 `Tab`-a samo u `pnpm dev`; u produkcijskom buildu ga nema.

## Nalazi
Nijedan bloker. Jedino ograničenje je Esc u YouTube playeru (poznato, ima zaobilazak).
