# Draft: `/services/seo` (P2.SRV.07)

> **Objavljeno (2026-12-25):** važeći tekst je `src/content/services/seo.mdx`; ovaj nacrt je samo historija odluka.

> **Status: nacrt za Zijadovo odobrenje.** Ne ide u build. Kad stranica bude odobrena i kad `src/content/projects` ima dovoljno referenci, sadržaj se prebacuje u `src/content/services/seo.mdx` (frontmatter prati `src/content/schemas/services.ts`).
> Copy je US English. Činjenice dolaze iz `content/intake/limont-notes.md` i iz koda ovog sajta; **nijedna brojka ni rezultat nisu izmišljeni** (nema "ranked #1", nema postotaka rasta prometa).
> Ključne riječi: `docs/seo/keywords.md` §3.5. Primarna: `technical SEO services`. Kut: tehnički SEO (Core Web Vitals, structured data, migracije), ne opći "SEO services" (keywords.md §3.5).
> Granica prema blogu: stranica je komercijalna ponuda; informativni upiti ("what is Core Web Vitals") idu na blog.

## Pitanja za Zijada

**Odgovoreno 2026-12-21:** (1) APS Aluminium i Promax Home: redirecti i sitemap, brzina/Core Web Vitals (bez structured data); (2) obim: bez link buildinga i sadržaja; (3) bez garancije pozicija; (4) bez `fromPrice`. (5) alati: samo Search Console i Lighthouse; (6) samo sajtovi na engleskom. **Otvoreno:** Limont case study (Zijad ga radi sljedeći); `seo.mdx` se dodaje tek nakon njega.

1. ✅ **Odluka (2026-12-21): opcija A, Limont + APS Aluminium + Promax Home.** Ostaje otvoreno: Zijad još mora reći **koji SEO rad je radio na APS Aluminium i Promax Home** (bez toga kartice ne tvrde ništa o SEO-u), a Limont case study mora postojati prije `seo.mdx`. Originalno pitanje:
   **Povezani projekti (schema traži 2–3).** Jedini potvrđeni SEO rad u intake materijalu je **Limont** (SEO migracija: redirecti sa starog Webflow sajta, schema, sitemap, nova IA; `limont-notes.md`). Case study Limont još ne postoji u `src/content/projects`. Drugi kandidati: **APS Aluminium** i **Promax Home** (postoje), ali u njihovim fajlovima nema potvrđene SEO tvrdnje. Opcije: A) Limont + APS Aluminium + Promax Home, uz tvoju potvrdu šta si na njima radio za SEO (preporuka) · B) Limont + ovaj sajt kao "worked example" (nije projekat u kolekciji, trebala bi izmjena šeme) · C) čekati više SEO referenci.
2. ❓ **Šta tačno radiš** (FAQ 2, 3, 5): potvrdi da nudiš audit, tehničke popravke u kodu, structured data i migracije, a **ne** link building ni pisanje sadržaja kao SEO paket. Pretpostavio sam da ne nudiš backlinke.
3. ❓ **Garancije:** pretpostavio sam da ne obećavaš pozicije (FAQ 1). Potvrdi.
4. ❓ **`fromPrice`:** `pricing.md` ima samo "SEO setup +10–20 h" kao dodatak web aplikaciji, ne samostalnu cijenu. Predlog: bez `fromPrice`, stranica piše "book a call for a quote" (kao web-app-development). Potvrdi.
5. ❓ **Alati:** navedi koje alate koristiš za audit (Search Console, Lighthouse, Screaming Frog…). Navodim samo Search Console i Lighthouse jer ih sajt koristi (prd.md: Lighthouse CI, Search Console u P3.SEO.04); ostalo ne tvrdim.
6. ❓ **Tržišta i jezik:** pretpostavka je da radiš SEO samo za sajtove na engleskom (US, UK, DE na engleskom, keywords.md).

## Frontmatter (nacrt)

```yaml
slug: seo
title: Technical SEO Services
h1: Technical SEO services for websites that should be found
summary: I fix what stops search engines from crawling, understanding and ranking your site: speed, structure, structured data and migrations.
seo:
  title: Technical SEO Services | Zijad Lejlić
  description: Freelance technical SEO consultant for small business websites. Technical audits, Core Web Vitals, structured data and safe migrations. Book a call.
  keywords:
    - technical SEO services
    - freelance SEO consultant
    - technical SEO audit
    - SEO for small business websites
    - Core Web Vitals optimization
    - structured data schema markup service
# fromPrice: intentionally omitted (predlog): page says "book a call for a quote"
relatedProjects:
  - limont # TODO(content): case study does not exist yet; confirm slug
  - aps-aluminium # SEO work confirmed 2026-12-21: redirects, sitemap, speed
  - promax-home # SEO work confirmed 2026-12-21: redirects, sitemap, speed
```

