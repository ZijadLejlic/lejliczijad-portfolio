# Draft: Limont case study (P1.WORK.14)

> **Status: nacrt za Zijadov pregled (P1.WORK.15).** Ne ide u build: `src/content/projects/limont/index.mdx` se dodaje kad stignu slike (P1.WORK.16), jer shema traži `cover` i `thumb`.
> Copy je US English. Činjenice: `content/intake/limont-questionnaire.md` (Zijadovi odgovori 2026-12-15 i 2026-12-21) i `limont-notes.md` (kod repoa, 2026-12-16). **Nijedna brojka nije izmišljena.** Brojke "20 godina" i sl. s klijentovog starog sajta se ne koriste kao moji rezultati.
> Napomena o redoslijedu: P0.CNT.05 nije označen `[x]` jer upitnik još ima rupe (vidi dolje); nacrt je pisan na Zijadov izričit zahtjev.

## Otvoreno prije objave

1. ❓ **Godina:** Zijad kaže 2025, a repo je kreiran 2026-09-19 (zadnji push 2026-10-02). Nacrt koristi 2025 (Zijadova odluka). Ako je 2025 rad na starijem repou, ostaje; inače ispraviti u `year`.
2. ❓ **Ponude i predračuni:** Zijad potvrđuje da sistem ima ponude i predračune, ali ih u kodu nisam našao (tu su faktura i otpremnica). Tekst ih navodi na jednom mjestu (solution blok 1) na osnovu Zijadove potvrde. Ako ih nema, izbaciti.
3. ❓ **Usluge u frontmatteru:** `web-app-development`, `website-development`; `seo` je dodan jer repo potvrđuje SEO migraciju (redirecti, schema, sitemap). Potvrdi.
4. ❓ **Tipičan dan korisnika i uređaji:** nije odgovoreno (upitnik: "NE ZNAM"). Sekcija "Who uses it" ne tvrdi tipičan dan.
5. ❓ **Opisi po funkciji i screenshotovi:** čekaju fajlove (demo podaci) i potvrdu da nema pravih ličnih podataka.
6. ❓ **Šta je klijenta natjeralo na projekt i slika "prije" aplikacije:** nepoznato. "Prije" je samo stari Webflow sajt (zadnji publish 2023-03-27), čije su činjenice iz klijentovog PRD-a.
7. ❓ **Keyword mapa:** `src/data/keyword-map.ts` nema red za Limont; seo.keywords ispod treba potvrditi (P2.SEO.02 pravilo: jedna riječ, jedna stranica).
8. ❓ **Uloga:** "Solo full-stack developer" u upitniku je označena TODO (potvrditi); Zijad je potvrdio da je sve njegov rad.

## Frontmatter (nacrt)

```yaml
title: 'Limont: a website and an invoicing system for a sheet-metal company'
slug: limont
client:
  name: Limont
  country: Bosnia and Herzegovina
  industry: Sheet-metal production, sales and installation
type: app # TODO(content): app or website? site + internal system; "app" fits the invoicing system
format: full
featured: true
order: 3 # TODO(content): confirm order on /work
year: 2025
duration: 1–3 months
role: Solo full-stack developer
services:
  - web-app-development
  - website-development
  - seo
stack:
  - Next.js
  - React
  - TypeScript
  - Tailwind CSS
  - Supabase
  - Resend
  - Vercel
summary: 'A public website and an internal system for a sheet-metal company: quote requests online, invoices and delivery notes as PDFs.'
outcome: A new website that brings in inquiries, and one system where Limont issues and tracks its invoices and delivery notes.
liveUrl: https://limont.ba
cover: ./cover.webp # TODO(content): P1.WORK.16
coverAlt: TODO(content)
thumb: ./thumb.webp # TODO(content): P1.WORK.16
thumbAlt: TODO(content)
# metrics: intentionally omitted. No numbers exist (questionnaire section 7).
testimonial: limont-owner # src/content/testimonials/limont-owner.json (see below)
seo:
  title: 'Limont: Sheet Metal Company Website and Invoicing'
  description: 'Case study: I built a new website and an internal invoicing system for Limont, a sheet metal company, with quote requests, PDF invoices and delivery notes.'
  keywords:
    - sheet metal company website
    - invoicing system for small business
    - delivery note and invoice PDF generator
    - Limont
publishedAt: 2026-12-21 # TODO(content): set on publish
draft: true
```

