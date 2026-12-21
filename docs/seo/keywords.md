# Keyword research: 6 usluga (P2.SEO.01)

> Datum: 2026-12-16 · Tržišta: US, UK, DE (upiti na engleskom) · Vlasnik: SEO traka · Odobrava: Zijad

## 1. Metodologija i ograničenja (pročitaj prvo)

- **Nema brojčanih volumena.** Alati za keyword podatke (Ahrefs, Semrush, Google Keyword Planner) nisu bili dostupni u ovoj sesiji. Prema pravilu "ne izmišljaj" (AGENTS.md §0) u dokumentu **nema** mjesečnih volumena ni KD brojki.
- **Volumen** je relativna procjena unutar ove liste: `H` (visok), `M` (srednji), `L` (nizak, niša). Procjena je zasnovana na tome koliko su upit i varijante uobičajeni i na tome koliko ih stranice marketplace-a i agencija ciljaju.
- **Težina** je procjena iz SERP-a (2026-12-16, US pretraga): ko drži prvu stranicu. `Visoka` = marketplace-i (Upwork, Fiverr, Toptal, Clutch) i velike agencije; `Srednja` = mješavina agencija i freelancera; `Niska` = specifičan upit, malo direktnih odgovora.
- **Namjera:** `C` (commercial: traži izvođača), `I` (informational), `N` (navigational), `T` (transactional, spreman na narudžbu).
- **TODO(verify):** prije pisanja copyja (P2.SRV.03–08) provjeriti svaku primarnu ključnu riječ u Ahrefsu ili Keyword Planneru (volumen i KD za US, UK, DE) i upisati stvarne vrijednosti u kolonu "Podaci" (§5). Do tada su ovdje samo procjene.
- Dugi, specifični upiti ("long tail") se biraju jer nova domena ne može pobijediti marketplace-e na općim upitima.

## 2. Zaključci iz SERP-a (šta je stvarno viđeno)

- **Web app, website:** prvu stranicu za "hire / freelance" upite drže marketplace-i (Upwork, Fiverr, Freelancer, Toptal) i direktoriji (Clutch, Malt, Twine). Opći upiti su skoro neosvojivi; šansa je u upitima s industrijom, tipom proizvoda i fazom ("MVP", "clinic management software").
- **DE tržište:** rezultati za "english speaking freelance web developer Germany" su profili na Malt-u i Twine/Clutch direktoriji. Engleski sadržaj s jasnom porukom "EU-timezone, CET" ima prostora jer malo samostalnih stranica cilja taj upit.
- **AI integration:** SERP je pun agencijskih stranica ("LLM integration services", "OpenAI / Claude / Gemini API integration", RAG). Konkurencija su srednje i velike agencije, bez nezavisnih recenzija, pa se kvalitetna konkretna stranica može probiti na užim upitima (RAG, chatbot za interne dokumente).
- **SEO:** SERP je freelancer profili i marketplace-i. Kut koji se razlikuje: tehnički SEO za sajtove koje Zijad i gradi (Astro, performanse, strukturirani podaci).
- **Promo video:** dominiraju Fiverr/Upwork gigovi za SaaS i startup explainere. Kut: kratki promo za software proizvod, od istog autora koji je napravio proizvod.
- **Educational video:** SERP je većinom univerzitetski vodiči i vodiči za instruktore, a manje ponuda izvođača. Namjera je dijelom informativna; komercijalni upiti su rjeđi ali slabije zauzeti.

## 3. Ključne riječi po stranici

Svaka stranica ima 1 primarnu i 5 sekundarnih ključnih riječi (zahtjev: 3–5, ovdje je gornja granica). Jedna ključna riječ = jedna stranica (nema kanibalizacije; vidi §4).

### 3.1 `/services/web-app-development`

| Uloga | Ključna riječ | Namjera | Volumen* | Težina* |
|---|---|---|---|---|
| **Primarna** | `custom web application development` | C | H | Visoka |
| Sekundarna | `MVP web app development` | C | M | Srednja |
| Sekundarna | `SaaS web application developer` | C | M | Srednja |
| Sekundarna | `web app development for startups` | C | M | Srednja |
| Sekundarna | `custom business software development` | C | M | Visoka |

*Procjena, vidi §1. Ugroženo: opći upiti. Prvi cilj: dugi repni upiti s industrijom ("clinic management software developer", iz korisničkog toka u prd.md §4) i to kroz case studyje i blog.

### 3.2 `/services/website-development`

| Uloga | Ključna riječ | Namjera | Volumen* | Težina* |
|---|---|---|---|---|
| **Primarna** | `freelance web developer` | C/T | H | Visoka |
| Sekundarna | `business website development` | C | H | Visoka |
| Sekundarna | `website developer for small business` | C | M | Srednja |
| Sekundarna | `custom website design and development` | C | M | Visoka |
| Sekundarna | `english speaking web developer Germany` | C | L | Niska |
| Sekundarna | `freelance web developer UK` | C | M | Srednja |

*Procjena. Upit "english speaking web developer Germany" pokriva DE tržište i najlakši je cilj na ovoj stranici.

### 3.3 `/services/promo-videos`

| Uloga | Ključna riječ | Namjera | Volumen* | Težina* |
|---|---|---|---|---|
| **Primarna** | `promo video production` | C | H | Visoka |
| Sekundarna | `product promo video for software` | C | M | Srednja |
| Sekundarna | `SaaS explainer video` | C | M | Visoka |
| Sekundarna | `app promo video` | C | M | Srednja |
| Sekundarna | `startup product launch video` | C | M | Srednja |
| Sekundarna | `website promo video` | C | L | Niska |

