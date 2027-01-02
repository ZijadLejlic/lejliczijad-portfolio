# P6.REF.37 — Analytics & conversion tracking

## Status

Djelimična implementacija (Zijad, varijanta A, 2027-01-02). Postojeći Umami Cloud i Cloudflare Web Analytics ostaju; ništa se ne šalje stvarnim korisnicima tokom testova. Nema novih skripti treće strane, kolačića ili identifikatora posjetioca.

| Događaj | Signal / svojstva |
|---|---|
| `project_open` | Klik internog linka ka case studyju, `slug` (EN/BS); promjena jezika istog projekta ne broji se; nije dokaz učitavanja stranice |
| `testimonial_view` | Vidljiva sekcija, `page`; jednom po vrsti sekcije i page viewu |
| `video_play` | Self-hosted: nativni playing, `id`; jednom po id-u/page viewu. LiteYouTube: postojeći signal otvaranja iframea |
| `video_completed` | Nativni ended nakon playing, `id`; jednom po id-u/page viewu, i ako je posjetilac premotao do kraja |
| `estimate_started`, `estimate_step`, `estimate_completed` | Postojeći funnel; fiksna oznaka koraka, bez odgovora i cijena; jednom po koraku |
| `estimate_email_sent` | Prihvaćeno slanje rezultata, bez email adrese |
| `estimate_contact_click` | Klik na CTA za konsultaciju; nezavisno od prethodnog rezultata; zadržan i postojeći `cta_book_call_click` (location: estimate) |
| `cal_booking_opened` | Otvaranje kalendara ili Cal.com linka; tip poziva, ne potvrda rezervacije |
| `contact_submit_success` | Tek nakon uspješnog odgovora endpointa, bez PII |
| `profile_link_click` | Klik tačno konfigurisanog GitHub/LinkedIn profila, samo `platform` |
| `meet_me_open`, `outbound_live_project`, `lead_magnet_submit` | Zadržani postojeći signali |
| `resume_download` | Definisano ranije; nije spojeno dok nema odobrenog javnog CV-a |

## Umami funnel

Zadržati postojeći Project to calendar (`project_open → cal_booking_opened`). Predloženi zasebni funnelovi za Zijadov dashboard nakon objave: `estimate_started → estimate_completed → estimate_contact_click → cal_booking_opened`; `project_open → contact_submit_success`; `video_play → video_completed` filtriran na self-hosted ID-ove. Dashboard nisam mijenjao. Klik na kontakt, otvaranje kalendara i uspješan kontakt nisu isto što i završena rezervacija. Booking completion se ne šalje bez pouzdane potvrde. U budućnosti kod video testimonijala dodati `testimonial_video_play` tek kada postoji stvarni video i potvrđen javni ID; About video može koristiti postojeće video događaje. CV povezati sa stvarnim downloadom (`resume_download`), ne klikom na zamjenski link.

## Privatnost

Dodani događaji nose samo fiksnu oznaku platforme, javni ID videa ili ništa; postojeći production-only tracker, DNT, CSP i isključenje hash fragmenta su netaknuti. Privacy Policy već opisuje anonimne događaje kao primjere. Radi transparentnosti predložiti Zijadu dopunu te sekcije prije merge-a (nacrt, pravni tekst nije izmijenjen): “I also count clicks to my public professional profiles, video playback and when a self-hosted video reaches its end, and clicks from the estimate result to the contact page. I do not collect what you type or the amount of the estimate through analytics.”

## Provjere i nastavak

- Izmijenjeni TS i testovi prolaze ciljani ESLint i Prettier. Astro typecheck: 0 grešaka i 0 upozorenja (2 postojeća hinta).
- Svih 21 unit testova u izolovanoj Node Vitest konfiguraciji za analytics, Umami i Estimate funnel prolazi. Standardni Vitest config pokreće Cloudflare inspector koji sandbox blokira.
- `pnpm check` pada na postojećim skriptama u `.output/` (14 grešaka i 10 upozorenja). Build: `listen EPERM 0.0.0.0:9229`; brzi E2E ne može pokrenuti dev server. Novi E2E testovi napisani, nisu izvršeni. Nisu potvrđeni stvarno ponašanje browsera ni podaci u produkcijskom Umamiju.
- Zbirna grana je već sadržala necommitovane izmjene drugih taskova; .git je read-only u ovom okruženju. Nema commita, pusha, PR-a ni deploya. Task ostaje [~].

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/analytics.spec.ts tests/e2e/estimate.spec.ts tests/e2e/video-player.spec.ts
```

U lokalnom okruženju provjeriti i EN/BS klikove, browser konzolu, video playing/ended na uređaju koji dekodira H.264 (bez slanja stvarnih formi/rezervacija), potvrditi privatnost s Zijadom, zatim napraviti vlastiti commit. Provjera Umamija nakon odobrenog merge-a.