Limiti (provjereno brojanjem): `seo.title` 49 (≤ 60), `seo.description` 155 (140–160), `summary` 126 (≤ 160).

## Body (MDX, redoslijed iz prd.md §7.3)

### 1. Hero
**Naslov:** Limont: a website that brings inquiries, and one system for invoices and delivery notes
**Ishod (jedna rečenica):** Limont now has a website where customers can request a quote, and an internal system where the team issues invoices and delivery notes as PDFs.
Slika: TODO(content), P1.WORK.16.

### 2. Summary kartica
- **Client:** Limont
- **Industry:** Sheet-metal production, sales and installation
- **Services:** Web app development, website development, SEO
- **Timeline:** 1–3 months (2025)
- **Stack:** Next.js, React, TypeScript, Tailwind CSS, Supabase, Resend, Vercel
- **Role:** Solo full-stack developer
- **Live link:** limont.ba (the public website; the system itself is not public)
- **Key result:** Quote requests now arrive online, and invoices and delivery notes live in one place.

### 3. The challenge
Limont is a small company in Brka, near Brčko, that makes, sells and installs sheet-metal work. Its public website was a Webflow site, last published in March 2023, with no inquiry form, no sitemap and no structured data. Customers could find little about its services online, and had no easy way to ask for a quote.

Behind the scenes, there was no system for delivery notes and invoices. The team made them by hand with older software, and the time went into creating and tracking documents instead of the work itself.

*(Činjenice o starom sajtu iz klijentovog PRD-a, `limont-notes.md`.)*

### 4. Who uses it and how
The system is used by one to three people: the owner and an admin, who have the same access. They create delivery notes and invoices, keep a client list and print documents as PDFs. Customers use the public website: they browse services and products, look at finished projects and send an inquiry or a quote request.

*(Bez "tipičnog dana" dok ga Zijad ne opiše.)*

### 5. The solution
1. **Documents in one place.** Quotes and proforma invoices, delivery notes and invoices are created in one system and printed as PDFs. *(Quotes/proformas: Zijadova potvrda, nije u kodu.)*
2. **A client database.** Each document is linked to a client, so a customer's history is a search away.
3. **Numbering without gaps.** Document numbers come from a counter table, so numbers don't skip or repeat.
4. **A website that sells the work.** Four services (sheet-metal roofing, sheet-metal structures and cladding, cranes, roof and facade washing), a product catalog with categories, a projects section with a page per project, an about page, a FAQ and contact details.
5. **Quote requests with file upload.** A customer can send an inquiry or a quote request and attach files; the team gets an email notification.
6. **A site that moves from the old one safely.** Redirects from the old Webflow address, a sitemap and structured data, so the move to a new structure doesn't lose what already worked.

Slika uz svaki blok: TODO(content), demo screenshotovi (Zijad dostavlja; bez pravih ličnih podataka).

### 6. Architecture
The public site and the internal system are one Next.js app (App Router) with Supabase as the database. Content such as the 62 products and 40 project entries lives in typed data files in the repo, with no CMS. PDFs are generated on the server with `pdf-lib`, uploaded files go to Vercel Blob, forms are validated with zod, and emails are sent with Resend. It is deployed on Vercel.

**Why this stack:** it is the same stack I use on other projects, so I could move fast and keep the system easy to hand over.

*(Brojke 62 i 40 su iz koda repoa; potvrditi da su aktuelne na dan objave. Dijagram: TODO(content), P1.WORK.16.)*

### 7. Process
TODO(content): Zijad nije dao skice, wireframe ni iteracije (upitnik: ništa posebno teško). Sekcija se izostavlja osim ako Zijad doda materijal. Moguća činjenica iz repoa: dokumentacija projekta (PRD, design, content, tech, tasks) i dizajnerski smjer "industrial premium" s motivom profilisanog lima.