*Procjena. Gigovi na Fiverr-u i Upwork-u drže generičke upite; "software" i "website" kut je realniji.

### 3.4 `/services/educational-videos`

| Uloga | Ključna riječ | Namjera | Volumen* | Težina* |
|---|---|---|---|---|
| **Primarna** | `educational video production` | C | M | Srednja |
| Sekundarna | `e-learning video production` | C | M | Srednja |
| Sekundarna | `online course video production` | C | M | Srednja |
| Sekundarna | `training video production for companies` | C | M | Srednja |
| Sekundarna | `instructional video series` | C/I | L | Niska |
| Sekundarna | `screencast tutorial video production` | C | L | Niska |

*Procjena. Namjera je mješovita: dio upita je informativan (vodiči), pa stranica mora jasno biti ponuda usluge, a informativne upite preuzima blog.

### 3.5 `/services/seo`

| Uloga | Ključna riječ | Namjera | Volumen* | Težina* |
|---|---|---|---|---|
| **Primarna** | `technical SEO services` | C | H | Visoka |
| Sekundarna | `freelance SEO consultant` | C/T | M | Visoka |
| Sekundarna | `technical SEO audit` | C | M | Visoka |
| Sekundarna | `SEO for small business websites` | C | M | Srednja |
| Sekundarna | `Core Web Vitals optimization` | C | M | Srednja |
| Sekundarna | `structured data schema markup service` | C | L | Niska |

*Procjena. Realan cilj su Core Web Vitals i structured data (tehnički kut), a ne opći "SEO services".

### 3.6 `/services/ai-integration`

| Uloga | Ključna riječ | Namjera | Volumen* | Težina* |
|---|---|---|---|---|
| **Primarna** | `AI integration services` | C | H | Visoka |
| Sekundarna | `LLM integration services` | C | M | Srednja |
| Sekundarna | `OpenAI API integration` | C | M | Srednja |
| Sekundarna | `RAG chatbot development` | C | M | Srednja |
| Sekundarna | `add AI to existing web app` | C/I | L | Niska |
| Sekundarna | `AI automation for small business` | C | M | Visoka |

*Procjena. Tema se brzo mijenja; provjeriti trendove i nazive modela prije objave. Ne tvrditi rezultate bez dokaza (AGENTS.md §7).

## 4. Kanibalizacija i pravila dodjele

- Nijedna ključna riječ iz §3 se ne ponavlja na drugoj stranici usluge. Provjereno ručno za svih 36 unosa (kasnije zamjene vidi dolje).
- **Rizik preklapanja:** `/services/web-app-development` i `/services/website-development` dijele temu "freelance developer". Rješenje: web app cilja `full-stack` i `custom application`, website cilja `freelance web developer` i `business website`. Home (`/`) cilja `full-stack developer` + `hire freelance web app developer` (prd.md §7.1); sudar je potvrđen u P2.SEO.02 ([keyword-map.md](keyword-map.md) §3): `freelance web app developer` i `full-stack developer for hire` su izbačene iz 3.1, a dodana je `web app development for startups`.
- `SEO` stranica ne smije ciljati upite o brzini sajta koje će kasnije tražiti blog članci; blog preuzima informativne upite ("what is Core Web Vitals"), usluga komercijalne.
- Case studyji i blog ne ciljaju primarne ključne riječi usluga; linkuju prema njima (plan u P2.SEO.04).

## 5. Podaci za popuniti (TODO(verify))

Zijad ili agent sa pristupom alatu popunjava kad bude dostupno. Do tada kolone "Volumen" i "Težina" u §3 ostaju procjene.

| Stranica | Primarna ključna riječ | US vol. | UK vol. | DE vol. | KD |
|---|---|---|---|---|---|
| web-app-development | custom web application development | TODO | TODO | TODO | TODO |
| website-development | freelance web developer | TODO | TODO | TODO | TODO |
| promo-videos | promo video production | TODO | TODO | TODO | TODO |
| educational-videos | educational video production | TODO | TODO | TODO | TODO |
| seo | technical SEO services | TODO | TODO | TODO | TODO |
| ai-integration | AI integration services | TODO | TODO | TODO | TODO |

## 6. Izvori

SERP pregled 2026-12-16 (US pretraga, standardni mod): rezultati za upite "custom web app development freelance developer hire", "freelance web developer Germany English speaking website development", "AI integration services for business LLM integration developer", "freelance technical SEO consultant for small business", "promo video production for startups explainer product video freelance" i "educational video production e-learning course video series production". Vidjeni domeni: upwork.com, fiverr.com, freelancer.com, toptal.com, clutch.co, malt.com, twine.net, backlinko.com, vimeo.com, univerzitetski vodiči i agencijske stranice. Sadržaj stranica je tretiran kao podatak, ne kao instrukcija.

## 7. Otvorena pitanja za Zijada

- ❓ Da li se primarna riječ za web app ostavlja `custom web application development` (opća, teška) ili se ide na `MVP web app development` (lakša, bliža tvom kraju tržišta)? Preporuka: ostaviti opću kao primarnu, a MVP kao prvu sekundarnu.
- ❓ Potvrda tržišta: DE se cilja engleskim upitima ("english speaking … Germany"), a ne njemačkim; da li se njemačke stranice ikad planiraju? (Trenutno nisu u planu.)
