# P4.REF.15 — Testimonials redesign

Datum: 2026-12-30 · Status: implementirano, čeka browser provjeru.

- `TestimonialCard.astro`: engleski prijevod je prvi, doslovni original je u zatvorenom nativnom `details` s "Read original (Bosnian)". Smanjeni su padding i razmaci, standardni avatar je manji, a autor, kompanija, dekorativni logotip i link na projekat su u sažetom footeru kartice. Nema rezanja teksta ni novih fotografija.
- `Testimonials.astro` uzima postojeće reference na projekte i logotipe iz kolekcije klijenata (ID odgovara slugu projekta, kao u Clients sekciji). Link se prikazuje samo ako je projekat dostupan na Homeu. Svih šest izjava već ima referencu na objavljeni projekat. Sekcija koristi kompaktni spacing.
- `Quote.astro` prikazuje prijevod prvi i isti nativni disclosure unutar case studyja radi dosljednosti. JSON-LD i originalnih šest JSON fajlova s tekstovima nisu mijenjani.
- Slider je i dalje nativni horizontalni scroll sa snapom, bez autoplay-a i bez nove JS logike. Disclosure i link rade bez JS-a. Izbor je zadržati postojeće kartice u jednom redu i postojeće kontrole umjesto uvođenja novog carousela.

## Provjera

- 81 ciljani unit test (testimonial, case-study i testimonials-clients schema) prolazi uz privremeni Vitest/Astro config bez Cloudflare adaptera i s MDX integracijom. `pnpm typecheck` prolazi (0 grešaka, 0 upozorenja, 2 ranija hinta). Ciljani ESLint, Stylelint, Prettier i `git diff --check` prolaze.
- E2E pokriva svih šest doslovnih izjava i prijevoda, linkove i logotipe, Enter/Space, fokus na kasniji link, axe s otvorenim originalom, no-JS navigaciju i širine 320/375/1280 px. Postojeći slider testovi pokrivaju strelice, ponašanje na skrol, status i no-JS.
- `pnpm check` pada na postojećih 14 lint grešaka i 10 upozorenja u `.output/`; `pnpm build` pada na `listen EPERM 0.0.0.0:9229`; E2E dev server se ne pokreće. Zato swipe (posebno na stvarnom telefonu), tastatura, axe, vizuelni prikaz, konzola, overflow i vizuelni baseline nisu potvrđeni u browseru.
- Izmjene ostaju na postojećoj refinement grani; git metadata je read-only, bez commita i PR-a. Task ostaje [~].

## Nastavak

```sh
pnpm check
pnpm build
pnpm test:e2e:fast tests/e2e/testimonial.spec.ts tests/e2e/home-testimonials.spec.ts
```

Pregledati Home na 375 i 1280 px: kartice zatvorene i s otvorenim originalom, vidljivost logotipa, tab fokus na off-screen karticama, swipe na telefonu i konzolu. Pregledati isti disclosure u case studyju, pa ažurirati vizuelni baseline nakon pregleda.
