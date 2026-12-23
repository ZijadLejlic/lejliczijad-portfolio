# Draft: `/services/ai-integration` (P2.SRV.08)

> **Status: nacrt za Zijadovo odobrenje.** Ne ide u build. Kad stranica bude odobrena i kad `src/content/projects` ima dovoljno referenci, sadržaj se prebacuje u `src/content/services/ai-integration.mdx` (frontmatter prati `src/content/schemas/services.ts`).
> Copy je US English. Činjenice dolaze iz `content/intake/*` i `content/intake/pricing.md`; **nijedna brojka ni rezultat nisu izmišljeni**. U intake materijalu **nema potvrđenog isporučenog AI rada**: Avicena AI chat je odložen (`avicena-notes.md`, stavka 4) i ne smije se spominjati kao isporučen. Zato nacrt ne tvrdi nijedan AI projekat; vidi pitanje 1.
> Ključne riječi: `docs/seo/keywords.md` §3.6. Primarna: `AI integration services`. Kut: dodavanje AI funkcije u postojeći ili novi web proizvod (chatbot nad vlastitim dokumentima, API integracije), ne "AI strategija" ni treniranje modela.
> Granica prema ostalim stranicama: "add AI to existing web app" je na ovoj stranici (web-app-development linkuje ovamo). Informativni upiti ("what is RAG") idu na blog. Nazivi modela i provajdera ne idu u copy (brzo zastarijevaju, keywords.md §3.6).

## Pitanja za Zijada

**Odgovoreno 2026-12-21:** (1) čekati reference, `ai-integration.mdx` ostaje blokiran; (2) obim: AI funkcija u web app, chatbot nad dokumentima, automatizacija teksta, bez treniranja modela; (4) bez `fromPrice`; (5) obećanja o privatnosti i troškovima potvrđena. **Otvoreno:** pitanje 1 (reference) i pitanje 3 (provajderi/alati za `tech`).

1. ❓ **Povezani projekti (schema traži 2–3, a ni jedan nije potvrđen).** U intake materijalu nema AI rada koji je isporučen klijentu. Opcije: A) navedi koje projekte (ili lične/lab projekte) zaista imaš s AI funkcijom (API poziv prema LLM-u, chatbot, pretraga dokumenata, transkripcija…) i dopusti mi da ih opišem · B) stranica ide uz ovaj sajt i Lab eksperimente kao "worked examples", što traži izmjenu šeme (reference na projekte su obavezne) · C) stranica čeka dok ne bude 2 reference (preporuka, jer inače bismo morali tvrditi ono što ne postoji). **Blokira `ai-integration.mdx`.**
2. ❓ **Šta tačno nudiš** (deliverables, FAQ 2, 3, 4). Pretpostavio sam: dodavanje AI funkcije u web app preko API-ja provajdera, chatbot ili pretraga nad klijentovim dokumentima (RAG), automatizacija ponavljajućeg posla (npr. sortiranje i sažimanje poruka), zaštite i ograničenja troškova. **Ne** nudim: treniranje vlastitih modela, "AI strategiju", garantovanu tačnost. Potvrdi ili ispravi.
3. ❓ **Provajderi i alati:** copy ne navodi nijedno ime modela ni provajdera. Reci koje stvarno koristiš (npr. Claude API, OpenAI, vektorska baza) ako želiš da se navedu u `tech`; do tada je lista `tech` prazna osim Astro/TypeScript. Treba li imati "AI integration" kao samostalnu uslugu ili samo dodatak web aplikaciji?
4. ❓ **`fromPrice`:** `pricing.md` §11.3 ima samo "AI funkcionalnost +25–60 h" kao dodatak, ne samostalnu cijenu. Predlog: bez `fromPrice`, stranica piše "book a call for a quote" (kao web-app-development i seo). Potvrdi.
5. ❓ **Privatnost podataka (FAQ 5):** pretpostavio sam da šalješ klijentove podatke provajderu samo uz klijentov pristanak, da se ključevi drže na serveru i da se ne šalje ništa osjetljivo bez dogovora. Potvrdi da je to tvoja praksa (to je obećanje na javnoj stranici).
6. ❓ **Tržišta i jezik:** pretpostavka je da radiš AI integracije za proizvode na engleskom (US, UK, DE na engleskom, keywords.md). Potvrdi.

## Frontmatter (nacrt)

```yaml
slug: ai-integration
title: AI Integration Services
h1: AI integration services for web apps and business sites
summary: I add practical AI features to your product: chat over your own documents, smarter search and automation of repetitive work, with clear limits on cost and errors.
seo:
  title: AI Integration Services | Zijad Lejlić
  description: Freelance developer for AI integration in web apps and business sites. Chatbots over your documents, API integrations and automation. Book a call.
  keywords:
    - AI integration services
    - LLM integration services
    - OpenAI API integration
    - RAG chatbot development
    - add AI to existing web app
    - AI automation for small business
# fromPrice: intentionally omitted (predlog): page says "book a call for a quote"
relatedProjects: [] # TODO(content): pitanje 1; schema traži 2–3, build pada dok ne postoje
```

