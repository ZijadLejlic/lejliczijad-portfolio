# Draft: `/services/web-app-development` (P2.SRV.03)

> **Objavljeno (2026-12-25):** važeći tekst je `src/content/services/web-app-development.mdx`; ovaj nacrt je samo historija odluka.

> **Status: nacrt za Zijadovo odobrenje.** Ne ide u build. Kad projekti (`avicena`, `karamujic-petrol`, `kp-bau`) postoje u `src/content/projects`, ovaj sadržaj se prebacuje u `src/content/services/web-app-development.mdx` (frontmatter ispod prati `src/content/schemas/services.ts`).
> Copy je US English. Činjenice dolaze iz `content/intake/*-notes.md` (stanje repoa 2026-12-16), a **nijedna brojka nije izmišljena**.
> Ključne riječi: `docs/seo/keywords.md` §3.1 (PR #159). Primarna: `custom web application development`.

## Pitanja za Zijada (odgovoreno 2026-12-21; ostaje samo čekanje na reference)

Odluke: (1) bez `fromPrice`, stranica piše "book a call for a quote"; (2) vlasništvo koda i podrška kako je predloženo; (3) činjenice o projektima tačne; (4) `full-stack developer for hire` ostaje van stranice; (5) povezani projekti Avicena, Karamujić Petrol, KP Bau; FAQ 2 i 6 ostaju generički.

Originalna pitanja:

1. ❓ **`fromPrice`:** koju vrijednost prikazati ("Projects typically from €X")? Cjenovnik je privatan (`content/intake/pricing.md`), pa ovdje nema brojke. Bez nje stranica piše "book a call for a quote".
2. ❓ **Vlasništvo koda i podrška nakon lansiranja** (FAQ 4 i 5): potvrdi formulacije ili ih ispravi. Ne tvrdim ništa što nisi rekao.
3. ❓ **Činjenice o projektima** iz intake bilješki (Avicena: fakturisanje, SMS, AI chat nisu tvrđeni; KP Bau: "tender" nije tvrđen; Karamujić Petrol: "real-time" nije tvrđen). Potvrdi da je sažetak ispod tačan.
4. ❓ **Sekundarna ključna riječ `full-stack developer for hire`** nije korištena u tekstu (keywords.md §3.1 je označava kao kandidata za zamjenu zbog sudara s Home). Ostaje li van ove stranice?
5. ❓ **Povezani projekti:** predlog Avicena + Karamujić Petrol + KP Bau (3 od 3 max). Slugovi se potvrđuju kad stignu case studyji (P1.WORK.08, .11, KP Bau).

## Frontmatter (nacrt)

```yaml
slug: web-app-development
title: Custom Web Application Development
h1: Custom web application development for businesses that outgrew spreadsheets
summary: I design and build web apps that replace manual admin work, from the first MVP to a system your whole team uses every day.
seo:
  title: Custom Web Application Development | Zijad Lejlić
  description: Freelance full-stack developer building custom web apps and MVPs for clinics, retailers and small businesses. Next.js, TypeScript, Supabase. Book a call.
  keywords:
    - custom web application development
    - freelance web app developer
    - MVP web app development
    - SaaS web application developer
    - custom business software development
# fromPrice: intentionally omitted (Zijad, 2026-12-21): page says "book a call for a quote"
relatedProjects:
  - avicena # TODO(content): confirm slug when P1.WORK.08 lands
  - karamujic-petrol # TODO(content): confirm slug when P1.WORK.11 lands
  - kp-bau # TODO(content): confirm slug
```

`seo.description` je provjeren na 140–160 znakova, `seo.title` ≤ 60 (vidi PR opis).

## Intro (tijelo MDX-a)

Most small businesses run on a mix of spreadsheets, paper and chat threads. It works until it doesn't: records get lost, two people edit the same file, and nobody can see the whole picture.

I build custom web applications that replace that mix with one system your team actually uses. I work as a freelance full-stack developer, so you talk to the person who writes the code, from the first call to launch.

## What you get (`deliverables`)

- A working web app built around your process, not a template
- Role-based access, so each person sees only what they should
- A secure database with an audit trail of who changed what
- PDF reports and exports your team can print or send
- A deployed, monitored production setup, with the code in your repository
- A short handover: how it works, how to run it, and what to change next

## Who it's for (`audience`)

- Clinics, shops and service businesses that run on spreadsheets and paper
- Founders who need an MVP they can put in front of real users
- Teams with an internal tool that has outgrown its first version
- Companies abroad that want a developer in the CET time zone and clear written English

## Process (`process`)

1. **Scope the problem.** A call to understand your workflow, who uses it and what hurts today. You get a written scope with what is in the first version and what waits.
2. **Model the data and the roles.** Before any screens, we agree on what the system stores and who can see or change it. This is where most rework is avoided.
3. **Build in small, usable steps.** You see working software as it grows, not a big reveal at the end. Each step is tested before the next starts.
4. **Launch and hand over.** I deploy it, move your data over, and walk your team through it. You keep the code and the accounts.

## Technologies (`tech`)

Technologies are listed only if used in the projects above (source: intake notes).

- Next.js
- React
- TypeScript
- Tailwind CSS
- Supabase (Postgres, Auth, Storage, row-level security)
- Vercel
- Resend (transactional email)

## Related projects (copy for cards, 1 line each; final copy comes from the case studies)

- **Avicena** (dental clinic management): appointments, patient records, lab orders, role-based access and PDF reports, in two languages.
- **Karamujić Petrol** (fuel station business): fuel pricing, orders, stock and push notifications for staff.
- **KP Bau** (construction and materials company): a public website plus an admin system with PDF work orders and a vehicle fleet log.

Do not claim: invoicing, SMS reminders or an AI assistant for Avicena; tender tracking for KP Bau; real-time stock for Karamujić Petrol (intake notes: not confirmed).

## FAQ (`faq`, 6 pitanja; schema traži 4–6)

**1. How much does a custom web app cost?**
It depends on scope: the number of user roles, integrations and reports drives most of the effort. The [estimate tool](/estimate) gives you a realistic range in about two minutes, and a short call turns that into a fixed quote.

**2. How long does it take to build?**
A focused first version (an MVP) is usually a matter of weeks, not months, because we keep the first release small. The estimate tool shows a timeline for your scope.

**3. What technology do you use?**
I mostly build with Next.js, React and TypeScript, on a Supabase (Postgres) backend, deployed on Vercel. I pick tools that are well supported, so another developer can take over later without a rewrite.

**4. Who owns the code?**
You do. The code lives in your repository and the hosting accounts are in your name.

**5. Do you offer support after launch?**
Yes. I fix bugs in what I built and can continue with new features as separate small projects.

**6. Can you work with my time zone and in English?**
Yes. I work in the CET time zone and in English, and send short written updates so you always know where things stand.

## Interno linkovanje (za P2.SEO.04)

- Na stranicu: Home (kartica usluge), `/services`, case studyji (Avicena, Karamujić Petrol, KP Bau), `/estimate`.
- Sa stranice: 3 case studyja, `/estimate`, `/contact`, `/services/ai-integration` (dodatak postojećoj aplikaciji; keywords.md: "add AI to existing web app" je na AI stranici).

## Provjera copyja (AGENTS.md §7)

- Buzzwordi: nema ("cutting-edge", "seamless", "passionate about" itd.).
- Brojke: nema (cijena i trajanje namjerno nisu navedeni).
- Testimonijali: nema.
- Naslov ne počinje nazivom sekcije; H1 sadrži primarnu ključnu riječ.