### 8. Before / after
| Before | After |
|---|---|
| One-page Webflow site, last published March 2023, no form, sitemap or structured data | A multi-page site with services, products, projects, a quote request form, a sitemap and structured data |
| Invoices and delivery notes made by hand with older software | One system with PDF invoices and delivery notes and a client database |

Slika "prije": stari sajt, screenshot (TODO(content)). Slika "prije" aplikacije ne postoji.

### 9. Results
No numbers are claimed. What changed, in the owner's and my words:
- Quotes and invoices are made faster
- Documents are in one place
- New inquiries arrive through the website
- Limont looks more professional to its customers

### 10. Video walkthrough
Nije snimljen. Izostaviti (Limont reels su zaseban task P2.WORK.04).

### 11. Testimonial
Original (bosanski), isti tekst kao `src/content/testimonials/limont-owner.json` (doslovno; ispravljen samo razmak prije tačke):

> "Ranije smo mnogo vremena trošili na ručno kreiranje i praćenje otpremnica i faktura. Sada sve možemo završiti kroz jedan sistem. Od izrade dokumentacije do pregleda i praćenja izdatih dokumenata. Posao je organizovaniji, a svakodnevna administracija znatno jednostavnija."
> Adis Dzonlic, Owner, Limont

**Odluka (Zijad, 2026-12-21):** svi testimonijali ostaju na bosanskom (original, doslovno), uz englesku verziju ispod i oznaku jezika. Isto važi za videe: govor je na bosanskom, a titlovi na engleskom.
Prikaz: citat s oznakom "Original (Bosnian)", ispod prijevod s oznakom "English translation". Original nosi `lang="bs"` radi čitača ekrana i SEO-a.
> "We used to spend a lot of time creating and tracking delivery notes and invoices by hand. Now we can do it all in one system, from creating the documents to reviewing and tracking the ones we've issued. The work is better organized, and day-to-day administration is much simpler." *(English translation)*

⚠️ Šema `testimonials.ts` nema polja za prijevod i jezik. Treba mali zaseban PR (dijeljeni fajl, `content.config.ts` ide uz Platform traku): `quoteEn` (obavezno kad je `lang` ≠ `en`) i `lang` (default `en`), plus prikaz u komponenti testimonijala. Do tada JSON ispod ne prolazi strict shemu.
Saglasnost: `consent: true`, Zijadova potvrda 2026-12-15.

### 12. Next project + CTA
Generiše se automatski.

## Testimonijal (nacrt JSON-a)

```json
{
  "id": "limont-owner",
  "quote": "Ranije smo mnogo vremena trošili na ručno kreiranje i praćenje otpremnica i faktura. Sada sve možemo završiti kroz jedan sistem. Od izrade dokumentacije do pregleda i praćenja izdatih dokumenata. Posao je organizovaniji, a svakodnevna administracija znatno jednostavnija.",
  "quoteEn": "We used to spend a lot of time creating and tracking delivery notes and invoices by hand. Now we can do it all in one system, from creating the documents to reviewing and tracking the ones we've issued. The work is better organized, and day-to-day administration is much simpler.",
  "lang": "bs",
  "author": "Adis Dzonlic",
  "role": "Owner",
  "company": "Limont",
  "projectRef": "limont",
  "source": "direct",
  "consent": true
}
```

## Interno linkovanje (za P2.SEO.04)

- Na stranicu: `/work`, Home (kartica), `/services/web-app-development`, `/services/website-development`, `/services/seo`.
- Sa stranice: iste tri usluge, sljedeći projekat, `/contact`.

## Provjera copyja (AGENTS.md §7)

- Buzzwordi: nema.
- Brojke: samo 62 proizvoda i 40 unosa projekata (iz koda repoa), godina 2025 i trajanje 1–3 mjeseca (Zijad). Rezultati su kvalitativni.
- Testimonijal: doslovno, `consent: true`.
- Ime i logo klijenta: dozvoljeno (Zijad). Grad Brka kod Brčkog: dozvoljeno (Zijad, 2026-12-21).
- Lični podaci na slikama: tek kad stignu screenshotovi.