`seo.title` = 38 znakova (≤ 60). `seo.description` = 146 znakova (140–160). Provjereno brojanjem.

## Intro (tijelo MDX-a)

Most AI demos look impressive and then fall apart in real use: wrong answers stated with confidence, surprise bills, and customer data going places nobody agreed to.

I add AI features to web products in a way that holds up. I start with the problem you want solved, choose the smallest AI feature that solves it, and build it with limits: what it may answer, what it costs, and what happens when it is wrong. I work as a freelance full-stack developer, so the feature ships inside your app, not as a separate experiment.

## What you get (`deliverables`)

- A short written scope: what the AI feature does, what it does not do, and how we will judge whether it works
- A working feature inside your web app, such as a chat that answers from your own documents, smarter search, or automatic drafting and sorting of repetitive text
- Server-side integration with an AI provider, with keys kept off the browser and spending limits in place
- Tests with real examples from your business, so you can see where it works and where it does not
- A fallback for when the AI is unsure or unavailable, so users are never left with a broken page
- Documentation and a handover, so your team can maintain it

## Who it's for (`audience`)

- Companies with an existing web app that want to add one useful AI feature
- Small businesses with a lot of documents, emails or repetitive text work that eats staff time
- Founders building a new product with AI at its core who need a developer to build it properly
- Teams that tried an AI prototype and need it made reliable

## Process (`process`)

1. **Find the real problem.** A short call about what is slow, repetitive or hard to find in your business today, and whether AI is even the right tool. If a simpler fix works, I will say so.
2. **Scope and test the idea.** I build a small prototype on a sample of your real content and show you the results, including the mistakes. You decide whether it is good enough to continue.
3. **Build it into your product.** I add the feature to your app with limits on cost, a safe fallback and privacy rules agreed in advance.
4. **Launch and hand over.** We test with real users, I fix what the first week shows, and you get documentation so your team can keep it running.

## Technologies (`tech`)

Nacrt: **ništa se ne navodi dok Zijad ne potvrdi stvarno korištene alate (pitanje 3).** Sigurno je samo ono što sajt zaista koristi:

- TypeScript
- Astro
- Cloudflare Workers
- TODO(content): AI provider(s), vector storage (pitanje 3)

## Related projects (copy za kartice, final copy dolazi iz case studyja)

TODO(content): nema potvrđenih AI projekata (pitanje 1). **Ne pisati** da je Avicena isporučila AI chat: u kodu ga nema i odložen je.

Do not claim: accuracy percentages, hours or money saved, "trained on your data", model names, years of AI experience, certifications, or any client or number that is not in `content/intake/*`.

## FAQ (`faq`, 6 pitanja; schema traži 4–6)

**1. What is AI integration, in plain terms?**
It means adding an AI feature to a product you already have or are building, for example a chat that answers from your documents, or a tool that drafts replies. I connect the AI service to your app, test it on your own content and make sure it behaves safely.

**2. Can you build a chatbot that answers questions about our own documents?**
Yes. The usual approach is to search your documents first and let the AI answer only from what it finds, with a link to the source. It is not perfect, so I test it on real questions from your team and show you where it fails before anything goes live.

**3. Will the AI always be right?**
No, and be careful with anyone who says it will. AI can sound confident and still be wrong. I design the feature to cite sources, say "I don't know" when the answer is not in your content, and hand off to a person when it matters.

**4. Do you train custom AI models?**
No. For most business problems, an existing model used well, with your content and clear rules, is faster, cheaper and easier to maintain than training one. If your problem really needs custom training, I will tell you and not take the job.

**5. What happens to our data?**
Your data is sent to the AI provider only for the features we agree on, and only with your approval. API keys stay on the server, never in the browser, and I do not put personal data in logs. Before building, we agree on what may be sent and what must stay private.

**6. How do I keep the running cost under control?**
I set usage limits and spending caps in the integration, and I choose the smallest model that does the job well. You get a rough estimate of the monthly cost before we build, based on how many people will use the feature.

## Interno linkovanje (za P2.SEO.04)

- Na stranicu: Home (kartica usluge "Also offered"), `/services`, `/services/web-app-development` (AI kao dodatak aplikaciji), `/estimate` (opcija AI feature), relevantni case studyji kad postoje.
- Sa stranice: case studyji (kad pitanje 1 bude riješeno), `/estimate`, `/contact`, `/services/web-app-development`, blog članci o RAG-u i troškovima AI funkcija kad postoje.

## Provjera copyja (AGENTS.md §7)

- Buzzwordi: nema ("cutting-edge", "world-class", "seamless", "revolutionary", "passionate about" itd.).
- Brojke: nema (cijena, trajanje, tačnost i rezultati namjerno nisu navedeni).
- Testimonijali: nema.
- Imena klijenata i projekata: nema (nijedan AI projekat nije potvrđen).
- Obećanja koja Zijad mora potvrditi prije objave: FAQ 3, 4, 5 i 6 (tačnost, bez treniranja modela, privatnost, kontrola troškova).
- Naslov ne počinje nazivom sekcije; H1 sadrži primarnu ključnu riječ ("AI integration services").