`seo.title` = 37 znakova (≤ 60). `seo.description` = 148 znakova (140–160). Provjereno brojanjem.

## Intro (tijelo MDX-a)

A good website can still be invisible. Pages load slowly on phones, the same content lives at three addresses, search engines can't tell what a page is about, and an old redesign left a trail of broken links.

I fix the technical side of SEO. I work as a freelance developer, so I don't just hand you a report: I can make the changes in the code myself, or give your developer a clear list in priority order.

## What you get (`deliverables`)

- A technical audit: crawling, indexing, redirects, duplicate pages, canonical tags and sitemap, with every issue ranked by impact
- Core Web Vitals fixes: image handling, fonts, scripts and layout shifts, measured before and after
- Structured data (JSON-LD) that matches the page content, validated before it goes live
- Clean titles, descriptions, headings and internal links for your key pages
- A redirect map and checks for a redesign or domain move, so old addresses keep working
- Search Console set up and explained, so you can see what is happening without me

## Who it's for (`audience`)

- Small businesses with a website that looks fine but brings few enquiries
- Companies about to redesign or move a site that don't want to lose what they already have
- Founders with a new site who want the technical basics right from day one
- Teams with a developer but no one who owns SEO details

## Process (`process`)

1. **Look at the site and your goals.** A short call about what the site should do and which pages matter. I check how search engines currently see it.
2. **Audit and prioritize.** You get a written list of issues, each with why it matters and how much effort it takes. The biggest wins come first.
3. **Fix.** I make the changes in your code, or hand them to your developer as exact tasks. Each fix is tested before it goes live.
4. **Measure and hand over.** We re-check speed and indexing, and I explain what to watch in Search Console. You keep the report and the know-how.

## Technologies (`tech`)

Only tools used on real work (this site's build and checks; Limont migration).

- Google Search Console
- Lighthouse
- JSON-LD (schema.org)
- XML sitemaps and redirect maps
- Astro
- Next.js

## Related projects (copy for cards, 1 line each; final copy comes from the case studies)

- **Limont** (metal roofing and construction company): moved from a one-page Webflow site to a new multi-page site, with redirects from the old address, a sitemap and structured data. *Case study pending.*
- **APS Aluminium** and **Promax Home**: redirects from the old addresses, a sitemap and speed work (Core Web Vitals). TODO(content): check wording against each case study.

Do not claim: traffic or ranking results, years of SEO experience, certifications, or any client number that is not in `content/intake/*`. Limont's old-site numbers ("20 years") belong to the client's old website, not to my results.

## FAQ (`faq`, 6 pitanja; schema traži 4–6)

**1. Can you guarantee a #1 ranking?**
No, and be careful with anyone who does. Rankings depend on competition, content and factors nobody outside the search engine controls. What I can do is remove the technical problems that hold a site back, and show you the before and after.

**2. What is technical SEO, and how is it different from content SEO?**
Technical SEO is everything that lets search engines find, load and understand your pages: speed, redirects, sitemaps, canonical tags and structured data. Content SEO is about what the pages say. I focus on the technical side, because it is where a developer helps most.

**3. Do you make the changes or just write a report?**
Both are possible. If your site is built on a stack I know, I make the fixes myself. If someone else maintains it, I hand over a prioritized list with exact steps for your developer.

**4. How do you improve Core Web Vitals?**
I measure the real problem first (usually images, fonts, third-party scripts or layout shifts), fix the biggest causes and measure again with Lighthouse and Search Console, so you can see what changed.

**5. Do you do link building or write content?**
No. I don't sell backlinks or content packages. I fix the technical foundation and tell you which pages need better content.

**6. We are redesigning our website. Can you protect our SEO?**
Yes, and it is best done before the launch. I map old addresses to new ones, set up redirects, and check titles, structured data and the sitemap, so the move doesn't break what already works.

## Interno linkovanje (za P2.SEO.04)

- Na stranicu: Home (kartica usluge), `/services`, `/services/website-development` i `/services/web-app-development` (SEO setup uz izgradnju), case study Limont, `/estimate` (opcija SEO setup).
- Sa stranice: case studyji (Limont + potvrđeni), `/estimate`, `/contact`, `/services/website-development`, blog članci o Core Web Vitals i structured data kad postoje.

## Provjera copyja (AGENTS.md §7)

- Buzzwordi: nema ("cutting-edge", "world-class", "seamless", "passionate about" itd.).
- Brojke: nema (cijena, trajanje i rezultati namjerno nisu navedeni).
- Testimonijali: nema.
- Imena klijenata: samo Limont, činjenice iz `limont-notes.md`; case study čeka.
- Naslov ne počinje nazivom sekcije; H1 sadrži primarnu ključnu riječ ("technical SEO services").
