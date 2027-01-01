# Handoff: P2.SRV.04 Website development (nacrt copyja)

> **Objavljeno (2026-12-25):** važeći tekst je `src/content/services/website-development.mdx`; ovaj nacrt je samo historija odluka.

> Status: **nacrt za Zijadov pregled**, nije u build-u. Stranica `src/content/services/website-development.mdx` se pravi tek kad postoje projekti (vidi "Blokada").
> Copy je na US English (AGENTS.md §2, §7). Ostatak dokumenta je na bosanskom.

## Blokada i sljedeći korak

- `relatedProjects` traži 2–3 reference na postojeće projekte (`src/content/schemas/services.ts`). `src/content/projects/` je prazan (P0.CNT.03–08 i P1 case studyji nisu gotovi), pa MDX sada ruši build.
- **Sljedeći korak:** kad postoje projekti, napraviti `website-development.mdx` iz sekcije "Frontmatter" ispod (zamijeniti `TODO(content)` ID-jeve).
- **Odluka (Zijad, 2026-12-17):** na ovu stranicu idu čisti website projekti: **APS Aluminium** (aps-aluminium.ba), **Promax Home** (promaxhome.ba) i **Aligner** (aligner.ba, bit će live do kraja decembra 2026). Case studyji za njih su P2.WORK.01–03 (kratki). Limont, KP Bau i Karamujić Petrol ne idu ovdje (na njihovim case studyjima piše da su sajt i app zajedno).
- **Šta fali za te tri:** `content/intake/short-projects.md` ne postoji (P0.CNT.08: po 2–3 rečenice, linkovi, slike) i ne postoje P2.WORK.01–03. Aligner se ne može objaviti prije nego sajt bude live. Ako do tada ne bude, treba nam drugi projekat ili samo 2 projekta (minimum sheme je 2).
- Potvrđeno za buduće case studyje: na Limontu, KP Bau i Karamujić Petrolu radio je sam kao full-stack developer. KP Bau: Zijad kaže da "evidencija tendera i rokova" postoji, ali nije rekao gdje; kod je ne pokazuje (`content/intake/kp-bau-notes.md`), pa treba dodatno pitanje prije P1.WORK.17.
- `fromPrice` namjerno izostavljen: `content/intake/pricing.md` je DRAFT bez odobrenja (P2.EST.01). Bez njega stranica piše "book a call for a quote".

## Ključne riječi (iz `docs/seo/keywords.md`, PR #159; volumeni su `TODO(verify)`)

Primarna: `freelance web developer`. Sekundarne: `business website development`, `website developer for small business`, `custom website design and development`, `english speaking web developer Germany`, `freelance web developer UK`.
Ne koristiti ključne riječi drugih stranica (npr. `custom web application development`).

## Pitanja za Zijada (činjenice koje nemam)

1. ✅ Dizajn (Zijad, 2026-12-17): radi po klijentovom dizajnu, po primjerima koji se klijentu sviđaju, ili sam dizajnira.
2. ✅ CMS, održavanje i pisana ponuda: nudi sve (Zijad, 2026-12-17).
3. ✅ Vremenska zona: radi u bilo koje vrijeme, zona nije bitna; copy ne spominje CET (Zijad, 2026-12-17).
4. ✅ Tehnologije (Astro, Next.js, TypeScript, Tailwind, Supabase), hosting, forma za upite i analitika bez kolačića: potvrđeno (Zijad, 2026-12-17).
5. ❓ Trajanje tipičnog projekta (shema ga nema; ne objavljujem broj). Ne blokira.
6. ✅ Sadržaj: klijent donosi tekstove (expert u svojoj branši), Zijad piše na zahtjev (Zijad, 2026-12-17).

## Frontmatter (kad projekti postoje)

```yaml
slug: website-development
title: Website Development
h1: Freelance web developer for business websites
summary: >-
  I build fast, search-friendly business websites, from a one-page
  launch to a full multi-page site, and I stay with you after launch.
deliverables:
  - A custom-designed, responsive website that works on phones, tablets and desktops
  - Clean page structure, metadata and structured data so search engines understand your business
  - A contact or quote form that sends enquiries straight to your inbox
  - Fast loading pages, tested for speed and accessibility before launch
  - Analytics without cookie banners where possible
  - Hosting and domain setup, plus a handover you can follow
audience:
  - Small businesses that need a professional website to win customers
  - Companies replacing an old or slow website
  - Founders who need a launch site before the product is ready
  - Teams in other countries who want one English-speaking developer to own the work
process:
  - title: Discovery call
    description: We talk about your business, your customers and what the site must achieve. You get a clear scope and a written quote.
  - title: Structure and design
    description: I map the pages and refine the key messages with you. Then I work from your existing design, from examples you like, or I design the look and feel myself, and you review it before I build.
  - title: Build
    description: I build the site, connect forms and analytics, and share a preview link so you can follow progress.
  - title: Review and launch
    description: We fix feedback together, I test speed, accessibility and search basics, then launch on your domain.
  - title: Support after launch
    description: I stay available for fixes and updates. Ongoing maintenance is optional.
tech:
  - Astro
  - Next.js
  - TypeScript
  - Tailwind CSS
  - Supabase
  - Webflow
relatedProjects:
  - TODO(content): project id 1
  - TODO(content): project id 2
  - TODO(content): project id 3 (optional)
seo:
  title: TODO(content): <=60 chars, e.g. "Freelance Web Developer for Business Websites"
  description: TODO(content): 140-160 chars with "freelance web developer"
```

