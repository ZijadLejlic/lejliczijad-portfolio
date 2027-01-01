# Draft: Karamujić Petrol case study (P1.WORK.11)

> **Status: nacrt za Zijadov pregled (P1.WORK.12).** Ne ide u build: `src/content/projects/karamujic-petrol/index.mdx` se dodaje kad stignu slike (P1.WORK.13), jer shema traži `cover` i `thumb`.
> Copy je US English. Izvori: privatni upitnik i bilješke, kod projekta (provjeren 2026-12-26), javni sajt karamujicpetrol.ba. Nema izmišljenih brojki.

## Otvoreno prije objave

1. ❓ **Uloga i trajanje:** "Solo full-stack developer" i 1–3 mjeseca. Potvrdi ulogu.
2. ❓ **Rezultati:** kvalitativni ishodi iz upitnika; potvrdi da se smiju objaviti.
3. ❓ **Datum testimonijala:** upisan 2026-12-15 (dan tvoje potvrde saglasnosti).
4. ❓ **Screenshotovi:** admin samo na izmišljenim (seed) podacima, bez imena, iznosa i dugovanja stvarnih ljudi.
5. ❓ **Redoslijed na `/work`:** `order` i `featured`.

## Frontmatter (nacrt)

```yaml
title: 'Karamujić Petrol: a website and management software for a gas station network'
slug: karamujic-petrol
client:
  name: Karamujić Petrol
  country: Bosnia and Herzegovina
  industry: Gas stations
type: app
format: full
featured: true
order: 2 # TODO(content): confirm order on /work
year: 2026
duration: 1–3 months
role: Solo full-stack developer
services:
  - web-app-development
  - website-development
stack:
  - Next.js
  - React
  - TypeScript
  - Tailwind CSS
  - Supabase
  - Resend
  - Vercel
summary: 'A public website and an internal system for a gas station network: fuel prices online, and stock, orders, sales and debts in one place.'
outcome: One central view of all stations, less manual work in spreadsheets, and the first website the company has had.
liveUrl: https://karamujicpetrol.ba
cover: ./cover.webp # TODO(content): P1.WORK.13
coverAlt: TODO(content)
thumb: ./thumb.webp # TODO(content): P1.WORK.13
thumbAlt: TODO(content)
# metrics: intentionally omitted. No numbers exist.
testimonial: karamujic-petrol-owner
seo:
  title: 'Karamujić Petrol: Gas Station Management Software'
  description: 'Case study: I built a website and gas station management software for Karamujić Petrol, covering fuel stock, orders, sales history, debts and reports.'
  keywords:
    - gas station management software
    - fuel station stock management system
    - gas station website
    - Karamujić Petrol
publishedAt: 2026-12-26 # TODO(content): set on publish
draft: true
```

## Body (redoslijed iz prd.md §7.3)

### 1. Hero

**Title:** Karamujić Petrol: one system for a network of gas stations
**Outcome:** Fuel prices are now online for drivers, and the team runs stock, orders, sales and debts from one place.

### 2. Summary card

- **Client:** Karamujić Petrol
- **Industry:** Gas stations
- **Services:** Web app development, website development
- **Timeline:** 1–3 months (2026)
- **Stack:** Next.js, React, TypeScript, Tailwind CSS, Supabase, Resend, Vercel
- **Role:** Solo full-stack developer
- **Live link:** karamujicpetrol.ba (the public website; the system itself is not public)
- **Key result:** One central view of all stations.

### 3. The challenge

Karamujić Petrol runs six gas stations in the Brčko District of Bosnia and Herzegovina and has served drivers since 1997. The company had no website, so fuel prices, station locations and services could not be found online.

Inside the business, records lived in Excel and Word. Sales were written down by hand, stock of fuel and goods was hard to follow, there was no single view across stations, and reports were put together manually.

### 4. Who uses it and how

The owner sees the whole business: prices, orders, stock, sales history, debts and the change history. Station staff record what happens at their pump and request goods. Drivers have their own view for deliveries. Accounting has a separate role.

On the public website, drivers check fuel prices, find a station on the map and get in touch. The site is available in Bosnian and English.

### 5. The solution

1. **Fuel pricing.** A calculator that works from purchase price, discount and transport cost to the selling price, which then shows on the public website.
2. **Fuel orders.** Orders are planned around tanker compartment combinations and followed through to delivery.
3. **Stock.** Fuel and goods stock in one place, with manual corrections that are logged.
4. **Goods ordering.** Station staff fill in an order, the owner approves it, and the system produces a PDF.
5. **Debts, sales history and reports.** Debts and past sales are searchable, with PDF reports.
6. **Meetings and notifications.** A calendar of meetings, push notifications on the phone and a morning summary.

Slike uz blokove: TODO(content), P1.WORK.13.

### 6. Architecture

The public website and the internal system are one Next.js app. Data and sign-in are handled by Supabase (Postgres), and row level security in the database decides what each role can read and change. PDF reports are generated with `@react-pdf/renderer`, email is sent with Resend, and the map uses Leaflet. It is deployed on Vercel.

**Why this stack:** it is the same stack I used for Avicena, so I could move quickly and keep the system easy to maintain.

Dijagram: TODO(content), P1.WORK.13.

### 7. Process

Nema skica ni iteracija za prikaz. Sekcija se izostavlja osim ako stigne materijal.

### 8. Before / after

| Before | After |
|---|---|
| No website | A website with current fuel prices, a station map, news and a contact form |
| Sales and stock in Excel and Word | One system with stock, sales history, orders and debts |
| Reports assembled by hand | PDF reports from the system |

### 9. Results

No numbers are claimed.

- One central view of all stations
- Less manual work in spreadsheets
- Better control of stock
- An online presence the company did not have before

### 10. Video walkthrough

Nije snimljen. Izostaviti.

### 11. Testimonial

Original je na bosanskom (doslovno), ispod njega engleski prijevod s oznakom. JSON je niže.

### 12. Next project + CTA

Generiše se automatski.

## Testimonijal (`src/content/testimonials/karamujic-petrol-owner.json`)

```json
{
  "id": "karamujic-petrol-owner",
  "quote": "Od kada koristimo Karamujić Petrol sistem, svakodnevno poslovanje nam je mnogo jednostavnije. Sve važne evidencije, od nabavke goriva i robe do plaćanja, dugovanja i sastanaka, sada imamo na jednom mjestu, što nam štedi vrijeme i olakšava praćenje poslovanja.",
  "quoteEn": "Since we started using the Karamujić Petrol system, our day-to-day work has become much simpler. All our important records, from buying fuel and goods to payments, debts and meetings, are now in one place, which saves us time and makes the business easier to follow.",
  "lang": "bs",
  "author": "Ahmed Karamujić",
  "role": "Owner",
  "company": "Karamujić Petrol",
  "projectRef": "karamujic-petrol",
  "source": "direct",
  "date": "2026-12-15",
  "consent": true
}
```

## Interno linkovanje

- Na stranicu: `/work`, Home (kartica), `/services/web-app-development`, `/services/website-development`.
- Sa stranice: te dvije usluge, sljedeći projekat, `/contact`.
