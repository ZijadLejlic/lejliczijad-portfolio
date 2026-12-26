# Draft: KP Bau case study (P1.WORK.17)

> **Status: nacrt za Zijadov pregled (P1.WORK.18).** Ne ide u build: `src/content/projects/kp-bau/index.mdx` se dodaje kad stignu slike (P1.WORK.19), jer shema traži `cover` i `thumb`.
> Copy je US English. Izvori: privatni upitnik i bilješke, kod projekta (provjeren 2026-12-26), javni sajt kpbau.ba. Nema izmišljenih brojki.

## Otvoreno prije objave

1. ❓ **Uloga i trajanje:** "Solo full-stack developer" i 1–3 mjeseca. Potvrdi ulogu.
2. ❓ **Rezultati:** kvalitativni ishodi iz upitnika, uključujući "novi upiti preko sajta"; potvrdi da se smiju objaviti.
3. ❓ **Datum testimonijala:** upisan 2026-12-15 (dan tvoje potvrde saglasnosti).
4. ❓ **Screenshotovi:** admin samo na izmišljenim podacima, bez cijena rada, profita i imena stvarnih ljudi.
5. ❓ **Redoslijed na `/work`:** `order` i `featured`.

## Frontmatter (nacrt)

```yaml
title: 'KP Bau: a website and management software for a construction company'
slug: kp-bau
client:
  name: KP Bau
  country: Bosnia and Herzegovina
  industry: Construction and bulk building materials
type: app
format: full
featured: true
order: 4 # TODO(content): confirm order on /work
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
summary: 'A website that brings calls and inquiries, and an internal system for job sites, material stock, vehicles and reminders.'
outcome: Job sites, stock and vehicle deadlines in one place, with less paper and a new way for customers to get in touch.
liveUrl: https://kpbau.ba
cover: ./cover.webp # TODO(content): P1.WORK.19
coverAlt: TODO(content)
thumb: ./thumb.webp # TODO(content): P1.WORK.19
thumbAlt: TODO(content)
# metrics: intentionally omitted. No numbers exist.
testimonial: kp-bau-owner
seo:
  title: 'KP Bau: Construction Company Management Software'
  description: 'Case study: I built a website and management software for KP Bau, a construction company, to track job sites, material stock, vehicles and service reminders.'
  keywords:
    - construction company management software
    - fleet service reminders for construction
    - construction company website
    - KP Bau
publishedAt: 2026-12-26 # TODO(content): set on publish
draft: true
```

## Body (redoslijed iz prd.md §7.3)

### 1. Hero

**Title:** KP Bau: a website that gets calls, and one system behind the job sites
**Outcome:** Customers can see services and prices and send an inquiry, and the team tracks job sites, stock and vehicles in one place.

### 2. Summary card

- **Client:** KP Bau
- **Industry:** Construction and bulk building materials
- **Services:** Web app development, website development
- **Timeline:** 1–3 months (2026)
- **Stack:** Next.js, React, TypeScript, Tailwind CSS, Supabase, Resend, Vercel
- **Role:** Solo full-stack developer
- **Live link:** kpbau.ba (the public website; the system itself is not public)
- **Key result:** Job sites, stock and vehicle deadlines in one place.

### 3. The challenge

KP Bau is a small company that does excavation and earthworks with its own machines, sells gravel, sand, crushed stone and coal, and runs a small used vehicle lot. It had no website, so none of this could be found online.

Job sites and materials were tracked on paper and in Excel and Word. It was hard to see what was happening on each site and how much material was in stock.

### 4. Who uses it and how

A few people use the system, each with their own role. The owner has access to everything. The foreman works with projects, vehicles, stock and the calendar. Drivers see vehicles, record service entries and deliveries, and check upcoming deadlines, often from a phone.

On the public website, customers look at services and past work, check material and coal prices with delivery zones, browse vehicles and send an inquiry or a job application.

### 5. The solution

1. **Job sites.** Each project keeps its items, prices and costs, so its profit is visible.
2. **Material stock and delivery.** Stock goes up and down with recorded movements and stays linked to projects and deliveries.
3. **Vehicles and machines.** A service log for each vehicle, registration dates and reminders.
4. **Calendar with phone notifications.** Every deadline and new entry arrives as a push notification.
5. **Work orders as PDFs.** Generated from the data already in the system.
6. **A website the owner edits.** Services, materials, coal, vehicles, projects and testimonials are managed from the same admin, and new inquiries land in an inbox with an email notice.

Slike uz blokove: TODO(content), P1.WORK.19.

### 6. Architecture

The website and the internal system are one Next.js app. Supabase provides the Postgres database, sign-in and file storage, and row level security keeps internal rates and purchase prices away from the driver role. The admin can be installed on a phone as a web app. Email is sent with Resend, work orders are built with `@react-pdf/renderer`, and the site is deployed on Vercel. Website analytics do not use cookies.

**Why this stack:** one codebase serves both the public site and the internal tool, which keeps a small company's system simple to maintain.

Dijagram: TODO(content), P1.WORK.19.

### 7. Process

Nema skica ni iteracija za prikaz. Sekcija se izostavlja osim ako stigne materijal.

### 8. Before / after

| Before | After |
|---|---|
| No website | A website with services, prices, projects, vehicles and an inquiry form |
| Job sites and materials on paper and in spreadsheets | Projects and stock in one system |
| Deadlines kept in memory and notebooks | A calendar with reminders on the phone |

### 9. Results

No numbers are claimed.

- All job sites visible in one place
- Better control of materials
- New inquiries through the website
- Less paper

### 10. Video walkthrough

Nije snimljen. Video testimonijal (`sE9AtxWGD-A`) postoji i ide uz sekciju testimonijala kad bude odlučeno o prikazu.

### 11. Testimonial

Original je na bosanskom (doslovno), ispod njega engleski prijevod s oznakom. JSON je niže.

### 12. Next project + CTA

Generiše se automatski.

## Testimonijal (`src/content/testimonials/kp-bau-owner.json`)

```json
{
  "id": "kp-bau-owner",
  "quote": "Uz novu web stranicu i aplikaciju, mnogo lakše pratimo sve što se dešava na našim gradilištima. Evidencija tendera i rokova, podsjetnici, registracija i servisi mašina, kao i stanje zaliha materijala, sada su objedinjeni na jednom mjestu. Imamo bolji pregled nad poslovanjem i manje brige oko svakodnevnih obaveza.",
  "quoteEn": "With the new website and app, it is much easier to follow everything happening on our job sites. Tender and deadline records, reminders, machine registration and servicing, and material stock levels are now all in one place. We have a better overview of the business and fewer worries about daily tasks.",
  "lang": "bs",
  "author": "Ahmed Karamujić",
  "role": "Owner",
  "company": "KP Bau",
  "projectRef": "kp-bau",
  "videoYoutubeId": "sE9AtxWGD-A",
  "source": "direct",
  "date": "2026-12-15",
  "consent": true
}
```

**Napomena:** tekst case studyja namjerno ne pominje tendere (odluka 2026-12-26); citat ostaje doslovan.

## Interno linkovanje

- Na stranicu: `/work`, Home (kartica), `/services/web-app-development`, `/services/website-development`.
- Sa stranice: te dvije usluge, sljedeći projekat, `/contact`.