## Intro (tijelo MDX, problem klijenta)

Your website is often the first place a customer decides whether to trust you. If it loads slowly, looks dated or hides how to contact you, that customer leaves.

I build business websites that load fast, read clearly and make the next step obvious. You work with me directly, from the first call to launch, and I explain each decision in plain language.

## FAQ (6 pitanja, odgovori bez brojki)

**How much does a website cost, and how long does it take?**
It depends on the number of pages, the amount of custom design and any extra features such as a blog or booking. After a short call I send a written quote, so you know the price before work starts. The timeline depends on the scope and on how quickly we agree on content and feedback, and I update it if the scope changes.

**Do you design the website too?**
Yes, or I can work from your design. If you already have one, I build from it. If you have examples you like, I use them as a starting point. If you have neither, I design it myself and you approve it before I build.

**Do you write the content?**
Best results come when you bring the content. You know your business and customers better than anyone, so the words should come from you. I can write it if you prefer, and I help with page structure and key messages either way. You approve every page before launch.

**Will people find my website on Google?**
I build in the basics search engines need: clean structure, fast pages, titles and descriptions, and structured data. Rankings depend on competition and ongoing effort, so I do not promise a position.

**Can I update the website myself?**
Yes, if you want to. I can add a simple way to edit content, or I can handle updates for you. We decide this in the discovery call.

**Do you work with clients outside your own country?**
Yes. I work in English and I adapt to your hours, so your time zone is not an obstacle.

## Provjera (nacrt)

- Nema brojki, imena klijenata ni testimonijala u nacrtu (AGENTS.md §7).
- Zabranjeni buzzwordi: nijedan. Broj FAQ pitanja: 6 (shema traži 4–6).
- Nije pokrenut build ni test, jer se nijedan fajl ne dodaje u `src/`.

## Odgovori o website projektima (Zijad, 2026-12-17; sirovi podaci za P0.CNT.08)

| Projekt | Tip | Uloga | Još fali |
|---|---|---|---|
| APS Aluminium (aps-aluminium.ba) | Prezentacija firme | Dizajn i razvoj | čime se klijent bavi, ključne stranice, funkcije, godina |
| Promax Home (promaxhome.ba) | Prezentacija firme + katalog proizvoda | Dizajn i razvoj | isto |
| Aligner (aligner.ba) | Landing page | Dizajn i razvoj | čime se klijent bavi, datum lansiranja ("do kraja mjeseca"), funkcije |

### Detalji (Zijad, 2026-12-17)
- **APS Aluminium:** proizvodnja i prodaja alu i PVC stolarije, garažna vrata, ograde i sl. Sajt: usluge, galerija radova, forma za upit.
- **Promax Home:** proizvodnja i prodaja stolica. Sajt: katalog po kategorijama.
- **Aligner:** sajt za informisanje o tome kako funkcionišu aligneri i kako doći do njih; cilj je upit za konsultaciju. Datum lansiranja još nije poznat.
- Screenshotove sa javnih sajtova snima agent (Aligner tek kad bude live).
- **Godine i stack:** APS Aluminium 2024 (Webflow), Promax Home 2024 (Webflow), Aligner 2026 (Astro + Tailwind, lansiranje do kraja 2026). Trajanje nije navedeno.
- **Aligner klijent:** Idriz Karamujić (isti kao Poliklinika Avicena), druga firma.
- **Rezultati:** nema brojki; case studyji opisuju šta je napravljeno, bez rezultata.
- **Webflow:** Zijad kaže da se iskreno navede (tech lista usluge + "built in Webflow" u case studyjima APS i Promax). `Webflow` je dodan u frontmatter.
- **Trajanje:** APS i Promax 1–3 mjeseca. Oba su live, Zijad ih ne održava (nema tvrdnje o održavanju, a live link ide).
- **Aligner rok:** Zijad kaže da će biti gotov do kraja 2026; stranica čeka sva tri projekta.
