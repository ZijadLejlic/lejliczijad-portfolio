# P1.HOME.01: Copy za hero (3 varijante)

> Status: **izabrana varijanta B** (Zijad, 2026-12-07). Tekst se koristi doslovno u P1.HOME.02.
> Tekst sajta je US English (AGENTS.md §2), ostatak dokumenta je bosanski.

## Šta je poznato, a šta nije

Copy se oslanja **samo** na činjenice iz `prd.md` i `tech.md`: Zijad je full-stack developer; radi web aplikacije, web sajtove, promo i edukativna videa; radi direktno s klijentom (jedna osoba); vremenska zona CET; besplatan intro poziv od 15 min; prvi veliki projekat je sistem za polikliniku (Avicena).

Namjerno **nema**: godina iskustva, broja projekata ili klijenata, država klijenata, rezultata (Q7 je otvoren, `content/intake/` je prazan), niti tvrdnji o industrijama osim poliklinike. Kad stignu odgovori iz upitnika, varijante se mogu konkretizovati.

## Okvir (isti za sve tri)

- Hero smjer C · Off-axis (prd.md §13): H1 u Clash Display 600, tekst usidren dolje lijevo, mono labele u uglovima.
- CTA: primarni `Book a call`, sekundarni `View work`, tercijarni `Meet me` (skriven dok nema videa, P1.HOME.03).
- Mono labele u uglovima (iste za sve): `Full-Stack Developer` i živi sat `CET · HH:MM`.
- H1 je kratak (≤ 8 riječi): na 320 px display veličina je 40 px, pa se dugačak naslov prelama u 5+ redova.
- Ključna riječ `full-stack developer` je u labeli, podnaslovu i `<title>`, ne mora biti u H1.

## Varijanta A · Posao, ne tehnologija

| Element | Tekst |
|---|---|
| H1 | **Custom software for the way your business actually works.** |
| Podnaslov | I'm Zijad Lejlić, a full-stack developer. I build web apps and websites, and I handle design, code and launch myself, so you talk to one person. |
| Meta description (155) | I build custom web apps and websites for businesses, from first call to launch. Full-stack developer Zijad Lejlić: design, code and launch with one person. |

Za koga je najjača: P1 (vlasnik biznisa) i P5 (IT manager). Govori o korisnosti, ne o stacku. Rizik: "custom software" je generičan izraz; razliku prave case studyji ispod.

## Varijanta B · Jedan čovjek, cijeli proizvod

| Element | Tekst |
|---|---|
| H1 | **One developer. The whole product.** |
| Podnaslov | Full-stack developer building web apps, websites and the videos that launch them. You work with me directly, from the first call through launch and support. |
| Meta description (159) | Full-stack developer Zijad Lejlić builds web apps, websites and promo videos. Work directly with one developer, from the first call through launch and support. |

Za koga je najjača: P3 (PM u agenciji) i P2 (founder), jer odgovara na strah "nestat će usred projekta" kroz direktnu komunikaciju. Najkraći H1, najbolji na mobilnom. Rizik: ne kaže ništa o tome *šta* se gradi dok se ne pročita podnaslov; "support" obećava ono što Process stranica (P2.PAGES.01) tek definiše.

## Varijanta C · Iz Excela u aplikaciju

| Element | Tekst |
|---|---|
| H1 | **Your business, built for the web.** |
| Podnaslov | I'm Zijad, a full-stack developer working in CET. I build custom web apps and websites for businesses that have outgrown spreadsheets and templates. |
| Meta description (160) | Zijad Lejlić is a full-stack developer who builds custom web apps and websites for businesses that have outgrown spreadsheets. Book a free 15-minute intro call. |

Za koga je najjača: P1 i P2, jer prepoznaju sebe ("papir, Excel, stari sistem", prd.md §8.2). Rizik: "outgrown spreadsheets" je pozicioniranje koje treba potvrditi da stvarno opisuje većinu Zijadovih projekata; ne odgovara promo videima.

## Zajedničko za sve varijante

- **`<title>` (59 znakova):** `Zijad Lejlić — Full-Stack Developer for Web Apps & Websites` (već određen u tech.md §12.1).
- **Alt/aria:** H1 i podnaslov su običan tekst (LCP je H1), lice od tačaka je dekorativno (`aria-hidden`).
- **Zabranjeni buzzwordi** (AGENTS.md §7) nisu korišteni.

## Šta treba od Zijada

1. Izbor varijante (A, B ili C) ili kombinacija (npr. H1 iz B, podnaslov iz C).
2. Potvrda da je "design, code and launch myself" (A) i "support" (B) tačno kako Zijad radi.
3. Za C: da li "outgrown spreadsheets" opisuje projekte koje želi privući.

Nakon izbora: `TODO(content)` u `src/pages/index.astro` ostaje do P1.HOME.02 (hero sekcija), a tekst se tamo koristi doslovno.
