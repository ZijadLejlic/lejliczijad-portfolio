# Draft: Rezervacija case study (P1.WORK.20)

> **Status: nacrt za Zijadov pregled (P1.WORK.21).** Ne objavljivati dok novi sajt i web aplikacija nisu live: na dan 2026-12-26 rezervacija.app je još stari sajt, a app.rezervacija.app ne odgovara.
> Copy je US English. Izvori: privatni upitnik, kod i dokumentacija projekta (2026-12-26), stari javni sajt. Nema izmišljenih brojki.
> Mobilne aplikacije i backend (API) **nisu moj rad** i tekst to kaže.

## Otvoreno prije objave

1. ❓ **Kada ide live?** Sekcije Results i Live link čekaju lansiranje.
2. ❓ **Ime klijenta:** nacrt koristi "Rezervacija". Ako treba pravni naziv firme, dopiši.
3. ❓ **Godina i trajanje:** 2026, 1–3 mjeseca. Potvrdi.
4. ❓ **Kalendar salona:** web aplikacija ima i kalendar za vlasnike salona. Ulazi li u prvu verziju? Ako ne, izbaciti blok 5.
5. ❓ **Testimonijal:** u upitniku "nema", a postoji video `WSFha0Bk7Tk`. Šta je na njemu i ko govori?
6. ❓ **Redoslijed na `/work`:** `order` i `featured`.

## Frontmatter (nacrt)

```yaml
title: 'Rezervacija: a web app and new website for a salon booking platform'
slug: rezervacija
client:
  name: Rezervacija
  country: Bosnia and Herzegovina
  industry: Online booking for beauty salons
type: app
format: full
featured: true
order: 5 # TODO(content): confirm order on /work
year: 2026
duration: 1–3 months
role: Web app and website developer
services:
  - web-app-development
  - website-development
  - seo
stack:
  - React
  - TypeScript
  - Vite
  - TanStack Query
  - Astro
summary: 'A booking platform for salons gets a web app next to its mobile apps, and a new, fast website built to be found on Google.'
outcome: Clients can book from a browser with the same account they use in the mobile apps.
# liveUrl: https://app.rezervacija.app # TODO(content): after launch
cover: ./cover.webp # TODO(content): P1.WORK.22
coverAlt: TODO(content)
thumb: ./thumb.webp # TODO(content): P1.WORK.22
thumbAlt: TODO(content)
# metrics: intentionally omitted. No numbers exist.
seo:
  title: 'Rezervacija: Salon Booking Web App Case Study'
  description: 'Case study: Rezervacija, a booking platform for salons. I built the web version of its existing app and a new website, so clients can also book online.'
  keywords:
    - salon booking web app
    - online appointment booking for salons
    - progressive web app booking
    - Rezervacija
publishedAt: 2026-12-26 # TODO(content): set on publish
draft: true
```

## Body (redoslijed iz prd.md §7.3)

### 1. Hero

**Title:** Rezervacija: salon booking, now in the browser too
**Outcome:** The platform gets a web app that works with the same accounts as its mobile apps, and a new website.

### 2. Summary card

- **Client:** Rezervacija
- **Industry:** Online booking for beauty salons
- **Services:** Web app development, website development, SEO
- **Timeline:** 1–3 months (2026)
- **Stack:** React, TypeScript, Vite, TanStack Query for the web app; Astro for the website
- **Role:** Web app and website (the mobile apps and the backend are by others)
- **Live link:** TODO(content): after launch
- **Key result:** TODO(content): after launch

### 3. The challenge

Rezervacija is a booking platform for salons with iOS and Android apps that had been around for a few years. Booking on the web was missing: someone on a computer, or someone who did not want to install an app, had no way to book.

The client's previous website also needed replacing. It was built entirely in the browser, so its HTML arrived empty, it had no sitemap, and there was little for search engines to read.

### 4. Who uses it and how

Clients search for a salon, open its profile, pick services and an employee, choose a free time and get their booking. They can join a waitlist, save favorites and manage their appointments. Salon owners and staff have a calendar with their appointments.

The public website speaks mainly to salon owners who want to take bookings online, and sends clients to the app.

### 5. The solution

1. **Booking in the browser.** Search and filters, salon profiles, several services in one booking, free time slots and a waitlist.
2. **One account everywhere.** The web app uses the same API as the mobile apps, so bookings, favorites and waitlist entries are shared.
3. **Installable, with notifications.** It can be added to the home screen, and supports web push notifications.
4. **Four languages and two themes.** Bosnian, Croatian, Serbian and English, in light and dark.
5. **Salon calendar.** Day, week and month views of a salon's appointments.
6. **A new website.** A static site with a partner form, built to load fast and be indexed.

Slike uz blokove: TODO(content), P1.WORK.22.

### 6. Architecture

Two separate front ends, one existing backend. The web app is a single-page app in React and TypeScript, built with Vite. React Router handles screens and TanStack Query handles server data. The website is a static Astro site with plain CSS and small vanilla JavaScript.

**Why this stack:** the app is full of state (sign-in, booking steps, lists) and needs no search indexing, so a single-page app fits. The website is the opposite: content that must be fast and readable by search engines, so it is static.

**The hardest part:** building on a backend I could not change. The web app had to share data with the existing mobile apps through their API, so I checked how the real API behaves and developed against a mock of it wherever a call would have created real data.

Dijagram: TODO(content), P1.WORK.22.

### 7. Process

The client's mobile apps were the reference. I followed their screens, colors and order of steps, so existing users recognize the web app, and adapted the layout for wider screens.

### 8. Before / after

Slider (`BeforeAfter`): stari i novi website, samo gornji dio stranice. Oznaka stare slike: "The client's previous site".

| Before | After |
|---|---|
| Booking only through the mobile apps | Booking through the mobile apps and the browser |
| A website with empty HTML and no sitemap | A static website with real content, a sitemap and structured pages |

### 9. Results

TODO(content): after launch. Nothing is claimed before the site and the app are live.

*(Za provjeru nakon lansiranja, iz upitnika: rezervacije i s weba, moderniji sajt, osoblje radi i s računara, manje poziva i poruka za termine.)*

### 10. Video walkthrough

Video `WSFha0Bk7Tk`: vidi otvoreno pitanje 5.

### 11. Testimonial

Nema. Sekcija se izostavlja.

### 12. Next project + CTA

Generiše se automatski.

## Interno linkovanje

- Na stranicu: `/work`, Home (kartica), `/services/web-app-development`, `/services/website-development`.
- Sa stranice: te dvije usluge, `/services/seo`, sljedeći projekat, `/contact`.
