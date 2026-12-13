# PRD: lejliczijad.com

> **Product Requirements Document**: portfolio Zijada Lejlića, full-stack developera.
> Verzija 1.0 · 23.11.2026 · Vlasnik: Zijad Lejlić · Status: odobreno za Fazu 0 i Fazu 1
>
> Povezani dokumenti: [tech.md](tech.md) (tehnička specifikacija) · [AGENTS.md](AGENTS.md) (pravila za agente)
>
> Dokumentacija je na bosanskom. Sav kod, komentari, commit poruke i **sav sadržaj sajta su na engleskom (US English)**.

---

## Sadržaj
1. [Sažetak](#1-sažetak)
2. [Ciljevi, ne-ciljevi i metrike uspjeha](#2-ciljevi-ne-ciljevi-i-metrike-uspjeha)
3. [Publika i persone](#3-publika-i-persone)
4. [Ključni korisnički tokovi](#4-ključni-korisnički-tokovi)
5. [Mapa sajta i navigacija](#5-mapa-sajta-i-navigacija)
6. [Globalne funkcionalnosti](#6-globalne-funkcionalnosti)
7. [Specifikacija stranica](#7-specifikacija-stranica)
8. [Sadržaj i šta Zijad dostavlja](#8-sadržaj-i-šta-zijad-dostavlja)
9. [Nefunkcionalni zahtjevi](#9-nefunkcionalni-zahtjevi)
10. [Plan rada: faze i taskovi](#10-plan-rada-faze-i-taskovi)
11. [Rizici](#11-rizici)
12. [Otvorena pitanja](#12-otvorena-pitanja)
13. [Dnevnik odluka](#13-dnevnik-odluka)

---

## 1. Sažetak

lejliczijad.com je lični portfolio na engleskom jeziku. Cilj mu je da donosi **projekte od stranih klijenata** i **ponude za remote posao**.
Prikazuje web aplikacije, web sajtove, promo videa i edukativna videa, a za glavne projekte daje detaljne case studyje.

Sajt se izdvaja po tri stvari:
1. **Vizuelni identitet:** vortex od čestica u pozadini cijelog sajta i Zijadova glava od tačaka (iz 3D skena) u heru, uz animacije i interakcije na nivou agencijskih sajtova.
2. **Najbolji mogući tehnički kvalitet:** Lighthouse 95+, A+ sigurnosni headeri, WCAG 2.2 AA, savršen responsive.
3. **Dokaz kroz rezultate:** case studyji (problem → rješenje → rezultat), testimonijali, video prolazi i logotipi klijenata.

Primarna konverzija je **Book a call** (Cal.com). Sekundarne su kalkulator procjene, kontakt forma, lead magnet i download CV-a.

---

## 2. Ciljevi, ne-ciljevi i metrike uspjeha

### 2.1 Poslovni ciljevi
| # | Cilj | Metrika | Cilj (3 mj. nakon lansiranja) | Cilj (12 mj.) |
|---|---|---|---|---|
| G1 | Upiti za projekte | Zakazani pozivi + forme + kalkulator s emailom | ≥ 4 / mj. | ≥ 10 / mj. |
| G2 | Remote zaposlenje | Download CV-a + upiti od recruitera | ≥ 5 downloada / mj. | ≥ 15 / mj. |
| G3 | Organski saobraćaj | Klikovi iz Google Search Consolea | ≥ 300 / mj. | ≥ 2.000 / mj. |
| G4 | Lista leadova | Prijave za lead magnet | ≥ 10 / mj. | ≥ 40 / mj. |
| G5 | Kredibilitet | Recenzije na Clutchu + Google Business | ≥ 3 | ≥ 8 |

> Ciljne brojke su početna pretpostavka. Zijad ih može korigovati nakon prvog mjeseca podataka.

### 2.2 Ciljevi kvaliteta (obavezni prije lansiranja svake faze)
| Oblast | Zahtjev |
|---|---|
| Performanse | Lighthouse mobile ≥ 95 (Performance, Accessibility, Best Practices, SEO) na svim šablonima stranica |
| Core Web Vitals | LCP < 2,0 s (mobile, 4G), CLS < 0,05, INP < 200 ms |
| Sigurnost | securityheaders.com **A+**, Mozilla Observatory **A+**, SSL Labs **A+**, 0 nalaza visoke ili kritične težine u pen testu |
| Pristupačnost | WCAG 2.2 AA; 0 kritičnih i ozbiljnih axe nalaza; cijeli sajt prohodan samo tastaturom |
| Responsive | 0 horizontalnog skrola i 0 prelaska margina na 320–2560 px; testirano na pravim iOS i Android uređajima |
| SEO | Sve indeksabilne stranice imaju jedinstven title, description, canonical, OG sliku i validan JSON-LD; 0 grešaka u Search Consoleu |
| Stabilnost | 0 grešaka u konzoli; 0 neuspjelih E2E testova; 0 pokvarenih linkova |

### 2.3 Ne-ciljevi (namjerno ne radimo)
- Nema baze podataka ni admin panela. Sadržaj su MDX fajlovi u repou.
- Nema korisničkih naloga, logina ni klijentskog portala.
- Nema light teme.
- Nema preloadera.
- Nema zasebnih stranica po industrijama.
- Nema prodaje kurseva ni plaćanja na sajtu.
- Nema kolačića ni cookie bannera (analitika bez kolačića).
- Za sada nema drugih jezika osim engleskog, ali je struktura spremna za `/de/` i `/bs/`.

---

## 3. Publika i persone

**Tržišta:** DACH (DE, AT, CH), UK i Irska, SAD i Kanada, Skandinavija i Benelux.

| Persona | Ko je | Šta traži na sajtu | Glavni strah | Šta ga uvjerava |
|---|---|---|---|---|
| **P1 · Vlasnik malog ili srednjeg biznisa** (DACH) | Vlasnik klinike, građevinske firme, servisa | Može li ovaj čovjek digitalizovati moj biznis i koliko to košta | "Freelancer iz BiH će nestati usred projekta" | Case studyji iz sličnih biznisa, jasan proces, Impressum, intro video, testimonijali |
| **P2 · Founder startupa** (UK/US) | Treba MVP brzo | Brzina, tech stack, cijena | Loš kod koji se mora prepisati | Arhitektura u case studyju, tech stack, kalkulator, GitHub kvalitet |
| **P3 · PM u agenciji** (white-label) | Traži pouzdanog developera za outsourcing | Kvalitet, komunikacija, vremenska zona | Kašnjenja, slaba komunikacija | Proces, dostupnost, vremenska zona (CET), recenzije |
| **P4 · Recruiter ili hiring manager** | Remote pozicija | CV, iskustvo, stack, kako razmišlja | Ne zna stvarni nivo kandidata | CV za download, case studyji s arhitekturom, blog, Lab |
| **P5 · IT manager u većoj firmi** | Interni sistem | Sigurnost, skalabilnost, dokumentacija | Sigurnosni rizik | Sigurnosni pristup u case studyjima, proces, ugovorni uslovi |

---

## 4. Ključni korisnički tokovi

**F1 · Od Googlea do poziva (P1, P2)**
Google ("clinic management software developer") → stranica usluge ili case study → testimonijal → CTA "Book a call" → `/contact` → Cal.com (15 min Intro) → potvrda.

**F2 · Kalkulator (P1, P2)**
Home ili usluga → "Estimate your project" → `/estimate` (koraci) → raspon cijene i trajanja → po želji email za detaljnu procjenu → CTA "Book a consultation" (45 min).

**F3 · Recruiter (P4)**
LinkedIn ili direktni link → Home → About → `/resume` → Download PDF → po želji Book a call.

**F4 · Lead magnet (P1, P2)**
Blog članak ili kalkulator → "Free guide: How much does a custom web app cost" → email + Turnstile → email s linkom za download.

**F5 · Upoznaj me (svi)**
Hero → dugme "Meet me" → modal s intro videom (60–90 s) → CTA u modalu "Book a call".

---

## 5. Mapa sajta i navigacija

```
/                                   Home
/work                               Svi projekti (filter: All · Web apps · Websites · Videos)
/work/[slug]                        Case study (pun ili kratak)
/services                           Pregled usluga
/services/web-app-development
/services/website-development
/services/promo-videos
/services/educational-videos
/services/seo
/services/ai-integration
/about                              Bio, intro video, stack, vrijednosti
/process                            Kako radim
/lab                                Eksperimenti
/lab/[slug]
/blog                               Insights
/blog/[slug]
/estimate                           Kalkulator procjene
/contact                            Book a call (Cal.com) + forma
/resume                             CV (HTML + PDF)
/faq                                FAQ
/guide/web-app-cost                 Lead magnet landing
/privacy  /impressum  /terms        Pravne stranice
/404
/sitemap-index.xml  /robots.txt  /rss.xml  /llms.txt  /.well-known/security.txt
```

**Glavni meni (header):** Work · Services · About · Process · Blog · **[Book a call]** (CTA dugme)
**Sekundarno (footer):** Lab · Estimate · Resume · FAQ · Free guide · Privacy · Impressum · Terms · Social (LinkedIn, GitHub, YouTube, Clutch, Google)

**Pravila za URL-ove:** sve malim slovima, kebab-case, engleski, bez trailing slasha, bez datuma u slugu bloga. **Slug se nakon lansiranja nikad ne mijenja.** Ako mora, ide 301 redirect.

---

## 6. Globalne funkcionalnosti

### 6.1 Pozadina: Particle Vortex (kroz cijeli sajt)
- Jedan WebGL canvas `position: fixed` iza sadržaja, zajednički za sve stranice. Pri navigaciji ostaje živ (ne restartuje se).
- Stil Dust Vortexa: hiljade sitnih bijelih i sivih čestica koje kruže u vrtlogu (curl noise), s povremenim akcentnim (plavim) česticama.
- Reaguje na miša (blago odbijanje ili privlačenje), skrol (brzina i rotacija vrtloga) i prelaze stranica.
- Nivoi kvaliteta po uređaju: high, medium, low, static. Na `prefers-reduced-motion` i bez WebGL-a prikazuje se statična slika.
- Pauzira se kad tab nije vidljiv. Nikad ne blokira čitanje sadržaja: kontrast teksta mora ostati AA i iznad vortexa.

### 6.2 Hero: glava od tačaka
- Model iz 3D skena Zijadove glave, prikazan kao oblak tačaka u Orvane stilu.
- **Intro:** na prvom učitavanju čestice izlete iz vortexa i formiraju lice (≤ 2,5 s). Tekst hero sekcije je vidljiv **odmah** (LCP je tekst, ne canvas).
- **Prati miša:** glava se blago okreće prema kursoru (ograničen ugao, opruga s prigušenjem). Na mobilnom reaguje na nagib telefona samo ako je dozvoljeno; inače blago automatsko kretanje.
- **Hover:** čestice oko kursora se razbježe pa se vrate.
- **Skrol:** dok se skrola niz Home, glava se raspada i čestice se pretapaju u vortex.
- Dok skena nema, koristi se privremeni generički model (task P1.FACE.02).

### 6.3 Magnetni custom kursor
- Krug koji prati miša s inercijom. Mijenja oblik i labelu na hoveru: `View` (projekti), `Play` (video), `Drag` (slider), `Open` (spoljni linkovi).
- Dugmad i CTA linkovi "privlače" kursor (magnetni efekat).
- Isključen na touch uređajima, s `prefers-reduced-motion` i u poljima za unos (ostaje sistemski kursor). Sistemski kursor se nikad ne skriva nad tekstom koji se može selektovati.

### 6.4 Prelazi između stranica
- Filmski prelaz kroz čestice: vortex se ubrza i "proguta" staru stranicu, pa se nova pojavi. Ukupno ≤ 700 ms; navigacija se nikad ne usporava zbog animacije (pre-fetch u pozadini).
- Implementacija: Astro View Transitions + kontroler čestica. Fallback je kratki cross-fade, a uz reduced motion nema animacije.
- Fokus se nakon navigacije premješta na `<h1>` nove stranice, a naslov se najavljuje screen readeru.

### 6.5 Scroll animacije
- Reveal naslova (split po riječima ili linijama), parallax slika, skaliranje kartica, brojači.
- **Pravilo:** sadržaj je čitljiv i bez JavaScripta; animacija nikad ne krije sadržaj duže od 600 ms; ništa ne "čeka" da se animira.
- Smooth scroll (Lenis) samo na desktopu i bez reduced motion; nativni skrol se ne lomi (anchor linkovi, tastatura, `Ctrl+F` rade).

### 6.6 Header i meni
- Header: logo (ime "Zijad Lejlić" kao wordmark), linkovi, CTA "Book a call", badge dostupnosti.
- Header se sakrije pri skrolu dole i pokaže pri skrolu gore; na vrhu stranice je proziran.
- Mobilni meni: fullscreen overlay s velikim linkovima, animiranim ulazom i fokus trapom; zatvara se na `Esc`, X ili klik na link.
- Aktivna stranica je označena (`aria-current="page"`).

### 6.7 Badge dostupnosti
- Zelena pulsirajuća tačka + tekst iz konfiguracije: `Available for new projects — January 2027` / `Limited availability` / `Fully booked until …`.
- Mijenja se u jednom fajlu (`src/data/site.ts`). Prikazuje se u headeru (desktop), heru, na Contactu i u footeru.

### 6.8 Footer
- Veliki završni CTA ("Have a project in mind?" + Book a call + email), navigacija, social linkovi, lokalno vrijeme (CET/CEST, živi sat), badge dostupnosti, pravni linkovi, © godina.

### 6.9 Video (lite embed)
- YouTube preko `youtube-nocookie.com`, s lite facadeom (poster slika + Play dugme). Iframe se učitava **tek na klik**.
- Intro video se otvara u modalu (fokus trap, `Esc`, vraćanje fokusa). Titlovi su uvijek uključeni; transkript je na About stranici.

### 6.10 Analitika događaja
Prate se događaji: `cta_book_call_click`, `cal_booking_opened`, `contact_submit_success`, `estimate_started`, `estimate_completed`, `estimate_email_sent`, `lead_magnet_submit`, `resume_download`, `video_play` (id), `outbound_live_project` (slug), `meet_me_open`.

---

## 7. Specifikacija stranica

Za svaku stranicu važi: jedinstveni `<title>` (≤ 60 znakova), meta description (140–160 znakova), canonical, generisana OG slika, breadcrumbs (osim Home), JSON-LD, tačno jedan `<h1>`, logična hijerarhija naslova i jasan CTA na kraju.

### 7.1 Home `/`
**Svrha:** u 5 sekundi reći ko je Zijad, šta radi i za koga, pa voditi ka radovima i pozivu.
**Glavna ključna riječ:** `full-stack developer` + `hire freelance web app developer`.
Sekcije, redom:
1. **Hero:** H1 (vrijednosna propozicija), podnaslov, CTA `Book a call` + `View work`, dugme `Meet me` (video), badge dostupnosti, glava od tačaka.
2. **Logo traka:** animirani marquee logotipa klijenata (pauzira se na hover i fokus, uz reduced motion je statičan).
3. **Selected work:** 5 glavnih projekata (velike kartice, hover s videom ili slikom, kursor `View`).
4. **Services:** 4 glavne + 2 dodatne usluge, link na svaku stranicu.
5. **Results / stats:** 3–4 brojača (godine iskustva, broj projekata, korisnici sistema…), samo provjerene brojke.
6. **Testimonials:** slider ili mreža (tekst + slika + ime + pozicija), 1 video testimonijal, linkovi na Clutch i Google.
7. **Process teaser:** 5 koraka, link na `/process`.
8. **Insights:** 3 najnovija članka (Faza 2).
9. **Final CTA:** "Let's build something" + Book a call + Estimate.

### 7.2 Work `/work`
- H1 + kratki uvod; filter tabovi `All · Web apps · Websites · Videos` (stanje se čuva u URL-u `?type=app`, a link se može dijeliti).
- Mreža kartica: naslov, klijent, tip, 2–3 taga stacka, godina, thumbnail (AVIF). Puni case studyji su vizuelno istaknuti.
- Video projekti: kartica s posterom; klik vodi na kratki case study s embedom.
- Bez JS-a su vidljivi svi projekti (filter je progresivno poboljšanje).

### 7.3 Case study `/work/[slug]`
**Pun case study** (Avicena, Karamujić Petrol, Limont, KP Bau, Rezervacija):
1. **Hero:** naslov, klijent, jednorečenični ishod, velika slika ili video.
2. **Summary kartica:** Client · Industry · Services · Timeline · Stack · Role · Live link · ključni rezultat.
3. **The challenge:** kako je klijent radio prije i u čemu je bio problem.
4. **Who uses it & how:** korisnici, uloge, tipičan dan s aplikacijom.
5. **The solution:** ključne funkcionalnosti (3–6 blokova sa screenshotom).
6. **Architecture:** dijagram (SVG) + stack + zašto je izabran.
7. **Process:** skice, wireframes, iteracije, odluke.
8. **Before / after:** slider za poređenje ili dvije kolone.
9. **Results:** brojke (okvirne su označene sa "~"), kvalitativni ishodi.
10. **Video walkthrough:** lite YouTube embed + transkript (sklopivi).
11. **Testimonial** klijenta.
12. **Next project** + CTA.

**Kratki case study** (APS Aluminium, Promax Home, Aligner, Limont reels, ostala videa): hero, summary kartica, 1–2 pasusa, galerija ili video, live link, next project.

### 7.4 Services `/services` i `/services/[slug]`
Svaka stranica usluge:
- H1 s ključnom riječi, uvod (problem klijenta), **šta dobijaš** (deliverables), **za koga je**, **proces** (specifičan za uslugu), **relevantni projekti** (2–3 kartice), **tehnologije**, **okvirna cijena i trajanje** ("Projects typically from €X", iz kalkulatora), **FAQ** (4–6 pitanja, FAQPage schema), CTA (Book a call + Estimate).
- JSON-LD: `Service` + `BreadcrumbList` + `FAQPage`.
- Ciljane ključne riječi definiše se kroz keyword research (task P2.SEO.*).

### 7.5 About `/about`
- H1, profesionalna fotografija, priča (ko sam, odakle, kako radim, zašto strani klijenti), **intro video** + transkript, vrijednosti (3–4), tech stack (grupisan), timeline iskustva, "Working with me from abroad" (vremenska zona CET, jezici, komunikacija, alati, način plaćanja), CTA.
- JSON-LD: `Person` (sa `sameAs`: LinkedIn, GitHub, YouTube, Clutch).

### 7.6 Process `/process`
- 6 faza: Discovery call → Proposal & estimate → Design → Development (sedmični demo) → Launch → Support.
- Za svaku fazu: šta se dešava, šta klijent dobija, trajanje, alati. Plus komunikacija (Slack/email/Meet), plaćanje (milestones), vlasništvo koda.
- CTA: Book a call.

### 7.7 Lab `/lab` i `/lab/[slug]`
- Mreža eksperimenata, svaki se učitava lijeno, s kratkim opisom tehnike.
- Početna 3 eksperimenta: (1) **Vortex playground** sa sliderima parametara, (2) **Particle text** (tekst od čestica koji korisnik upiše; samo lokalno, ništa se ne šalje), (3) **Face scan explained**: kako je napravljen hero (pipeline, za recruitere i developere).

### 7.8 Blog `/blog` i `/blog/[slug]`
- Listing s tagovima, stranica članka s TOC-om, vremenom čitanja, autorom, datumom objave i izmjene, povezanim člancima, CTA blokom i lead magnet blokom.
- JSON-LD `BlogPosting`; RSS feed.
- Plan: 1–2 članka mjesečno. Prva 3 se pišu u Fazi 2 (teme u P2.BLOG.*).

### 7.9 Estimate `/estimate` (kalkulator)
- Koraci (jedan po ekranu, progress bar, nazad/naprijed, stanje u URL-u):
  1. Tip projekta (kartice): Landing page · Business website · Website + CMS/blog · Web shop · Custom web app (MVP) · Complex web app / SaaS · Promo video · Educational video series
  2. Obim (ovisi o tipu): broj stranica, broj videa, trajanje videa, broj korisničkih uloga
  3. Funkcionalnosti (checkboxovi): custom design, auth & roles, payments, booking, admin dashboard, integrations (broj), AI feature, multilingual (broj jezika), SEO setup, content writing, data migration
  4. Rok: Standard · Fast-track
  5. **Rezultat:** raspon cijene (npr. `€4,500 – €7,000`), raspon trajanja (sedmice), šta je uključeno, disclaimer ("Estimate only; final quote after a discovery call") + CTA `Book a 45-min consultation` + opcija "Email me this estimate" (ime, email, Turnstile).
- Formula je u [tech.md §11](tech.md#11-kalkulator-procjene); tabela sati i satnica su u privatnom `content/intake/pricing.md` (P1.ENV.21). Satnica se nigdje ne prikazuje.
- Radi i na mobilnom, potpuno dostupan tastaturom i screen readerom (rezultat se najavljuje kroz `aria-live`).

### 7.10 Contact `/contact`
- H1, kratki tekst, **dva tipa poziva** (kartice): `Intro call · 15 min · free` i `Project consultation · 45 min`.
- Cal.com embed se učitava **na klik** (facade), kako se ništa sa strane ne bi učitavalo bez akcije korisnika. Alternativa je direktan link na Cal.com.
- **Kontakt forma** (alternativa): ime\*, email\*, kompanija, tip projekta (select), budžet (raspon), rok, poruka\* (≤ 5.000 znakova), checkbox za Privacy\*, Turnstile, honeypot. Stanja: idle / sending / success / error, uz poruke za svako polje.
- Info: email `support@lejliczijad.com`, lokalno vrijeme, vremena odgovora ("I reply within 24h on business days"), badge dostupnosti, intro video link.

### 7.11 Resume `/resume`
- HTML verzija CV-a (semantička, štampa se lijepo) + dugme `Download PDF`. PDF se generiše pri buildu iz istih podataka (jedan izvor istine).
- Sekcije: summary, skills, experience, selected projects (linkovi na case studyje), education, languages, contact.

### 7.12 FAQ `/faq`
- Grupe: Working together · Pricing & payment · Timeline · Technical · Remote/timezone. Accordion (nativni `<details>`), FAQPage schema.

### 7.13 Lead magnet `/guide/web-app-cost`
- Landing: naslov "How Much Does a Custom Web App Cost in 2027?", šta je u vodiču, preview 2–3 stranice, forma (ime, email, Turnstile, checkbox za privacy) → email s linkom za download (potpisan, ističe za 7 dana).
- Vodič: PDF od 12–20 stranica, dizajniran u brendu.

### 7.14 Pravne stranice
- **Privacy Policy (GDPR):** Zijad kao rukovalac podacima (fizičko lice), koji se podaci prikupljaju (forme, kalkulator email, lead magnet, Cal.com), obrađivači (Cloudflare, Resend, Cal.com, Umami, YouTube na klik, Hostinger email), pravni osnov, rokovi čuvanja, prava korisnika, kontakt.
- **Impressum:** ime i prezime, adresa, email, telefon; napomena da je Zijad fizičko lice (freelancer). Status registracije se ne izmišlja.
- **Terms of Service:** korištenje sajta, kalkulator je samo okvirna procjena, intelektualna svojina sadržaja, ograničenje odgovornosti, mjerodavno pravo.
- Sve pravne stranice imaju datum zadnje izmjene. **Napomena:** tekstove piše agent, ali ih prije objave **pregleda Zijad** (po mogućnosti i pravnik), jer agent nije pravni savjetnik.

### 7.15 404
- Kreativna 404 (čestice formiraju "404"), linkovi na Home, Work i Contact, pretraga projekata, `noindex`.

---

## 8. Sadržaj i šta Zijad dostavlja

### 8.1 Projekti
| Projekat | Format | Live link | Napomena |
|---|---|---|---|
| Avicena management system | **Pun CS** | ? | Sistem za polikliniku |
| Karamujić Petrol | **Pun CS** | ? | Web + aplikacija |
| Limont | **Pun CS** | ? | Web + aplikacija |
| KP Bau | **Pun CS** | ? | |
| Rezervacija (booking app) | **Pun CS** (obavezno) | ? | |
| APS Aluminium | Kratki | aps-aluminium.ba | Samo sajt (+ reel) |
| Promax Home | Kratki | promaxhome.ba | Samo sajt |
| Aligner | Kratki | ? | |
| Limont reels i ostala videa | Kratki (video) | YouTube | Videa su bez govora |

### 8.2 Upitnik po projektu (Zijad popunjava, agent pretvara u case study)
1. Ko je klijent (djelatnost, veličina, država)?
2. Kako su radili prije (papir, Excel, stari sistem)? Šta ih je najviše boljelo?
3. Šta si napravio? Navedi 3–6 ključnih funkcionalnosti.
4. Ko koristi aplikaciju (uloge, koliko ljudi) i kako izgleda tipičan dan?
5. Tehnologije i zašto baš one?
6. Koliko je trajalo i koja je bila tvoja uloga (sam, s timom)?
7. Okvirni rezultati (vrijeme, greške, prihod, broj rezervacija, korisnici…). Napiši odakle znaš.
8. Najteži tehnički problem i kako si ga riješio.
9. Screenshotovi (desktop + mobilni), skice ili wireframes, ako postoje.
10. Dozvola za live link? Ima li demo nalog?
11. Testimonijal klijenta (ili kontakt da ga zamolimo).

### 8.3 Ostali materijali
- 3D sken glave (uputstvo u P0.SCAN), profesionalna fotografija (portret, 3:4, min. 2000 px), kratka biografija, podaci za CV.
- 4–10 testimonijala (tekst, fotografija, ime, pozicija, kompanija, LinkedIn URL) + 1–2 video testimonijala (30–60 s).
- Logotipi klijenata (SVG ili PNG s providnom pozadinom), dozvola za prikaz.
- YouTube linkovi svih videa ili sirovi fajlovi za upload.
- Podaci za Impressum: puno ime, adresa, telefon.
- Linkovi profila: LinkedIn, GitHub, YouTube, Clutch, Google Business.

---

## 9. Nefunkcionalni zahtjevi

| ID | Oblast | Zahtjev |
|---|---|---|
| NFR-01 | Performanse | Početni JS ≤ 90 KB gzip (bez WebGL chunka koji se učitava lijeno); CSS ≤ 35 KB gzip; najviše 3 preloadovana fonta |
| NFR-02 | Performanse | LCP element je tekst (H1); WebGL se inicijalizuje nakon prvog paint-a i ne blokira main thread duže od 50 ms |
| NFR-03 | Performanse | WebGL drži ≥ 55 FPS na srednjem laptopu i ≥ 30 FPS na srednjem Android telefonu; ako padne ispod toga, kvalitet se automatski smanjuje |
| NFR-04 | Pristupačnost | WCAG 2.2 AA; vidljiv fokus; skip link; `prefers-reduced-motion` poštovan svuda; kontrast teksta ≥ 4,5:1 |
| NFR-05 | Responsive | Breakpointi 360/480/768/1024/1280/1536/1920; fluidna tipografija; testirano 320–2560 px; landscape na telefonu |
| NFR-06 | Browseri | Zadnje 2 verzije Chromea, Edgea, Firefoxa i Safarija (macOS i iOS); Samsung Internet; iOS 16+ |
| NFR-07 | Sigurnost | Strogi CSP bez `unsafe-inline` za skripte; HSTS preload; sve ulaze validira server; rate limit; Turnstile; 0 tajni u repou |
| NFR-08 | Privatnost | Bez kolačića; treće strane (Cal.com, YouTube) se učitavaju tek na klik; GDPR Privacy Policy |
| NFR-09 | SEO | SSG HTML za svaku stranicu; validan JSON-LD; sitemap; canonical; OG; hreflang struktura; IndexNow |
| NFR-10 | Pouzdanost | Sajt radi bez JS-a (osim kalkulatora, za koji postoji `<noscript>` poruka i link na kontakt) |
| NFR-11 | Održavanje | Novi projekat ili članak se dodaje jednim MDX fajlom + slikama; build pada ako nedostaje obavezno polje |
| NFR-12 | Kvalitet koda | TypeScript strict, 0 lint grešaka, testovi zeleni u CI-u, svaki PR prolazi review |

---

## 10. Plan rada: faze i taskovi

### 10.1 Legenda
- `[ ]` nije započeto · `[~]` u toku (uz oznaku ko radi) · `[x]` završeno · `[!]` blokirano (uz razlog)
- **Ko:** `A` = agent · `Z` = Zijad · `A+Z` = agent priprema, Zijad odobrava ili radi ručni korak
- **Zavisi:** ID-jevi taskova koji moraju biti završeni prije
- **Gotovo kad:** kriterij prihvatanja; task nije gotov dok svi nisu ispunjeni
- Svaki task = jedna grana = jedan PR (osim `Z` taskova). Detaljna pravila su u [AGENTS.md](AGENTS.md).

### 10.2 Pregled faza
| Faza | Sadržaj | Izlaz |
|---|---|---|
| **0 · Priprema** | Nalozi, DNS, email, prikupljanje sadržaja, 3D sken | Sve spremno za razvoj |
| **1 · Temelj i jezgro** | Repo, CI, dizajn sistem, layout, vortex, hero, kursor, prelazi, Home, Work + 5 case studyja, About, Contact, pravne stranice, SEO osnova, analitika | **Lansiranje v1** |
| **2 · Proširenje** | Usluge, kratki projekti, blog, kalkulator, lead magnet, Process, FAQ, Lab, Resume, testimonijali i recenzije | **Lansiranje v2** |
| **3 · Hardening** | Pen test, sigurnosni audit, puni QA, performanse, SEO audit, monitoring | **Produkcija sertifikovana** |
| **4 · Rast (stalno)** | Blog kalendar, mjesečni SEO izvještaj, kvartalni sigurnosni scan | Kontinuirano |

> Faza 3 ima i "mini" verziju (P1.QA) prije lansiranja v1, da v1 nikad ne izađe netestiran.

---

### FAZA 0: Priprema

#### P0.ACC: Nalozi i pristupi
- [x] **P0.ACC.01** Napraviti privatni GitHub repo `lejliczijad-portfolio` i dati agentu pristup (gh CLI login) · Ko: Z · Gotovo kad: `gh repo view` radi iz terminala.
- [x] **P0.ACC.02** Napraviti Cloudflare nalog (ako ne postoji) i uključiti 2FA · Ko: Z · Gotovo kad: nalog postoji, 2FA je aktivan.
- [x] **P0.ACC.03** Napraviti Cal.com nalog, povezati Google kalendar, podesiti radno vrijeme (CET) · Ko: Z · Gotovo kad: kalendar je povezan.
- [x] **P0.ACC.04** Napraviti Cal.com tip poziva "Intro call" (15 min, besplatno, 10 min buffer, min. 12 h unaprijed) · Ko: Z · Zavisi: P0.ACC.03 · Gotovo kad: javni link radi.
- [x] **P0.ACC.05** Napraviti Cal.com tip poziva "Project consultation" (45 min, pitanja: tip projekta, budžet, rok) · Ko: Z · Zavisi: P0.ACC.03 · Gotovo kad: javni link radi.
- [x] **P0.ACC.06** Napraviti Resend nalog · Ko: Z · Gotovo kad: nalog postoji.
- [x] **P0.ACC.07** Napraviti Umami Cloud nalog i website `lejliczijad.com`; dati agentu website ID · Ko: Z · Gotovo kad: ID je upisan u `.env.example` dokumentaciju (ID nije tajna). · **Website ID:** `5ffb4174-1d86-495f-97a7-7fca89f695d9`, skripta `https://cloud.umami.is/script.js` (P1.ENV.07 ga prenosi u `.env.example` kao `PUBLIC_UMAMI_WEBSITE_ID`).
- [x] **P0.ACC.08** Google Search Console: dodati Domain property `lejliczijad.com` (DNS verifikacija ide u P0.DNS) · Ko: Z · Gotovo kad: property čeka verifikaciju. · **TXT za verifikaciju** (nije tajna, unosi se u P0.DNS.09 kao TXT na `@`): `google-site-verification=UO9oNuitP7CPTaSxqZsjOQ2y1MtG_1HfptPNAOmnyd8`
- [ ] **P0.ACC.09** Bing Webmaster Tools: uvoz iz Search Consolea · Ko: Z · Zavisi: P3.SEO.01 · Gotovo kad: sajt je dodan.
- [ ] **P0.ACC.10** Napraviti ili srediti Clutch profil (usluge, opis, portfolio) · Ko: Z · Gotovo kad: profil je javan; URL je poslan agentu.
- [ ] **P0.ACC.11** Napraviti ili srediti Google Business profil (service-area business, bez javne adrese) · Ko: Z · Gotovo kad: profil je verifikovan; URL je poslan.
- [ ] **P0.ACC.12** Srediti YouTube kanal (ime, avatar, banner, opis s linkom na sajt) · Ko: Z · Gotovo kad: kanal je spreman za upload.
- [ ] **P0.ACC.13** Srediti LinkedIn profil (headline usklađen s pozicijom sa sajta, link na sajt) · Ko: Z · Gotovo kad: URL je poslan agentu.

#### P0.DNS: Domena, DNS i email (oprezno, ne smije se prekinuti support@ email)
- [ ] **P0.DNS.01** Izvesti **sve** postojeće DNS zapise iz Hostinger panela (screenshot + lista: A, AAAA, CNAME, MX, TXT, SRV) · Ko: Z · Gotovo kad: lista je u `docs/dns-backup.md` (bez tajni).
- [ ] **P0.DNS.02** Agent pregleda listu i pripremi plan migracije (koji zapisi idu u Cloudflare, posebno MX/SPF/DKIM za Hostinger email) · Ko: A · Zavisi: P0.DNS.01 · Gotovo kad: plan je u `docs/dns-plan.md` i Zijad ga je odobrio.
- [ ] **P0.DNS.03** Dodati domenu u Cloudflare (Free plan) i provjeriti da su svi zapisi iz backupa uvezeni · Ko: Z (A vodi) · Zavisi: P0.DNS.02 · Gotovo kad: svi zapisi postoje u Cloudflareu, MX je "DNS only".
- [ ] **P0.DNS.04** Promijeniti nameservere u Hostingeru na Cloudflare · Ko: Z · Zavisi: P0.DNS.03 · Gotovo kad: Cloudflare pokazuje status "Active".
- [ ] **P0.DNS.05** Testirati email: poslati na i sa `support@lejliczijad.com` (Gmail → support i support → Gmail) · Ko: Z · Zavisi: P0.DNS.04 · Gotovo kad: oba smjera rade.
- [ ] **P0.DNS.06** Verifikovati Resend domenu (DKIM `resend._domainkey`, SPF i MX za `send.` subdomenu) · Ko: Z (A daje vrijednosti) · Zavisi: P0.DNS.04, P0.ACC.06 · Gotovo kad: Resend pokazuje "Verified".
- [ ] **P0.DNS.07** Spojiti SPF root zapis tako da uključuje Hostinger (i ništa ne prelazi limit od 10 lookupa) · Ko: A+Z · Zavisi: P0.DNS.06 · Gotovo kad: SPF validator prolazi.
- [ ] **P0.DNS.08** Dodati DMARC `p=none` s izvještajima (prelazi na `quarantine` u P3.SEC.20) · Ko: A+Z · Gotovo kad: DMARC validator prolazi.
- [ ] **P0.DNS.09** Verifikovati Search Console (TXT zapis) · Ko: Z · Zavisi: P0.DNS.04, P0.ACC.08 · Gotovo kad: "Ownership verified".
- [ ] **P0.DNS.10** Uključiti DNSSEC u Cloudflareu (i DS zapis u Hostingeru) · Ko: Z · Zavisi: P0.DNS.04 · Gotovo kad: DNSSEC validator prolazi.
- [ ] **P0.DNS.11** Dodati CAA zapise (dozvoljeni CA-ovi za Cloudflare) · Ko: A+Z · Gotovo kad: zapis postoji, SSL i dalje radi.
- [ ] **P0.DNS.12** SSL/TLS mod "Full (strict)", "Always Use HTTPS", minimalni TLS 1.2, TLS 1.3 uključen · Ko: Z · Gotovo kad: podešavanja su potvrđena screenshotom.

#### P0.CNT: Prikupljanje sadržaja
- [x] **P0.CNT.01** Agent pripremi upitnik iz §8.2 kao `content/intake/project-questionnaire.md` · Ko: A · Gotovo kad: fajl postoji.
- [ ] **P0.CNT.02** Uz Zijadovu dozvolu, agent pregleda lokalne foldere projekata (`~/Desktop/avicena_menagment_system`, `KpBau`, `rezervacija`, `aligner`, `limont reels`) i izvuče stack, funkcionalnosti i strukturu u `content/intake/<projekat>-notes.md`. **Samo čita, ništa ne mijenja, bez tajni.** · Ko: A · Gotovo kad: 5 fajlova s bilješkama.
- [ ] **P0.CNT.03** Zijad popuni upitnik za **Avicenu** · Ko: Z · Zavisi: P0.CNT.01 · Gotovo kad: svih 11 odgovora.
- [ ] **P0.CNT.04** Zijad popuni upitnik za **Karamujić Petrol** · Ko: Z · Gotovo kad: svih 11 odgovora.
- [ ] **P0.CNT.05** Zijad popuni upitnik za **Limont** · Ko: Z · Gotovo kad: svih 11 odgovora.
- [ ] **P0.CNT.06** Zijad popuni upitnik za **KP Bau** · Ko: Z · Gotovo kad: svih 11 odgovora.
- [ ] **P0.CNT.07** Zijad popuni upitnik za **Rezervaciju** · Ko: Z · Gotovo kad: svih 11 odgovora.
- [ ] **P0.CNT.08** Kratki podaci za APS Aluminium, Promax Home, Aligner i Limont reels (2–3 rečenice + linkovi) · Ko: Z · Gotovo kad: podaci su u `content/intake/short-projects.md`.
- [ ] **P0.CNT.09** Screenshotovi za 5 glavnih projekata (desktop 1440 px + mobilni 390 px, ključni ekrani, **bez pravih ličnih podataka pacijenata ili kupaca**) · Ko: Z (A može snimiti javne sajtove) · Gotovo kad: slike su u `content/intake/assets/<projekat>/`.
- [x] **P0.CNT.10** Agent napiše email ili poruku za klijente s molbom za testimonijal (EN + BS verzija, sa 4 vodeća pitanja) · Ko: A · Gotovo kad: šablon je u `content/intake/testimonial-request.md`.
- [ ] **P0.CNT.11** Zijad pošalje molbe za testimonijale i prikupi 4–10 odgovora (tekst + fotografija + dozvola) · Ko: Z · Zavisi: P0.CNT.10 · Gotovo kad: odgovori su u `content/intake/testimonials/`.
- [ ] **P0.CNT.12** Zamoliti 1–2 klijenta za video testimonijal (30–60 s, uz uputstvo za snimanje telefonom) · Ko: Z · Gotovo kad: video fajlovi su primljeni.
- [ ] **P0.CNT.13** Prikupiti logotipe klijenata (SVG ili PNG) + dozvolu · Ko: Z · Gotovo kad: logotipi su u `content/intake/logos/`.
- [ ] **P0.CNT.14** Uploadovati videa na YouTube (naslov, opis i tagovi na engleskom, šablon priprema agent) · Ko: Z (A piše metapodatke) · Gotovo kad: lista YouTube ID-jeva je u `content/intake/videos.md`.
- [ ] **P0.CNT.15** Profesionalna fotografija (portret; neutralna tamna pozadina idealno se uklapa) · Ko: Z · Gotovo kad: fajl je u `content/intake/photo/`.
- [ ] **P0.CNT.16** Podaci za CV (iskustvo, obrazovanje, jezici, vještine) · Ko: Z · Gotovo kad: `content/intake/resume.md`.
- [ ] **P0.CNT.17** Podaci za Impressum (ime, adresa, telefon) · Ko: Z · Gotovo kad: podaci su poslani agentu (unose se u `src/data/legal.ts`).

#### P0.SCAN: 3D sken glave (iPhone 17 Pro Max)
- [x] **P0.SCAN.01** Agent napiše uputstvo `docs/face-scan-guide.md` (aplikacija, svjetlo, poza, izvoz) · Ko: A · Gotovo kad: uputstvo postoji.
- [x] **P0.SCAN.02** Snimiti sken po uputstvu. Preporuka: **Polycam ili Scaniverse, photo/photogrammetry mod; skenira druga osoba** koja te obiđe u 3 kruga (visina očiju, iznad, ispod), 80–150 fotografija. Neutralan izraz, otvorene oči, bez naočala, mat koža (bez sjaja), raspršeno svjetlo (oblačan dan ili prozor), mirno sjedenje, ramena u kadru · Ko: Z · Gotovo kad: postoji model bez rupa na licu.
- [x] **P0.SCAN.03** Izvesti `.glb` (s teksturom) i, ako postoji, `.ply` point cloud; plus 3 referentne fotografije (front, lijevi i desni profil) · Ko: Z · Gotovo kad: fajlovi su u `content/intake/scan/`.
- [x] **P0.SCAN.04** Agent provjeri kvalitet skena (rupe, šum, proporcije) i javi treba li ponoviti · Ko: A · Zavisi: P0.SCAN.03 · Gotovo kad: sken je odobren ili su poslane precizne upute za ponovno snimanje.

---

### FAZA 1: Temelj i jezgro (→ lansiranje v1)

#### P1.ENV: Projekt, alati, CI
- [x] **P1.ENV.01** Inicijalizovati Astro projekat (TypeScript strict, pnpm, Node LTS u `.nvmrc`, tačne verzije u `package.json`) · Ko: A · Gotovo kad: `pnpm dev` i `pnpm build` rade.
- [x] **P1.ENV.02** Struktura foldera prema [tech.md §3](tech.md#3-struktura-repozitorija) + path aliasi (`@/components` …) · Ko: A · Zavisi: P1.ENV.01 · Gotovo kad: aliasi rade u Astro, TS-u i Vitestu. · **Bilješka (2026-11-25):** Astro i TS su provjereni ([archive PR 14](https://github.com/ZijadLejlic/lejliczijad-portfolio-archive/pull/14)); provjera aliasa u Vitestu je prebačena u P1.ENV.08 (Zijadova odluka, opcija B). Smoke test aliasa u Vitestu prolazi u P1.ENV.08 (`tests/unit/setup.test.ts`, `tests/api/setup.test.ts`).
- [x] **P1.ENV.03** ESLint (flat config, astro, ts, svelte, jsx-a11y pravila) + Prettier (+ astro i svelte plugin) · Ko: A · Gotovo kad: `pnpm lint` prolazi, `pnpm format` radi.
- [x] **P1.ENV.04** Stylelint za CSS (order, no-hardcoded colors osim tokena) · Ko: A · Gotovo kad: `pnpm lint:css` prolazi.
- [x] **P1.ENV.05** Husky + lint-staged (lint i format na commitu) + commitlint (Conventional Commits) · Ko: A · Gotovo kad: neispravan commit je odbijen.
- [x] **P1.ENV.06** `.editorconfig`, `.gitattributes`, `.gitignore` (uključujući `.env*`, `.dev.vars`, `content/intake/scan/*.glb` ako je prevelik) · Ko: A · Gotovo kad: fajlovi postoje.
- [x] **P1.ENV.07** Shema env varijabli (`astro:env` ili zod) + `.env.example` + `.dev.vars.example` · Ko: A · Gotovo kad: build pada s jasnom porukom ako fali obavezna varijabla.
- [x] **P1.ENV.08** Vitest setup (+ `@cloudflare/vitest-pool-workers` za API) · Ko: A · Gotovo kad: primjer testa prolazi u `pnpm test`; smoke test potvrđuje da `@/*` alias radi u Vitestu (preneseno iz P1.ENV.02). · **Bilješka (2026-11-25):** paket je preimenovan u `@cloudflare/vitest-plugin` (stari je deprecated); projekti `unit` (Node) i `api` (workerd) u `vitest.config.ts`.
- [x] **P1.ENV.09** Playwright setup (chromium, webkit, firefox, Pixel 7, iPhone 15) + `?fx=off` mod za stabilne screenshotove · Ko: A · Gotovo kad: smoke test prolazi.
- [x] **P1.ENV.10** GitHub Actions `ci.yml`: install (cache) → lint → typecheck → unit → build → e2e · Ko: A · Zavisi: P1.ENV.03–09 · Gotovo kad: CI je zelen na PR-u.
- [x] **P1.ENV.11** GitHub Actions `security.yml`: `pnpm audit`, gitleaks, CodeQL · Ko: A · Gotovo kad: radi na PR-u i sedmično (cron). · **Bilješka (2026-11-26):** `pnpm audit` i gitleaks rade na PR-u i sedmično; CodeQL job postoji, ali je isključen (`vars.CODEQL_ENABLED`), jer code scanning na privatnom repou ličnog naloga traži GitHub Code Security. Repo ostaje privatan (Zijadova odluka), pa je uključivanje CodeQL-a izdvojeno u P3.SEC.22.
- [x] **P1.ENV.12** Dependabot ili Renovate (sedmično, grupisano, bez auto-mergea majora) · Ko: A · Gotovo kad: konfiguracija je u repou. · **Bilješka (2026-11-26):** Dependabot (`.github/dependabot.yml`), npm (pnpm) + github-actions, sedmično ponedjeljkom; minor i patch grupisani, svaki major u svom PR-u; cooldown 3–14 dana; nema auto-mergea.
- [x] **P1.ENV.13** Cloudflare Worker (static assets) projekat + `wrangler.jsonc` + adapter `@astrojs/cloudflare` · Ko: A+Z · Zavisi: P0.ACC.02 · Gotovo kad: `wrangler deploy --dry-run` prolazi. · **Bilješka (2026-11-26):** `@astrojs/cloudflare` 14.4.9 + `wrangler` 4.168.0; dry-run prolazi (Worker ~190 KiB, bindingi `ASSETS` + 2 vars). Dodan je `GET /api/health` (tech.md §9.6), jer wrangler odbija `run_worker_first` bez Worker skripte. Pravi deploy, login i `account_id` nisu dirani; to ide u P1.ENV.14 (Z daje API token).
- [x] **P1.ENV.14** Deploy workflow: preview za svaki PR (`*.workers.dev` + `X-Robots-Tag: noindex`), produkcija na `main` (API token sa minimalnim pravima, kao GitHub secret) · Ko: A+Z · Gotovo kad: PR dobija komentar s preview URL-om. · **Bilješka (2026-11-26):** `.github/workflows/deploy.yml` s Workers Previews (`wrangler preview`, ADR-016); PR #38 je dobio komentar `https://pr-38-lejliczijad.lejliczijad-79f.workers.dev` (`X-Robots-Tag: noindex`, `/api/health` ok). Token: Workers Scripts Edit + Account Settings Read, samo jedan nalog. Preview URL-ovi rade tek nakon prvog `wrangler deploy`, pa je Zijad jednom lokalno deployao noindex build (`PUBLIC_DEPLOY_ENV=preview`) na `lejliczijad.lejliczijad-79f.workers.dev`. Produkcijski job na `main` pada dok postoji `TODO(content)` (Zijadova odluka). Subdomena ostaje `lejliczijad-79f`.
- [x] **P1.ENV.15** Branch protection na `main` (obavezan PR, CI zelen, bez force pusha) · Ko: Z (A daje upute) · Zavisi: P1.ENV.20 · Gotovo kad: direktan push na `main` je odbijen. · **Bilješka (2026-11-26):** blokada (GitHub ne dozvoljava rulesets na privatnom repou besplatnog ličnog naloga) je riješena novim javnim repoom (P1.ENV.20). Ruleset "Protect main" (id 28164632, zapis u `.github/rulesets/main.json`) je aktivan, bez bypassa: zabranjeni force push i brisanje, obavezan PR (0 odobrenja, riješeni komentari, squash ili merge), obavezne provjere `Lint, typecheck, unit, build`, `E2E (Playwright)`, `Secret scan (gitleaks)` i `Dependency audit (pnpm)`, grana mora biti ažurna s `main`. Direktan push je testiran i odbijen (GH013).
- [x] **P1.ENV.16** PR šablon + issue šabloni (bug, task) + `CODEOWNERS` · Ko: A · Gotovo kad: novi PR automatski dobija šablon. · **Bilješka (2026-11-26):** `.github/PULL_REQUEST_TEMPLATE.md` (prati AGENTS.md §5.3 + DoD), issue forme `bug.yml` i `task.yml` (prazni issuei isključeni), `CODEOWNERS` (`@ZijadLejlic` za sve). GitHub čita šablone sa `main`, pa se "novi PR dobija šablon" provjerava na prvom PR-u nakon mergea.
- [x] **P1.ENV.17** `README.md` (pokretanje, komande, deploy, linkovi na prd, tech i AGENTS) · Ko: A · Gotovo kad: novi developer pokreće projekat u ≤ 5 min. · **Bilješka (2026-11-26):** svjež clone → `pnpm dev` (HTTP 200) za ~6 s s toplim pnpm cacheom; deploy sekcija opisuje ciljno stanje dok P1.ENV.13–14 nisu gotovi.
- [x] **P1.ENV.18** Content guard: build u produkciji pada ako u sadržaju postoji `TODO(content)`, `lorem` ili `PLACEHOLDER` · Ko: A · Gotovo kad: test s placeholderom ruši `build:prod`. · **Bilješka (2026-11-26):** `scripts/checks/content-guard.ts` skenira `src/` i `public/`; `pnpm build:prod` = guard → `astro build`. Na današnjem `main` `build:prod` namjerno pada na `src/pages/index.astro` (`TODO(content)` za hero copy, P1.HOME.01). Deploy workflow (P1.ENV.14) mora koristiti `build:prod`.
- [x] **P1.ENV.19** ITF fontovi (Clash Display, Satoshi) van repoa: skripta ih pri `pnpm install` preuzima iz zvaničnih Fontshare ZIP-ova i provjerava SHA-256; fajlovi su u `.gitignore` · Ko: A · Gotovo kad: svjež clone bez font fajlova → `pnpm install` → `pnpm build` radi lokalno i u CI-u; pogrešan hash ruši install s jasnom porukom. · **Bilješka (2026-11-26):** `scripts/fonts/fetch.ts` kao `postinstall` (ADR-017); svjež clone → install → build radi lokalno i u CI-u ([archive PR 39](https://github.com/ZijadLejlic/lejliczijad-portfolio-archive/pull/39)). Stara historija i dalje sadrži fajlove (P1.ENV.20).
- [x] **P1.ENV.21** Interni podaci van javnog repoa: `content/intake/**` i podaci kalkulatora (satnica, tabela sati, dodaci, množioci, pragovi) prelaze u privatni repo `lejliczijad-private`, kloniran lokalno u `content/intake/` (u `.gitignore`); tech.md §11 ostaje bez brojki; prepis iz P1.ENV.20 uklanja ih i iz historije · Ko: A+Z · Gotovo kad: stablo `main` nema satnicu, tabelu sati ni `content/intake/`; privatni repo postoji i sadrži ih; probni prepis ne nalazi ih ni u jednom commitu. · **Bilješka (2026-11-26):** privatni repo `ZijadLejlic/lejliczijad-private` je pushan (6 fajlova, uključujući `pricing.md`; `_raw/` i `scan/*` su ignorisani). Probni prepis ne nalazi `content/intake/`, cijene ni ITF fontove ni u jednom commitu (kontrola na staroj historiji: 131 blob s cijenama, 4 fonta). Pravi prepis u P1.ENV.20 (2026-11-26) daje isti rezultat u novom javnom repou.
- [x] **P1.ENV.20** Novi javni repo s prepisanom historijom: `git filter-repo` uklanja ITF font fajlove iz svih commitova, autor email ide na GitHub noreply, gitleaks cijele nove historije, push u novi repo; secreti, varijable i Actions se ponovo podešavaju; stari repo ostaje privatan (arhiva) · Ko: Z (A vodi) · Zavisi: P1.ENV.19, P1.ENV.21 · Gotovo kad: novi repo je javan, CI i deploy zeleni, nijedan commit ne sadrži ITF font fajl. · **Bilješka (2026-11-26):** stari repo je preimenovan u `ZijadLejlic/lejliczijad-portfolio-archive` (privatan, arhiviran, bez secreta, čuva PR-ove 1–40). Novi javni `ZijadLejlic/lejliczijad-portfolio` ima historiju prepisanu `git filter-repo`-om (66 commitova): 0 ITF fontova, 0 `content/intake/`, 0 blobova s cijenama, autor na GitHub noreply, gitleaks čist, stablo identično starom `main`. `(#N)` u porukama commitova je postalo `(archive PR N)`, a linkovi na stare PR-ove u dokumentaciji vode na arhivu (vidljivu samo Zijadu). Secreti, `CODEQL_ENABLED`, environment `production`, secret scanning s push protectionom, vulnerability alerts i private vulnerability reporting su podešeni. CI i Security su zeleni na `main`; Preview deploy (prvi pravi test novog Cloudflare tokena) prolazi na prvom PR-u u novom repou. Produkcijski deploy i dalje namjerno pada na content guardu (`TODO(content)`, P1.HOME.01, odluka uz P1.ENV.14).

#### P1.DS: Dizajn sistem
- [x] **P1.DS.01** Tri vizuelna mockupa hero sekcije (crna + električno plava #4D7CFF, Clash Display + Satoshi + JetBrains Mono) kao HTML preview; Zijad bira smjer · Ko: A+Z · Gotovo kad: Zijad je odobrio jedan smjer. · **Izabrano: C · Off-axis** (2026-11-25), mockupi u `docs/design/p1-ds-01/`.
- [x] **P1.DS.02** Color tokeni (`--color-*`) prema [tech.md §6](tech.md#6-dizajn-tokeni) + dokumentovan kontrast svakog para · Ko: A · Zavisi: P1.DS.01 · Gotovo kad: svi tekstualni parovi ≥ 4,5:1 (veliki tekst ≥ 3:1). · **Bilješka (2026-11-26):** `--color-accent-pressed` je `#4570F5` (Zijadova odluka; `#3A66E6` je imao 4,10:1); parovi u `docs/design/contrast.md`, provjera u `tests/unit/styles/tokens-contrast.test.ts`.
- [x] **P1.DS.03** Self-host fontova (WOFF2; Clash Display i Satoshi originalni, bez subsettinga prema ADR-013; JetBrains Mono subset latin + latin-ext; provjeriti č/ć/š/ž/đ), `font-display: swap`, preload 2 fonta, fallback metrike (`size-adjust`) protiv CLS-a · Ko: A · Gotovo kad: CLS od fontova = 0; licence su dokumentovane u `docs/licenses.md`. · **Bilješka (2026-11-26):** self-hostovani su fajlovi iz zvaničnih Fontshare ZIP-ova (nisu isti kao API fajlovi); preload je Clash 600 + Satoshi 400 (ADR-015, zamijenio ADR-014); CLS 0 u Chromiumu; detalji u `docs/licenses.md`.
- [x] **P1.DS.04** Fluidna tipografska skala (clamp) + tokeni za line-height i letter-spacing · Ko: A · Gotovo kad: naslovi skaliraju 320–2560 px bez prelamanja riječi. · **Bilješka (2026-11-26):** display min smanjen na 40 px (Zijadova odluka); provjera najduže riječi na 11 širina u `docs/design/typography.md`.
- [x] **P1.DS.05** Spacing, radius, border, shadow, z-index tokeni · Ko: A · Gotovo kad: tokeni postoje; z-index skala je dokumentovana.
- [x] **P1.DS.06** Motion tokeni (trajanja, easing krivulje) + globalni `prefers-reduced-motion` reset · Ko: A · Gotovo kad: uz reduced motion nema animacija dužih od 0,01 s osim opacity fade. · **Bilješka (2026-11-26):** reset je u `src/styles/motion.css`; opacity fade je opt-in preko `data-motion="fade"`; provjereno u Chromiumu primjenom pravila iz media bloka (emulacija reduced motion nije bila dostupna, E2E ide s Playwrightom u P1.QA.09).
- [x] **P1.DS.07** CSS reset, base stilovi, `::selection`, `:focus-visible` prsten (akcentni, 2 px + offset), stilovi scrollbara · Ko: A · Gotovo kad: fokus je vidljiv na svim interaktivnim elementima.
- [x] **P1.DS.08** Layout primitivi: `Container`, `Section`, `Grid`, `Stack`, `Cluster` · Ko: A · Gotovo kad: komponente su dokumentovane na `/_dev/ui`. · **Bilješka (2026-11-26):** komponente su u `src/components/ui/`, razmak je korak skale preko `data-layout-gap` (bez inline stila zbog CSP-a), Grid koristi nove tokene `--grid-min-sm|md|lg`. `/_dev/ui` postoji u devu i preview buildu, a produkcijski build ga nema (provjereno: 0 fajlova `_dev` u `dist/`). Ostatak P1.DS.26 (sve komponente na stranici, test u CI-u da `_dev` nije u produkcijskom `dist/`) ostaje uz taj task.
- [x] **P1.DS.09** `Heading`, `Eyebrow` (mono labela), `Text`, `Prose` (MDX stilovi) · Ko: A · Gotovo kad: prikazane na `/_dev/ui`. · **Bilješka (2026-11-26):** komponente su u `src/components/ui/`, stilovi proze u `src/styles/prose.css` (sve pod `.prose`). Naslovi u prozi su korak manji od naslova stranice (h2 → `--text-h3`, h3 → `--text-lead`); Zijad je to potvrdio 2026-11-26.
- [x] **P1.DS.10** `Button` (primary, secondary, ghost; veličine; s ikonom; kao link; disabled; loading) · Ko: A · Gotovo kad: sva stanja su prikazana i dostupna tastaturom. · **Bilješka (2026-11-26):** komponenta je u `src/components/ui/Button.astro`, stilovi u `src/styles/button.css` (globalni, da ih Svelte forme mogu dijeliti), novi tokeni `--control-height-sm|md|lg` i `--opacity-disabled`. Loading dugme ostaje fokusabilno (`aria-disabled`), a `button-guard.ts` blokira klik, Enter, Space i implicitni submit. Sva stanja su na `/_dev/ui#button`; E2E test (`tests/e2e/button.spec.ts`) prolazi u 5 Playwright projekata.
- [x] **P1.DS.11** `Link` (interni, spoljni s ikonom i `rel="noopener"`, animirana podvlaka) · Ko: A · Gotovo kad: spoljni linkovi se automatski prepoznaju. · **Bilješka (2026-11-26):** komponenta je u `src/components/ui/Link.astro`, stilovi u `src/styles/link.css`, logika u `link.ts`. Spoljni link se prepoznaje po hostu (drugi od `site.url`) i dobija ikonu, `rel="noopener noreferrer"`, `data-cursor="open"` i novi tab sa skrivenom najavom; `javascript:`/`data:` ruše build. Varijante `inline` (stalna podvlaka) i `quiet` (podvlaka na hover/fokus). Prikaz na `/_dev/ui#link`; unit i E2E testovi prolaze u 5 Playwright projekata.
- [x] **P1.DS.12** `Tag`/`Chip`, `Badge`, `AvailabilityBadge` · Ko: A · Gotovo kad: badge čita iz `site.ts`. · **Bilješka (2026-11-26):** komponente su u `src/components/ui/` (`Tag`, `Badge`, `AvailabilityBadge`, `badge.ts`). `AvailabilityBadge` bez propsa čita `site.availability` i `availabilityLabel()` (unit test). Zaseban `Chip` ne postoji, jer su filteri na Work dugmad s `aria-pressed` (P1.WORK.02). Puls tačke je novi token `--dur-pulse` (2 s) i staje uz reduced motion (E2E u 5 Playwright projekata). Primjeri su na `/_dev/ui#tag`, `#badge` i `#availability-badge`.
- [x] **P1.DS.13** `Icon` sistem (SVG sprite ili inline, lucide set, `aria-hidden` po defaultu) · Ko: A · Gotovo kad: ikonica nema mrežnih zahtjeva. · **Bilješka (2026-11-28):** `src/components/ui/Icon.astro` + `icons.ts`, inline SVG (bez spritea). 15 Lucide ikona je kopirano kao podaci, bez npm paketa (Zijadova odluka, opcija A; licenca u `docs/licenses.md`). `name` je tipiziran, `size` dolazi iz novih tokena `--icon-size-sm|md|lg`, `aria-hidden` je default, a `label` daje `role="img"`. `Link` i Button primjeri na `/_dev/ui` koriste `Icon`. E2E (5 Playwright projekata) potvrđuje 0 zahtjeva za ikone na `/_dev/ui#icon`.
- [x] **P1.DS.14** `ProjectCard` (veliki i mali, hover video ili slika, data za kursor) · Ko: A · Gotovo kad: radi s tastaturom i bez hovera na touch uređajima. · **Bilješka (2026-11-29):** `src/components/ui/ProjectCard.astro` (tech.md §6.3). Jedan link po kartici (naslov rastegnut preko kartice), kursor `view`, a poster video projekta `play`. Hover preview video nema `src` dok miš ili tastaturni fokus ne stigne, i to samo uz `(hover: hover)` bez reduced motiona, pa touch uređaji ne skidaju video. Unit i E2E (chromium, firefox, webkit; mobilni projekti potvrđuju klik i da nema preview-a) prolaze. Vizuelno provjereno na 375, 768, 1280 i 1920 px (0 horizontalnog skrola, konzola čista). Asset hover videa i njegovo snimanje ostaju u P1.WORK.24; VoiceOver nije testiran (P1.QA.05).
- [x] **P1.DS.15** `TestimonialCard` + `TestimonialSlider` (dostupan: dugmad, swipe, bez auto-playa ili s pauzom) · Ko: A · Gotovo kad: prolazi axe i tastaturu. · **Bilješka (2026-12-08):** `TestimonialCard.astro`, `TestimonialSlider.astro`, `testimonial.ts` i `testimonial-slider-controller.ts` u `src/components/ui/` (tech.md §6.3). Red je nativni scroll sa snapom (swipe, trackpad i strelice rade i bez JS-a; red je fokusabilan), a JS dodaje dugmad Previous/Next i tekst pozicije samo kad se kartice ne vide sve. Bez auto-playa, pa nije potrebna pauza. Dugme na kraju je `aria-disabled` (fokus se ne gubi). Kartica prima `position` umjesto `role` (lint čita `role=` kao ARIA); citat je doslovan, duži od 400 znakova ruši build. Unit (24 nova) i E2E (4 Playwright projekta, 49 prolaza × 3 ponavljanja bez flakea, protiv `astro dev`) prolaze; jednokratni axe (axe-core iz `.pnpm`, jer `@axe-core/playwright` još nije zavisnost, P1.QA.03) daje 0 prekršaja na 375, 768, 1280 i 1920 px, konzola čista, 0 horizontalnog skrola na 320 i 375 px. **Nije provjereno:** VoiceOver (P1.QA.05), pravi iOS i Android swipe (P1.QA.08; emulacija dira samo skrol), kontrast pozicije i dugmadi iznad vortexa uz pravu sekciju (P1.HOME.08), mišem se red ne vuče (samo dugmad i trackpad). U WebKitu `project-card.spec.ts` ima dva ranije otvorena problema (fokus prsten i povremeni pad klika, pada i bez ovih izmjena).
- [x] **P1.DS.16** `LogoMarquee` (CSS animacija, pauza na hover i fokus, statičan uz reduced motion, duplirani elementi `aria-hidden`) · Ko: A · Gotovo kad: nema skoka na kraju petlje. · **Bilješka (2026-12-07):** `src/components/ui/LogoMarquee.astro` (tech.md §6.3), čist CSS. Petlja nema skoka jer su dvije identične grupe širine ≥ strip-a i animacija ide za tačno -50%; E2E provjerava da kopija počinje tačno jednu širinu grupe poslije originala. Kopija je `aria-hidden`, `inert` i bez linkova; pauza na hover (samo uz pravi hover) i fokus; uz reduced motion i u printu statičan red bez kopije. Novi token `--dur-marquee` (40 s). Unit i E2E (4 Playwright projekta, protiv dev servera) prolaze; 0 horizontalnog skrola na 320, 375 i 1920 px, konzola čista. **Nije urađeno:** pravi logotipi klijenata (P0.CNT.13, P1.HOME.04; demo logotipi su generički), kontrast logotipa iznad vortexa, VoiceOver (P1.QA.05). Brzina zavisi od broja logotipa jer inline `style` blokira CSP.
- [x] **P1.DS.17** `StatCounter` (broji kad uđe u viewport, `aria-label` s konačnom vrijednošću) · Ko: A · Gotovo kad: screen reader čita konačnu brojku. · **Bilješka (2026-12-08):** `src/components/ui/StatCounter.astro` + `stat-counter.ts` + `stat-counter-controller.ts` (tech.md §6.3). Stranica nosi konačnu brojku (radi bez JS-a, uz reduced motion i u printu); brojanje kreće na 50 % vidljivosti, 1,4 s, bez pomjeranja layouta. Čitač dobija konačnu vrijednost kao vizuelno skriven tekst, a nacrtana brojka je `aria-hidden` (običan `aria-label` na `div` se ne čita pouzdano). `source` je obavezan kao kod `Metric`. `pnpm check`, `pnpm build` i `pnpm check:bundle` prolaze; unit (15 novih) i E2E (8 testova × chromium, webkit, Pixel 7 i iPhone 15) prolaze; 0 horizontalnog skrola na 320, 375, 768, 1280 i 1920 px, konzola čista. **Nije provjereno:** VoiceOver i NVDA (P1.QA.05; provjeren je samo sadržaj DOM-a), pravi iOS i Android uređaj (P1.QA.08), kontrast iznad vortexa (P1.FX.12 uz sekciju Stats, P1.HOME.07).
- [x] **P1.DS.18** `Accordion` (nativni `details`/`summary`, animirana visina) · Ko: A · Gotovo kad: radi bez JS-a. · **Bilješka (2026-12-07):** `Accordion` + `AccordionItem` u `src/components/ui/` (tech.md §6.3), bez ikakvog JS-a; `name` daje ekskluzivnu grupu. Visina se animira preko `::details-content` (Chromium; drugdje samo toggle), što je svjesno odstupanje od "samo transform i opacity" za ovaj panel. Nije urađeno: otvaranje stavke iz `#id` u URL-u (ide uz FAQ, P2.PAGES.02), VoiceOver (P1.QA.05). Provjereno: unit i E2E (5 projekata, 2 ponavljanja), 0 prelaska margine na 320 px, vizuelno na 375 i ~800 px; 1280 i 1920 px nisu gledani posebno. `/_dev/ui` i dalje ima horizontalni overflow na desktopu (`.props` tabele), što je ranije stanje (pada i `project-card.spec.ts`).
- [x] **P1.DS.19** `Modal`/`Dialog` (nativni `<dialog>`, fokus trap, `Esc`, vraćanje fokusa, zaključan skrol) · Ko: A · Gotovo kad: E2E test za tastaturu prolazi. · **Bilješka (2026-11-28):** `src/components/ui/Modal.astro` + `modal-controller.ts` (vanilla TS, `openModal()` za Svelte islands) + `src/styles/modal.css`, novi tokeni `--dialog-width-sm|md|lg`. Otvara ga dugme s `modalTriggerAttributes(id)` (delegirani listener, radi i nakon navigacije). Klik na backdrop zatvara modal po defaultu, a `closeOnBackdrop={false}` je za forme; `Esc` uvijek zatvara. Skrol je zaključan bez bočnog pomaka (`scrollbar-gutter` samo kad postoji scrollbar). Uz reduced motion ostaje samo fade. E2E (`tests/e2e/modal.spec.ts`: otvaranje tastaturom, Tab kruži unutra, `Esc`, vraćanje fokusa, zaključan skrol, backdrop) prolazi u 5 Playwright projekata, 5 ponavljanja bez flakea. VoiceOver nije testiran (P1.QA.05).
- [x] **P1.DS.20** `LiteYouTube` (youtube-nocookie, poster iz `i.ytimg.com` ili lokalni, iframe na klik, naslov za a11y) · Ko: A · Gotovo kad: 0 YouTube zahtjeva prije klika. · **Bilješka (2026-11-28):** `src/components/media/LiteYouTube.astro` (tech.md §6.3). Poster je samo lokalan (i `i.ytimg.com` slika prije klika bi bila zahtjev prema Googleu); `aspect: landscape | portrait` za reelove; video se zaustavlja kad se zatvori `Modal` u kojem je. E2E (5 Playwright projekata, YouTube host je stubovan) potvrđuje 0 zahtjeva prije klika. Prava reprodukcija s YouTubea i `Esc` iz fokusiranog iframea nisu provjereni. `VideoWalkthrough` još koristi običan link (zamjena LiteYouTube-om ide posebno).
- [x] **P1.DS.21** Form komponente: `Input`, `Textarea` (brojač znakova), `Select`, `RadioCard`, `Checkbox`, `FieldError`, `FormStatus` · Ko: A · Gotovo kad: labele, `aria-describedby` i `aria-invalid` su ispravni. · **Bilješka (2026-11-29):** komponente su u `src/components/forms/` (Astro, kao Button; `@astrojs/svelte` još nije podešen), stilovi u `src/styles/form.css`, pravila u `form.ts`. Uz zadanih 7 dodani su `FieldShell` (zajednički markup) i `FieldGroup` (fieldset + legend za radio kartice i grupe). `aria-invalid` stoji na kontroli, a za radio kartice na `role=radiogroup` fieldsetu, jer ga ARIA ne podržava na samom radiju. Brojač govori samo pri ulasku u zadnjih 10 % i na limitu, a nije u `aria-describedby`. Dodana je ikona `circle-alert` (greška nikad samo bojom). Unit (30) i E2E (`tests/e2e/form.spec.ts`, 5 Playwright projekata, protiv `astro dev`) prolaze; 0 horizontalnog skrola na 320, 375, 768, 1280 i 1920 px, konzola čista. Nije urađeno: fokus na prvo nevažeće polje (P1.CONT.03), VoiceOver (P1.QA.05), Svelte verzije polja.
- [x] **P1.DS.22** `Breadcrumbs` (+ JSON-LD BreadcrumbList) · Ko: A · Gotovo kad: validan u Rich Results Testu. · **Bilješka (2026-12-07):** `src/components/layout/Breadcrumbs.astro` + `breadcrumbs.ts` (tech.md §6.3). Vidljiva staza i JSON-LD se grade iz iste liste `items` (`breadcrumbList()` iz P1.SEO.05), pa se ne mogu razići; stranice zovu oba (prvu stranicu s breadcrumbsima rade P1.WORK.03 i ostali). Unit i E2E (4 Playwright projekta, protiv `astro dev`) prolaze; 0 horizontalnog skrola na 320, 375 i 768 px. **Nije provjereno:** Google Rich Results Test (traži javni URL; struktura je provjerena testom protiv pravila `BreadcrumbList`), VoiceOver (P1.QA.05).
- [x] **P1.DS.23** `Picture`/`Image` wrapper (Astro Image, AVIF + WebP, `sizes`, lazy, blur placeholder, obavezan `alt`) · Ko: A · Gotovo kad: build pada ako fali `alt` (prazan `alt` je dozvoljen samo eksplicitno, za dekoraciju). · **Bilješka (2026-11-29):** `src/components/media/Picture.astro` + `picture.ts`, detalji u tech.md §6.3. Build pada na prazan, lijen ("image of …", ime fajla) ili odsutan `alt` (prazan je dozvoljen samo uz `decorative`) i na fluidnu sliku bez `sizes`; `priority` daje eager + `fetchpriority="high"`. Placeholder je `surface-1` blok pravog omjera, a ne pravi blur (Zijadova odluka, opcija bez nove zavisnosti; blur-up traži `sharp` kao direktnu zavisnost). Svih 6 potrošača (Gallery, Feature, BeforeAfter, Quote, VideoWalkthrough, LiteYouTube) je prebačeno. E2E u 5 Playwright projekata prolazi protiv `astro dev` servera (statički `pnpm preview` nije korišten jer je port 4322 zauzela druga sesija); ručno pogledano na 375, 768 i 1280 px, 0 horizontalnog skrola i 0 grešaka u konzoli (1920 px nije gledan posebno).
- [x] **P1.DS.24** `BeforeAfter` slider (tastatura: strelice; `role="slider"` s vrijednostima) · Ko: A · Gotovo kad: radi mišem, prstom i tastaturom. · **Bilješka (2026-12-08):** `BeforeAfter.astro` + `before-after.ts` + `before-after-controller.ts` u `src/components/case-study/` (tech.md §5.4), MDX API je ostao isti. Bez JS-a i u printu ostaju dvije kolone; s JS-om slike stoje jedna preko druge s pregradom. Prevlačenje kreće bilo gdje na slici (miš, olovka, prst; vertikalni swipe i dalje skroluje), a ručka `role="slider"` (0–100, `aria-valuetext` "Before 60%, After 40%", opis je caption) radi strelicama (±1), Shift + strelicom i Page Up/Down (±10) i Home/End. Vlastiti slider umjesto `<input type="range">`, jer se nativni range na iOS Safariju pomjera samo kad se uhvati thumb. Unit i E2E (chromium, webkit, Pixel 7 s CDP touch prevlačenjem, iPhone 15 s tapom; 2 ponavljanja bez flakea) prolaze; 0 prelaska margine na 375, 768, 1280 i 1920 px; konzola bez novih grešaka. **Nije provjereno:** pravi iOS i Android uređaj (P1.QA.08), VoiceOver (P1.QA.05).
- [x] **P1.DS.25** `SkipLink` · Ko: A · Gotovo kad: prvi Tab ga prikaže i on vodi na `<main>`. · **Bilješka (2026-11-28):** `src/components/layout/SkipLink.astro` + `skip-link.ts`; parkiran iznad viewporta (`transform`, ne `display: none`), na fokus klizi unutra, akcentna pozadina s tamnim tekstom (5,47:1), cilj 48 px. `mainContentAttributes` (`id="main-content"`, `tabindex="-1"`) je ugovor za `<main>`; BaseLayout (P1.LAY.01) ga samo spreda i renderuje `SkipLink` prvi u `<body>`. Do tada ga koristi `/_dev/ui`. E2E prolazi u chromium, firefox i webkit (WebKit uz Option+Tab, kao Safari); mobilni projekti preskaču test tastature. VoiceOver nije testiran (P1.QA.05).
- [x] **P1.DS.26** Dev stranica `/_dev/ui` s prikazom svih komponenti (isključena iz produkcijskog builda i sitemapa) · Ko: A · Gotovo kad: ne postoji u `dist/` produkcije. · **Bilješka (2026-12-09):** galerija je dobila sekcije `CallTypeCard` i `Case study components` (svih 8 MDX komponenti iz demo fixturea). Novi `pnpm check:dev-pages` (`scripts/checks/dist-dev-pages.ts`) pada na `_dev` folder, fajl ili link `/_dev/` u buildu, a CI ga pokreće nad drugim buildom s `PUBLIC_DEPLOY_ENV=production`. Provjereno lokalno: produkcijski build je čist, preview build ima 12 `_dev` stavki i check pada. **Nije provjereno:** vizuelni pregled novih sekcija na 4 širine; `Header`, `Footer`, `MobileMenu`, `Hero` i `FxCanvas` nisu zasebne sekcije jer su na svakoj stranici galerije kroz `BaseLayout`.

#### P1.LAY: Layout, navigacija, prelazi
- [x] **P1.LAY.01** `BaseLayout.astro` (`<html lang="en">`, head slot, SEO komponenta, skip link, header, main, footer) · Ko: A · Zavisi: P1.DS.07 · Gotovo kad: sve stranice ga koriste. · **Bilješka (2026-11-28):** `src/layouts/BaseLayout.astro` (props `title`, `description?`, `noindex?`) drži `<html lang="en">`, redoslijed globalnih stilova, preload fontova, robots meta, `SkipLink` prvi u `<body>` i `<main>` s ugovorom iz P1.DS.25. Header, footer i SEO se ubacuju kroz slotove `header`, `footer` i `head` (P1.LAY.03, P1.LAY.06, P1.LAY.02), bez izmjena stranica. Home, `/_dev/ui` i `/_dev/fx` ga koriste; Buduće stranice (404, P1.LAY.11, i ostale) ga koriste od starta. Grana je složena na `feat/p1-ds-25-skip-link` (PR 28), pa se merge radi tek nakon P1.DS.25.
- [x] **P1.LAY.02** `SEO.astro` (title, description, canonical, OG/Twitter, robots, hreflang priprema, JSON-LD slot) · Ko: A · Gotovo kad: unit test provjerava izlaz za 3 tipa stranice. · **Bilješka (2026-11-29):** `src/components/layout/SEO.astro` + `src/lib/seo/meta.ts`; BaseLayout ga koristi i prosljeđuje `path`, `image`, `type`, `published`, `modified`, `tags`, `jsonLd`. 3 tipa stranice (website, article, noindex) su pokrivena unit testovima. Provjereno na pravom buildu: canonical Home stranice je `https://lejliczijad.com/`. Nijedna stranica još ne šalje OG sliku (P1.SEO.03). Detalji u tech.md §12.1.
- [x] **P1.LAY.03** Header za desktop (logo, linkovi, CTA, badge, `aria-current`) · Ko: A · Gotovo kad: prolazi a11y i ne prelazi marginu na 1024 px. · **Bilješka (2026-11-29):** `src/components/layout/Header.astro` + `header.ts` + `src/data/nav.ts` (tech.md §6.3); BaseLayout ga renderuje kao zadani sadržaj slota `header`. `aria-current="page"` na tačnom poklapanju, `true` za sekciju (Work na `/work/avicena`). Ispod 1024 px ostaju samo wordmark i CTA (lista linkova čeka mobilni meni, P1.LAY.05), badge je od 1280 px. Header nije fiksan i ne krije se pri skrolu (P1.LAY.04). Jednokratni axe: 0 violacija na 375, 1024, 1280 i 1920 px, ali `color-contrast` je "incomplete" iznad canvasa (mjeri P1.FX.12); suite uz `@axe-core/playwright` je P1.QA.03. Linkovi na `/services`, `/about`, `/process`, `/blog` vode na 404 dok ti taskovi ne postoje. VoiceOver nije testiran (P1.QA.05).
- [x] **P1.LAY.04** Header ponašanje (sakrij na skrol dole, pokaži gore, proziran na vrhu) · Ko: A · Gotovo kad: nema treperenja na iOS bounce skrolu. · **Bilješka (2026-12-06):** `header-scroll.ts` + čista pravila u `header.ts` (tech.md §6.3). Header je sticky sa stanjima `top | shown | hidden`; pozicija se steže na stvarni raspon skrola, pa bounce iznad vrha i ispod kraja ne može sakriti ni pokazati header (pokriveno unit testovima, jer pravi iOS uređaj nije dostupan). Fokus u skrivenom headeru ga vraća; bez JS-a header odskroluje s stranicom. Unit (14 novih) i E2E (6 novih, 5 Playwright projekata) prolaze; ručno pogledano na 375 i 1280 px (0 horizontalnog skrola, konzola čista). Nije provjereno: pravi iOS Safari bounce (P1.QA.08), VoiceOver (P1.QA.05), kontrast iznad vortexa (P1.FX.12).
- [x] **P1.LAY.05** Mobilni meni (dugme s `aria-expanded`, fullscreen overlay, fokus trap, `Esc`, animacija) · Ko: A · Gotovo kad: E2E test otvori, navigira i zatvori meni tastaturom i dodirom. **Bilješka (2026-11-29):** `MobileMenu.astro` + `mobile-menu-controller.ts` (tech.md §6.3). Overlay je nativni `<dialog>` preko postojećeg Modal kontrolera (fokus trap, `Esc`, povratak fokusa, zaključan skrol); meni se zatvara klikom na link, na X i kad prozor naraste na 1024 px. Ispod 23em (360 px) CTA je samo u meniju, da header ne pređe marginu na 320 px. Bez JS-a toggle je skriven, a linkovi se prikazuju ispod trake (`scripting: none`). E2E (`tests/e2e/mobile-menu.spec.ts`: dodir i tastatura, `Esc`, trap, povratak fokusa, bez JS-a, reduced motion) prolazi u 5 Playwright projekata, 2 ponavljanja bez flakea (protiv dev servera). Ručno pogledano na 375 i 768 px, konzola čista; 1280 i 1920 px pokriva header E2E (toggle skriven). VoiceOver nije testiran (P1.QA.05).
- [x] **P1.LAY.06** Footer (završni CTA, nav, social, lokalni sat CET/CEST, badge, pravni linkovi) · Ko: A · Gotovo kad: sat pokazuje tačno vrijeme za Europe/Sarajevo i sam prelazi na ljetno računanje. · **Bilješka (2026-11-29):** `Footer.astro` + `footer.ts` + `footer-clock.ts` (tech.md §6.3); BaseLayout ga renderuje u slotu `footer`. Sat radi preko `Intl` (`Europe/Sarajevo`), a CET/CEST se izvodi iz pomaka pa se ljetno računanje mijenja samo (unit testovi za oba prelaza u 2027; E2E sa zamrznutim satom). Sat je skriven bez JS-a, jer bi build-time vrijeme bilo pogrešno. Društveni linkovi prikazuju samo profile koji postoje u `site.ts` (zasad GitHub). Linkovi na Lab, Estimate, Resume, FAQ, Guide i pravne stranice vode na 404 dok ti taskovi ne postoje. Provjereno na 375, 768, 1280 i 1920 px (0 horizontalnog skrola, konzola čista); VoiceOver nije testiran (P1.QA.05).
- [x] **P1.LAY.07** Astro View Transitions (`ClientRouter`), `transition:persist` za FX canvas, prefetch na hover i viewport · Ko: A · Gotovo kad: canvas se ne re-inicijalizuje pri navigaciji (test brojačem init poziva). · **Bilješka (2026-11-29):** `<ClientRouter />` je u `BaseLayout`; ime za persist FX canvasa je `FX_CANVAS_PERSIST` (`src/lib/view-transitions.ts`), koje FxCanvas (P1.FX.02) preuzima. Dok FxCanvas ne postoji, dev stranica `/_dev/transitions/one|two` drži canvas s pravim rendererom: kroz 11 navigacija (i Nazad) renderer se napravi jednom, canvas je isti DOM čvor, a dokument se ne učitava ponovo (`tests/e2e/view-transitions.spec.ts`, 5 Playwright projekata). Prefetch: `prefetchAll` ostaje `false` (tech.md §4), a `Link` daje `data-astro-prefetch` internim linkovima (`hover` default, `viewport` po izboru). ClientRouter dodaje ~6 KB gzip početnog JS-a (router + prefetch). Animacija prelaza je zadani Astro fade dok je ne zamijene P1.FX.14 i P1.FX.15.
- [x] **P1.LAY.08** Lifecycle skripti (`astro:page-load` init, `astro:before-swap` cleanup) + util `onPage()` · Ko: A · Gotovo kad: 50 navigacija ne povećava broj listenera ni memoriju (test). · **Bilješka (2026-11-29):** `onPage()` je u `src/lib/lifecycle.ts` (tech.md §8). Dev stranica `/_dev/lifecycle/one|two` i `tests/e2e/lifecycle.spec.ts` (5 Playwright projekata) potvrđuju da su nakon 50 navigacija listeneri na `window` i `document`, intervali i observeri isti kao nakon prvog učitavanja; heap u Chromiumu nije porastao preko 3 MB. Postojeći skriptni moduli (kursor, modal, ProjectCard) već koriste idempotentne delegirane listenere i nisu prebačeni na `onPage()`; GSAP i Lenis (P1.HOME.11, P1.LAY.10) ga koriste od starta.
- [x] **P1.LAY.09** A11y za navigaciju: fokus na `<h1>` nakon swapa, `aria-live` najava naslova stranice · Ko: A · Gotovo kad: VoiceOver najavljuje novu stranicu. · **Bilješka (2026-12-06):** `RouteFocus.astro` + `route-focus.ts` (tech.md §6.3) u `BaseLayout`: nakon svakog swapa (ne i nakon prvog punog učitavanja) fokus ide na `<h1>` (zatim `<main>`) uz `preventScroll`; URL s hashom koji postoji na novoj stranici zadržava anchor. Najavu naslova već daje Astro-ov `aria-live="assertive"` region iz `ClientRouter` (tekst je `document.title`), pa drugi nije dodan da se stranica ne bi najavila dvaput. Unit i E2E (`tests/e2e/route-focus.spec.ts`: klik, tastatura, Back/Forward, bez skrola, hash) prolaze u 5 Playwright projekata. VoiceOver nije testiran (P1.QA.05); provjereno je šta čita (fokus i live region), ne sam izgovor. Na mobilnom meniju E2E potvrđuje samo da postojeći testovi i dalje prolaze.
- [x] **P1.LAY.10** Lenis smooth scroll (desktop, bez reduced motion; anchor linkovi i tastatura rade; reset na navigaciji) · Ko: A · Gotovo kad: `Space`, `PageDown`, `Home`/`End` i `#anchor` rade. · **Bilješka (2026-12-12):** `src/lib/smooth-scroll.ts` + `smooth-scroll-controller.ts` + `SmoothScroll.astro` u BaseLayoutu (tech.md §8); `lenis` 1.3.30 (MIT, iz stacka, ~6,2 KB gzip) je lijeni chunk koji se preuzima samo uz miš ili trackpad i bez reduced motion, pa početni JS raste za ~1 KB. Jedna instanca po posjeti: na početku navigacije klizanje staje, a poslije swapa se sinhronizuje s pozicijom koju je postavio router (vrh, ili restauracija na Back). Tastatura (Space, Page Up/Down, Home/End, strelice, Tab, Enter, Cmd/Ctrl+F), klik na `#anchor`, `pointerdown` i `popstate` prvo prekidaju klizanje, pa nativni skrol nikad ne bude vraćen; anchor linkovi skaču nativno, pa skip link i dalje pomjera fokus. Dok je otvoren modal ili mobilni meni (`data-scroll-lock`), Lenis stoji, a sadržaj dijaloga skroluje nativno. ScrollTrigger se ažurira u istom frameu (`onSmoothScroll()`). E2E (`tests/e2e/smooth-scroll.spec.ts`, dev stranica `/_dev/smooth-scroll/one|two`): klizanje točkićem, End/Home/PageDown/Space i `#anchor` usred klizanja, skip link, navigacija na vrh i Back na sačuvanu poziciju, kutija koja se sama skroluje, zaključan skrol uz modal, uključivanje reduced motiona usred posjete, bez Lenisa uz reduced motion i na touch uređajima; bez resetova tri testa padaju (provjereno). Prolazi s povezanim specovima (scroll-motion, header, modal, mobile-menu, route-focus, page-transition, skip-link, lifecycle, view-transitions, testimonial, before-after: 322 prolaza u chromium, webkit, Pixel 7, iPhone 15 nad buildom). Pogledano u browseru na 1280 px (Home, živi vortex, konzola čista) i 375 px (bez Lenisa, 0 horizontalnog skrola). **Nije provjereno:** Firefox, pravi Safari s trackpadom (inercija trackpada), Windows miš s koracima točkića, find in page usred klizanja (samo kroz taster), VoiceOver (P1.QA.05).
- [x] **P1.LAY.11** 404 stranica (statična verzija; particle "404" se dodaje u P1.FX.20) · Ko: A · Gotovo kad: Worker vraća status 404 i `noindex`. · **Bilješka (2026-12-06):** `src/pages/404.astro` (H1, tri linka: Home, Work, Book a call) u `BaseLayout` s `noindex`; status 404 daje `not_found_handling: "404-page"` iz `wrangler.jsonc`, bez izmjena konfiguracije. E2E (`tests/e2e/not-found.spec.ts`, 5 Playwright projekata) provjerava status 404, `noindex`, linkove i 0 horizontalnog skrola na 320–1920 px; ručno pogledano na 375 i 1280 px. Pretraga projekata iz prd.md §7.15 nije urađena (nema stranice `/work` ni indeksa, ide uz P1.WORK.01–02). `/work` na 404 stranici vodi na 404 dok ta stranica ne postoji. Konzola prijavljuje samo sam dokument kao 404, što je ponašanje browsera. Pregled na 1920 px samo kroz E2E overflow test.
- [x] **P1.LAY.12** Header bez duplikata dok je hero vidljiv: dok je hero na ekranu, header ne prikazuje "Book a call" ni badge dostupnosti; kad hero izađe, pojave se (fade); skriveni elementi nisu u tab redoslijedu · Ko: A · Zavisi: P1.LAY.04, P1.HOME.02 · Gotovo kad: na Home se u prvom ekranu svaki element vidi jednom, druge stranice se ne mijenjaju, tastatura i reduced motion rade i E2E prolazi. · **Bilješka (2026-12-12):** hero nosi `data-header-hero`, a `header-scroll.ts` ga posmatra (`IntersectionObserver`, gornja margina = visina headera) i postavlja `data-hero-passed` na header dok je hero van ekrana (tech.md §6.3). Badge i CTA u headeru su u omotačima koji su do tada `visibility: hidden` + `opacity: 0`: zadržavaju mjesto, nisu u tab redoslijedu, pojave se fadeom (`--dur-fast`, uz reduced motion trenutno), a fokusiran CTA ostaje vidljiv. Pravilo je u CSS-u (`html:has(...)`), pa nema treptaja i radi bez JS-a. Usput popravljen stari bug: ispod 360 px pravilo za CTA headera je sakrivalo i CTA u mobilnom meniju (novi test u `mobile-menu.spec.ts`). Dva testa iz drugih taskova (`page-transition.spec.ts`, `scroll-motion.spec.ts`) su kliktala prvi `header a[href="/contact"]` na Home, koji je sad skriven; sad klikću vidljivi link. Provjereno: `pnpm check`, `pnpm build`, unit (3 nova), E2E header, mobile-menu, hero, footer, page-transition, scroll-motion, route-focus, magnetic u chromium, webkit, Pixel 7 i iPhone 15 (header 2 ponavljanja), vizuelno 320, 375, 768, 1280 i 1920 px, konzola čista. **Nije provjereno:** E2E je rađen protiv `astro dev` (preview port 4322 je držao stari server druge sesije); cijeli suite na dev serveru ima padove koji postoje i bez ove izmjene (FX/GPU, trailing slash samo nad buildom, Astro upozorenje o reduced motionu, lifecycle, cursor drag, meet-me, view-transitions); pravi telefon (P1.QA.08), VoiceOver (P1.QA.05).

#### P1.FX: WebGL: vortex, prelazi, kursor
- [x] **P1.FX.01** Detekcija mogućnosti: WebGL2, float teksture, `detect-gpu` tier, `deviceMemory`, `hardwareConcurrency`, reduced motion, save-data → `quality: high | medium | low | static` · Ko: A · Gotovo kad: unit testovi pokrivaju matricu odluka. · **Bilješka (2026-11-26):** `src/fx/core/capabilities.ts` + `browser-env.ts`, 74 unit testa (matrica, `?fx=`, redoslijed sondi). Paket je preimenovan u `@pmndrs/detect-gpu` (6.0.32); benchmark tabele se bundluju (same-origin chunkovi), pa nema zahtjeva prema unpkg-u. Pragovi za jezgre i mobilni pad za jedan nivo su implementacijska odluka (tech.md §7.2). Ručno provjereno: M4 Chrome/Firefox/WebKit → `high`, headless Chromium (SwiftShader) → `static`, reduced motion → `static` bez WebGL konteksta.
- [x] **P1.FX.02** `FxCanvas.astro`: fixed canvas iza sadržaja, `aria-hidden`, `pointer-events: none`, persist kroz navigaciju · Ko: A · Zavisi: P1.LAY.07 · Gotovo kad: canvas je ispod sadržaja i ne hvata klikove. · **Bilješka (2026-11-29):** `src/components/layout/FxCanvas.astro` (`#fx`, `--z-fx`, visina `100lvh`, skriven u printu i forced colors) je u `BaseLayout` iza skip linka, pod imenom `FX_CANVAS_PERSIST`. `body` više nema vlastitu pozadinu (boju nosi `html`), jer je prekrivala canvas na −1 (nalaz iz P1.FX.05). `/_dev/fx` i `/_dev/transitions` sada koriste isti canvas. E2E (`tests/e2e/fx-canvas.spec.ts`, 5 Playwright projekata): klik prolazi do sadržaja, canvas nije u hit testu, vidi se kroz pozadinu, pokriva viewport na 4 širine bez horizontalnog skrola. Vortex iza teksta ručno provjeren u headed Chromiumu, Firefoxu i WebKitu na 375/768/1280/1920 px. Canvas sam ništa ne crta (poster P1.FX.03, lijeno pokretanje P1.FX.04). Grana je složena na `feat/p1-lay-07-view-transitions` (PR 35).
- [x] **P1.FX.03** Statični fallback: AVIF poster vortexa + CSS gradijent (za `static`, bez JS-a i dok se WebGL ne učita) · Ko: A · Gotovo kad: nema praznog ekrana ni CLS-a pri zamjeni postera canvasom. · **Bilješka (2026-11-29):** `FxPoster.astro` + `fx-poster.ts` (tech.md §7.1), poster je AVIF still stvarnog vortexa (landscape 39 KB, portrait 35 KB, snimljen `scripts/fx/capture-poster.ts`, koraci u `docs/design/p1-fx-03/`) preko CSS gradijenta, u istom okviru kao canvas (CLS 0, nije LCP kandidat). Spojen je u BaseLayout i `/_dev/fx`; `setFxPosterVisible()` za pravi `initFx` poziva P1.FX.04. Poster ima tamni izgled iz dev kamere (nagnut disk), pa se ponovo snima kad P1.FX.12 i P1.FACE.10 odrede stvarnu pozu vortexa.
- [x] **P1.FX.04** Lijeno učitavanje FX bundlea (dynamic import nakon `load` + `requestIdleCallback`) · Ko: A · Gotovo kad: three.js nije u početnom JS bundleu (provjera bundle analizom). · **Bilješka (2026-11-29):** `src/fx/boot.ts` (jedini FX kod u početnom bundleu) čeka `load` + `requestIdleCallback` (timeout 2 s) i tek onda importuje `src/fx/index.ts` (`initFx`, `fx.setState`, `fx.dispose`), koji na canvasu pravi vortex, sakriva poster nakon prvog nacrtanog framea i vraća ga na gubitak konteksta, pad na `static` i grešku. `?fx=off`, reduced motion i save-data ne preuzimaju FX chunk uopšte. `pnpm check:bundle` (u CI-u nakon builda) potvrđuje da three.js nije u početnom JS-u nijedne stranice (Home 11,1 KB gzip); E2E (`tests/e2e/fx-boot.spec.ts`, 5 Playwright projekata) potvrđuje import nakon `load`, nijedno preuzimanje three.js uz `?fx=off` i reduced motion, i isti canvas i jedan import kroz navigaciju. Ručno u panelu browsera (pravi GPU) na 375, 768, 1280 i 1920 px: `running`, poster sakriven, 0 horizontalnog skrola, konzola čista. Usput: sonda za mogućnosti ne gasi privremeni kontekst (Firefox je ispisivao upozorenje na svakoj stranici). Vortex sada živi iza teksta svih stranica bez zatamnjenja (kontrast mjeri P1.FX.12), u pozi iz `/_dev/fx`. FPS na slabijim uređajima nije mjeren (P3.PERF.02).
- [x] **P1.FX.05** `Renderer` singleton (three.js WebGLRenderer, DPR limit po tieru, resize observer, `webglcontextlost` i `restored` handleri) · Ko: A · Gotovo kad: simulirani gubitak konteksta se oporavi bez greške. · **Bilješka (2026-11-26):** `src/fx/core/renderer.ts` + 28 unit testova; dodan `three` 0.187.0 (iz stacka, MIT). Simulirani gubitak (`WEBGL_lose_context`) na `/_dev/fx` se oporavi i crta dalje bez GL greške u chromium, firefox, webkit, Pixel 7 i iPhone 15 (`tests/e2e/fx-renderer.spec.ts`); drugi gubitak namjerno daje `failed` (tech.md §7.6, "pokušaj obnove 1×"). Nalaz za P1.FX.02: `body` ima vlastitu pozadinu, pa je canvas na `--z-fx` (−1) nevidljiv.
- [x] **P1.FX.06** Render petlja (jedan rAF, delta time clamp, pauza na `visibilitychange`, pauza kad je canvas van ekrana) · Ko: A · Gotovo kad: 0 % GPU-a dok je tab skriven. · **Bilješka (2026-11-26):** `src/fx/core/loop.ts` + 28 unit testova; razlozi pauze `hidden`, `offscreen` i `context` (dev stranica pauzira petlju dok je kontekst izgubljen). Dok je petlja pauzirana, stranica ne traži nijedan rAF i ne šalje nijedan WebGL draw poziv (`tests/e2e/fx-loop.spec.ts`, chromium, firefox, webkit, Pixel 7, iPhone 15; skriven tab je simuliran, jer ga headless browseri ne prijavljuju). U pravom (headed) browseru je pravi `hidden` događaj dao 0 draw poziva i zamrznut brojač frameova; procenat GPU-a u Activity Monitoru nije mjeren.
- [x] **P1.FX.07** Adaptivni kvalitet: mjerenje FPS-a (prozor od 2 s); ispod praga se spušta tier, oporavak tek nakon 10 s stabilnosti · Ko: A · Gotovo kad: uz CPU throttle 6× kvalitet automatski padne. · **Bilješka (2026-11-28):** `src/fx/core/quality.ts` + 22 unit testa; FPS je prosjek iz `delta` petlje (prozor 2 s), pa pauze ne ulaze u mjerenje. Ispod praga tier pada za jedan nivo sve do `static` (poster, kako tabela §7.2 navodi nivoe); oporavak je jednom, nakon 10 s > 58 FPS, najviše do detektovanog tiera. Forsirani `?fx=high|medium|low` samo mjeri, ne mijenja tier. Uz CPU throttle 6× (CDP, Chromium) `/_dev/fx?work=4` pada high → medium → low → static, a bez throttlea drži 60 FPS i `high` (`tests/e2e/fx-quality.spec.ts`). Prazan trokut bez `work` ne pada ni uz throttle, jer skoro ne troši CPU. Na pravom vortexu provjera se ponavlja u P1.FX.08 i P3.PERF.02.
- [x] **P1.FX.08** GPGPU simulacija vortexa (FBO ping-pong pozicija i brzina, curl noise, broj čestica po tieru) · Ko: A · Gotovo kad: ≥ 55 FPS na high tieru; vizuelno odgovara Dust Vortex referenci. · **Bilješka (2026-11-28):** `src/fx/vortex/simulation.ts` (GPUComputationRenderer, ping-pong pozicija i drifta, curl noise, 131.072 / 65.536 / 16.384 čestica po tieru) + bazno crtanje u `particles.ts`. Na high tieru 60 FPS (headed Chromium, Apple M4, 1280×800 @2, minificiran build); slabiji uređaji nisu mjereni. Zijad je odobrio izgled 2026-11-28 (screenshotovi i GIF u `docs/design/p1-fx-08/`, [PR 21](https://github.com/ZijadLejlic/lejliczijad-portfolio/pull/21)); konačan izgled čestica dolazi u P1.FX.09.
- [x] **P1.FX.09** Shader za čestice (veličina po dubini, alpha, bijelo/sivo + ~3 % akcentnih plavih, mekane ivice, additive blending) · Ko: A · Gotovo kad: Zijad odobri izgled na screenshotu i videu.· **Bilješka (2026-11-28):** shaderi `vortex-points.vert|frag.glsl` + `PARTICLE_LOOK` u `src/fx/vortex/particles.ts`: veličina i alpha po dubini, bijelo/sivo iz tokena, ~3 % akcentnih (#4D7CFF), ~4 % većih "dust motes", Gaussove ivice, additive. 60 FPS na high tieru (headed Chromium, M4). Glow post efekt nije urađen (opcionalan). Zijad je odobrio izgled 2026-11-28 (screenshotovi i GIF u `docs/design/p1-fx-09/`).
- [x] **P1.FX.10** Interakcija s mišem (pozicija u svjetskim koordinatama, polje odbijanja, inercija) · Ko: A · Gotovo kad: efekat je primjetan, ali ne ometa čitanje. · **Bilješka (2026-11-28):** `src/fx/core/input.ts` (miš i olovka, touch ignorisan) + `src/fx/vortex/mouse.ts` (zraka kroz pokazivač → ravan diska u lokalnom prostoru čestica, inercija, jačina = prisustvo × pokret) + `uMouseAmount` u velocity passu. 60 FPS na high tieru dok se miš kreće (headed Chromium, M4). Prva verzija (`MOUSE_PUSH` 6) je kidala disk, pa je jačina prepolovljena. Zijad je odobrio jačinu efekta 2026-11-28 (snimci i GIF u `docs/design/p1-fx-10/`).
- [x] **P1.FX.11** Reakcija na skrol (brzina skrola → brzina i rotacija vrtloga, mapirano preko uniforma) · Ko: A · Gotovo kad: nema trzanja pri brzom skrolu. · **Bilješka (2026-11-28):** `src/fx/vortex/scroll.ts` + 17 unit testova; brzina skrola (visine viewporta/s, bez smjera) se zaglađuje, saturira (`tanh`) i ograničava po sekundi, a skokovi (anchor, Home/End, navigacija) se ignorišu. Na najjačem skrolu disk se okreće 3× brže. Na high tieru 59,5–59,9 FPS uz skrol, najveća promjena između dva framea 0,071 (headed Chromium, Apple M4); E2E (`tests/e2e/fx-scroll.spec.ts`) u 5 Playwright projekata. Zijad je odobrio jačinu 2026-11-28 (snimci u `docs/design/p1-fx-11/`).
- [x] **P1.FX.12** Čitljivost: sloj za "dimming" vortexa iza teksta i sekcija (uniform `uDim` po sekciji) · Ko: A · Gotovo kad: kontrast teksta ≥ 4,5:1 mjeren na najsvjetlijem dijelu vortexa. · **Bilješka (2026-12-03):** umjesto jednog `uDim` po sekciji, "štitovi" iza blokova teksta (`data-fx-shield`, `src/fx/vortex/shields.ts`): `MIN` blend drži svaki piksel iza teksta ispod plafona izvedenog iz boje teksta, s mekim rubom od 48 px, pa vortex ostaje svijetao između blokova. `uDim` ostaje zatamnjenje po sekciji (raspoloženje); spajanje stanja sa sekcijama ide s P1.FX.14 i P1.HOME.11. Štit pokriva sadržaj bloka (tekst), a ne kutiju elementa, da naslov pune širine ne presiječe vortex trakom. Komponente (`Heading`, `Text`, `Eyebrow`, `Prose`, `Link`, `Tag`, `Button`, polja forme, header, footer) stavljaju atribut same. Izmjereno na jezgru (`tests/e2e/fx-shield.spec.ts`, 5 Playwright projekata): tekst 4,92:1, muted 4,85:1, akcent 4,72:1, veliki tekst 3,31:1; bez štita jezgro je `rgb(255 255 255)`. Poster je originalni (nezatamnjen); dok se vidi, blokovi teksta iza sebe stavljaju meke ploče boje stranice, računate za čisto bijeli piksel (Zijadova odluka 2026-12-03, opcija B; na posteru akcent ≥ 4,77:1, veliki tekst ≥ 3,18:1), a footer `©` je prešao sa `subtle` na `muted` (pravilo 1 iz `contrast.md`). Tabela u `docs/design/p1-fx-12/`. Tablet i telefon nisu mjereni na pravom uređaju (P1.QA.08).
- [x] **P1.FX.13** Kontroler stanja FX-a (`idle`, `hero`, `transition-out`, `transition-in`, `section:<id>`) s tweenovanim uniformama · Ko: A · Gotovo kad: stanja su unit-testirana (bez WebGL-a). · **Bilješka (2026-11-26):** `src/fx/core/state.ts` + 55 unit testova (sva stanja, tweenovi, prekid usred tweena bez skoka, budžet prelaza ≤ 700 ms i out ≤ 350 ms, easing jednak tokenima). Kontroler još nije spojen ni na jednu stranicu: vrijednosti piše u uniforme kad postoji simulacija (P1.FX.08), a stanja na navigaciji postavlja P1.FX.14. Vrijednosti po stanju su početne i podešavaju se vizuelno kad vortex renderuje.
- [x] **P1.FX.14** Page transition: `transition-out` (ubrzanje + gutanje), `swap`, `transition-in`; ukupno ≤ 700 ms; navigacija ne čeka animaciju duže od 350 ms · Ko: A · Zavisi: P1.FX.13, P1.LAY.07 · Gotovo kad: Zijad odobri video prelaza. · **Bilješka (2026-12-09):** `src/fx/transitions/controller.ts` (tech.md §7.1). Klik: vortex ide u `transition-out` (300 ms), a `<main>` i footer se smanjuju prema centru i blijede; navigacija čeka out najviše 350 ms (izmjereno 315 ms, učitavanje teče paralelno). Nativni View Transition se preskače (zamrznuo bi canvas), pa `transition-in` (350 ms) i nova stranica izranja iz vortexa; zatim stanje stranice iz `data-fx-state` na `<main>` (default `idle`). Ukupno ~650 ms, isti canvas, fokus na H1 ostaje. Glava od tačaka se utapa zajedno sa sadržajem. Radi samo na `high` i `medium` tieru bez reduced motion; `low`, `static` i `?fx=off` zadržavaju Astroov prelaz (P1.FX.15). Unit (14) i E2E (`tests/e2e/fx-transition.spec.ts`, 375 i 1280 px, reduced motion, `?fx=off`) prolaze lokalno; GPU dio se u CI-u preskače. Video: `docs/design/p1-fx-14/`. Zijad je odobrio video 2026-12-09 (vrijednosti ostaju kao na snimku). **Nije provjereno:** Safari i Firefox (samo Chromium), pravi telefon, FPS na slabijim uređajima.
- [x] **P1.FX.15** Fallback prelaz (CSS View Transition cross-fade) za `low`/`static` + bez animacije uz reduced motion · Ko: A · Gotovo kad: sva tri moda su testirana. · **Bilješka (2026-12-09):** `src/styles/page-transition.css` (tech.md §7.1), samo CSS. Na `low` i `static` tieru (i uz `?fx=off`) stari i novi snimak stranice se istovremeno pretapaju za 200 ms (`--dur-fast`); header, vortex i poster ne trepnu, a živi `low` vortex se ne zamrzava. Browser bez View Transitions API-ja dobija isti fade na `<main>` i footeru kroz Astroov fallback. Uz reduced motion nema animacije. Testirana sva tri moda: čestični (`fx-transition.spec.ts`), cross-fade na `off` i `low` i reduced motion (`page-transition.spec.ts`, chromium, webkit, Pixel 7, iPhone 15 nad buildom). **Nije provjereno:** browser bez View Transitions API-ja (svi Playwright projekti ga imaju; fallback grana testa se tu ne izvršava), pravi telefon, izgled pretapanja okom (nije snimljen video).
- [x] **P1.FX.16** Custom kursor: krug + tačka, inercija, `mix-blend-mode`, skriven na touch, reduced motion i iznad inputa · Ko: A · Gotovo kad: nema laga (rAF, `transform` samo). · **Bilješka (2026-11-28):** `src/fx/cursor/cursor.ts` + `cursor-math.ts` + `src/styles/cursor.css`; samo `transform` u jednom rAF-u, ring s inercijom nezavisnom od frame rate-a, petlja staje kad se ring smiri; nema elemenata na touch uređajima i uz reduced motion (uživo prati oba media querya); blijedi preko polja za unos. Dev stranica `/_dev/cursor`. Još nije spojen na layout (BaseLayout dolazi u P1.LAY.01); stanja i labele su P1.FX.17. Vizuelno provjereno u Chromiumu na jednoj širini; 4 širine, Firefox i Safari kroz E2E, ne vizuelno.
- [x] **P1.FX.17** Stanja kursora preko `data-cursor="view|play|drag|open"` + labela · Ko: A · Gotovo kad: radi na karticama, videima, slideru i spoljnim linkovima. · **Bilješka (2026-11-28):** `cursor-math.ts` (`cursorStateFor`), `cursor.ts` (element `.cursor-label`, `data-cursor-state`), `cursor.css`, token `--cursor-ring-scale-active`. Najbliži `[data-cursor]` predak pobjeđuje, nepoznata vrijednost znači bez stanja, preko polja za unos stanja nema. Prsten raste preko `scale` na `::after`, labela prati prsten, dot blijedi. Pokazivač se skriva samo na `play` i `drag`, i samo dok radi custom kursor (`data-custom-cursor` na `<html>`). Ugovor je atribut: `Link` već daje `open`, a `ProjectCard`, `LiteYouTube` i `BeforeAfter` ga dobijaju u svojim taskovima; u E2E se provjerava na ciljevima u `/_dev/cursor`, ne na stvarnim komponentama. Grana je od `feat/p1-fx-16-custom-cursor` (PR #27 još nije u mainu). Vizuelno provjereno u Chromiumu na 375, 768, 1280 i 1920 px (0 horizontalnog skrola, 0 grešaka u konzoli); Firefox i WebKit kroz E2E, ne vizuelno.
- [x] **P1.FX.18** Magnetni efekat za `[data-magnetic]` elemente (dugmad, CTA) · Ko: A · Gotovo kad: element se vraća na mjesto; nema pomjeranja layouta. · **Bilješka (2026-11-28):** `src/fx/cursor/magnetic.ts` + `magnetic` prop na `Button` (demo na `/_dev/ui#button`). Opruga u vanilla TS umjesto GSAP-a (tech.md §7.5); radi i uz `?fx=off`. E2E (pravi miš) u chromium, firefox i webkit, a na Pixel 7 i iPhone 15 potvrđuje da nema efekta; 4 ponavljanja bez flakea. Kursor koji se povlači prema dugmetu ostaje u P1.FX.16/17. Ručni pregled na 375/768/1280/1920 px nije rađen: efekat je samo `transform` na unutrašnjem wrapperu.
- [x] **P1.FX.19** Debug panel (`?fx=debug`: FPS, tier, broj čestica, parametri; isključen u produkciji osim s parametrom) · Ko: A · Gotovo kad: panel nije u produkcijskom bundleu dok se ne zatraži. · **Bilješka (2026-11-29):** `src/fx/debug/mount.ts` + `panel.ts` + `src/styles/fx-debug.css`. Panel (FPS, tier, broj čestica, stanje renderera i petlje, vrijednosti FX uniforma, miš i skrol) je u zasebnom chunku koji se učitava dynamic importom samo uz `?fx=debug`; bez parametra browser ne traži chunk (E2E), a CSS nije ni u HTML-u stranice. 7 unit testova + E2E u 5 Playwright projekata. Spojen je samo na `/_dev/fx`; `initFx` (P1.FX.02/04) ga mora pozvati kad je `capabilities.debug` istinito. Ručno pogledano na 375 px i desktopu (u panelu browsera, gdje canvas nema veličinu pa vortex nije bio vidljiv na desktop širini); 768 i 1920 px nisu gledani posebno.
- [x] **P1.FX.20** Particle "404" (čestice vortexa formiraju 404) · Ko: A · Zavisi: P1.FX.08, P1.LAY.11 · Gotovo kad: radi na 404 stranici. · **Bilješka (2026-12-11):** `src/fx/glyphs/` (tech.md §7.4). Velike cifre "404" iznad naslova su sidro `data-fx-glyphs`: kad vortex radi, tekst se jednom nacrta u 2D canvas fontom H1 i uzorkuje u tačke (high 9000, medium 6000, low 3500, telefon najviše 4000), a tačke izlete iz diska vortexa i slože "404" s lijeva na desno za 2,2 s, pri svakoj posjeti 404 stranici. Bez JS-a, uz reduced motion, `?fx=off` i na `static` tieru iste cifre stoje kao prigušen tekst. Sidro je `aria-hidden`. Tokom prelaza stranica tačke blijede sa sadržajem. Unit (28) i E2E (`fx-glyphs.spec.ts` headed Chromium: forming → drawn ≤ 2,5 s, CLS 0, fallback sakriven, 375 i 1280 px, ponovni intro, odlazak na Home; `not-found.spec.ts`: fallback i `aria-hidden`) prolaze; `pnpm check`, `pnpm build`, `check:bundle` (404: 14,8 KB početnog JS-a, bez three.js) i `check:headings` prolaze. 60 FPS na high tieru (M4); pogledano na 375, 768, 1280 i 1920 px, 0 horizontalnog skrola, konzola bez novih grešaka. Snimke u `docs/design/p1-fx-20/`. **Nije urađeno ni provjereno:** raspršivanje mišem (kao P1.FACE.08), pravi telefon i FPS na slabijim uređajima (P1.QA.08, P3.PERF.02), Safari i Firefox (samo Chromium); E2E s GPU-om se u CI-u preskače.
- [x] **P1.FX.21** Test memorije: 50 navigacija + 10 min idle bez rasta GPU i JS memorije > 10 % · Ko: A · Gotovo kad: izvještaj je u PR-u. · **Bilješka (2026-12-12):** `tests/e2e/fx-memory.spec.ts` (tech.md §7.6): high tier, 10 navigacija zagrijavanja, pa 50 navigacija Home ↔ Contact i 10 min mirovanja na Home; GPU se mjeri omotanim WebGL2 pozivima (živi objekti i bajtovi), JS heap preko CDP-a nakon GC-a. Rezultat (headed Chromium, Apple M4, produkcijski build): GPU 15,34 MB i isti broj objekata u svakom uzorku (0 %); JS heap 6,65 → 7,25 MB poslije 50 navigacija (+9,0 %) i 7,12 MB poslije 10 min (+7,1 %), petlja je crtala cijelo vrijeme. Rast heapa postoji i uz `?fx=off` i usporava se (do 150 navigacija); snapshot ga pripisuje stylesheetovima koje drži DevTools mrežni agent (Playwright), a bez njega (goli CDP) rast od 10. do 60. navigacije je 5,5 %. Izvještaj je u PR-u. **Nije provjereno:** Safari, Firefox, telefon (heap brojke daje samo Chromium), stvarna GPU memorija drajvera (mjeri se procjena iz WebGL poziva); test se u CI-u preskače (nema hardverskog WebGL-a).

#### P1.FACE: Hero glava od tačaka
- [x] **P1.FACE.01** Pipeline skripta `scripts/face/prepare.py` (Blender headless: čišćenje, odsijecanje vrata, centriranje, normalizacija skale, decimacija, export GLB) · Ko: A · Zavisi: P0.SCAN.04 · Gotovo kad: `pnpm face:prepare` proizvodi `face.clean.glb`. · **Bilješka (2026-11-29):** `scripts/face/prepare.py` + `prepare.ts` (tech.md §7.4); Blender 5.3.0 je instaliran preko Homebrewa (Zijadova dozvola). Na skenu 2 `pnpm face:prepare` za ~4 s piše `content/intake/_raw/face.clean.glb` (11 MB, 58k trokuta, samo base color tekstura) i JSON izvještaj; izlaz van `content/intake/` unutar repoa se odbija. Rez je 0,35 visine glave ispod vrata, pa ostaju vrat i vrh ramena (Zijadova odluka 2026-11-29, između 0,15, 0,35 i 0,6). Lančić ostaje (u geometriji se jedva vidi) i provjerava se vizuelno uz oblak tačaka (P1.FACE.05). Rupa na tjemenu nije zatvorena (fill holes bi napravio lica bez ispravnog UV-a). Renderi lica nisu u PR-u (biometrija), nego lokalno u `content/intake/_raw/renders/`. Test s Blenderom radi lokalno; CI ga preskače.
- [x] **P1.FACE.02** Privremeni generički model glave (CC0 ili proceduralni) dok sken ne bude spreman · Ko: A · Gotovo kad: hero radi end-to-end s placeholderom (označeno u `site.ts`). · **Bilješka (2026-12-03):** proceduralna generička glava (`scripts/face/placeholder.ts`, `pnpm face:placeholder`) daje `src/assets/fx/face.bin` istog formata i tierova kao sken (35k/20k/10k, 245 KB, ~178 KB Brotli); `site.facePlaceholder` je `true`. Hero (P1.HOME.02) i shader tačaka (P1.FACE.05) još ne postoje, pa je "end-to-end" provjeren na `/_dev/face`: pravi loader (P1.FACE.04) → 2D projekcija, uz E2E u 5 Playwright projekata. Oblik je generički (nije ničiji lik). Sken ga mijenja u P1.FACE.11.
- [x] **P1.FACE.03** Skripta za sampling `scripts/face/sample.ts` (MeshSurfaceSampler, gustina po luminanci teksture i zakrivljenosti; više tačaka na očima, nosu i usnama) → `face.bin` (Int16 kvantizacija: x, y, z, luminanca) · Ko: A · Gotovo kad: desktop ≤ 35k tačaka, mobile ≤ 12k; fajl ≤ 300 KB prije Brotlija. · **Bilješka (2026-11-29):** `scripts/face/sample.ts` (`pnpm face:sample`) + format `src/fx/face/format.ts` (tech.md §7.4). Teksturu dekodira Blender (`texture.py`), bez nove npm zavisnosti. Na skenu 2: 35.000 tačaka (tierovi high 35k, medium 20k, low 10k su prefiksi istog fajla), 245.040 B sirovo i 192.656 B Brotli (budžeti 300 KB i 200 KB iz tech.md §14); potiljak koji kamera nikad ne vidi je izbačen (~18 % trokuta). Gušće su obrve, oči, nos i usta (provjereno lokalnim renderom, nije u PR-u jer je biometrija). Pravi `face.bin` nije commitovan (to je P1.FACE.11). Ograničenje "mobile ≤ 12k" provodi loader (P1.FACE.04): na mobilnom uzima najviše prvih 12.000 tačaka tiera (Zijadova odluka 2026-11-29), pa tier 3 telefon (`medium`, 20k) crta 12k.
- [x] **P1.FACE.04** Loader za `face.bin` (fetch nakon LCP-a, dekodiranje u Float32, cache headeri immutable) · Ko: A · Gotovo kad: učitavanje ne blokira main thread > 50 ms. · **Bilješka (2026-12-03):** `src/fx/face/loader.ts` (`loadFace()`, `faceBudget()`) + `readFaceBinHeader()` i `decodeFaceBinRange()` u `format.ts` (tech.md §7.4). Dekodira se samo prefiks koji tier treba (mobilni najviše 12.000), u komadima od 8192 tačke uz `MessageChannel` yield između; fetch ide s `priority: 'low'`, a fajl preko 512 KB se odbija. Loader ništa ne poziva dok ga `initFx` ne spoji (Hero, P1.HOME.02, i `face.bin` P1.FACE.11); URL mu daje pozivalac (`?url` import hashiranog asseta). Dodan je minimalan `public/_headers` samo s pravilom `/_astro/*` immutable; ostali headeri ostaju u P3.SEC.01. Testovi su unit s lažnim `fetch`-om; stvarno vrijeme dekodiranja na uređaju i `Cache-Control` na lokalnom Workeru nisu mjereni.
- [x] **P1.FACE.05** Shader tačaka lica (veličina po luminanci i dubini, mekani rub, blagi "shimmer" šum) · Ko: A · Gotovo kad: lice je prepoznatljivo; Zijad odobri. · **Bilješka (2026-12-03):** `src/fx/face/points.ts` + `face-points.vert|frag.glsl` (tech.md §7.4): veličina i svjetlina po luminanci (nivoi iz 5. i 95. percentila), manje i blijeđe tačke iza vrha nosa, meka tačka kao u vortexu, spori shimmer (0,21–0,49 Hz), veće tačke za tierove s manje tačaka (do ×1,6). Vidi se na `/_dev/fx?scene=face`, a u `initFx` ga spaja Hero (P1.HOME.02). Zijad je odobrio izgled 2026-12-03 na proceduralnoj glavi (screenshotovi u `docs/design/p1-face-05/`); da li se lice prepoznaje provjerava se na skenu u P1.FACE.11. 60 FPS na high tieru (headed Chromium, M4); slabiji uređaji nisu mjereni.
- [x] **P1.FACE.06** Intro formiranje (svaka tačka kreće iz nasumične pozicije u vortexu → cilj na licu, stagger po visini, ≤ 2,5 s, samo prva posjeta u sesiji) · Ko: A · Gotovo kad: animacija ne pomjera layout i ne kasni LCP. · **Bilješka (2026-12-09):** `src/fx/face/intro.ts` + `src/fx/shaders/face-intro.glsl` (dijele ga tačke i occluder) + blok u `face-points.vert.glsl` (tech.md §7.4). Prvi put kad je glava na ekranu, svaka tačka polijeće iz nasumičnog mjesta u disku vortexa (mala i blijeda kao zrno vortexa) i lukom sleti na lice; tjeme kreće prvo, vrat zadnji, cijeli intro traje 2,4 s. Kora occludera raste kako tačke slijeću. Jednom po sesiji (`sessionStorage`, upisuje se na startu); `?intro=on|off` za dev i testove. Sidro je `forming` tokom intra, a `drawn` tek kad je glava formirana, pa postojeći testovi čekaju kraj intra. Izmjereno lokalno (dev server, headed Chromium, M4): LCP je H1 (~0,3 s, prije starta intra), CLS 0, ~60 FPS na high tieru; ručno pogledano na ~740 px i 1280 px. Unit (novi `face-intro.test.ts` + dopune) i E2E (`tests/e2e/fx-face-intro.spec.ts`: forming → drawn za ≤ 2,5 s, CLS 0, LCP H1, jednom po sesiji, override) prolaze; `pnpm check`, `pnpm build` i `check:bundle` prolaze. **Nije provjereno:** pravi telefon i FPS na slabijim uređajima (P1.QA.08, P3.PERF.02), Safari (samo Chromium), izgled uz skrol morph (P1.FACE.09); E2E se u CI-u preskače (nema hardverskog WebGL-a). Lokalno na dev serveru i dalje padaju `fx-face.spec.ts` (Astro upozorenje o reduced motionu) i `face-bin.spec.ts` (404 za favicon, P1.SEO.04), kao i prije ove izmjene.
- [x] **P1.FACE.07** Praćenje miša (yaw ±25°, pitch ±12°, opruga s prigušenjem; na touch uređajima blago auto-kretanje) · Ko: A · Gotovo kad: kretanje je glatko i nema "skoka" pri ulasku miša. · **Bilješka (2026-12-09):** `src/fx/face/turn.ts` + spajanje u `hero.ts` (tech.md §7.4). Glava gleda prema kursoru (Zijadova odluka nakon pregleda): kursor na licu znači da gleda u gledaoca, na H1 se okreće prema H1, do ±25° yaw i ±12° pitch, mjereno od pogleda prema gledaocu, a glavu vuku dvije opruge (k = 120, c = 18) pa nema skoka pri ulasku ili izlasku miša. Bez miša (touch, miš van prozora) glava se sporo njiše (±8° / ±3°). Debug panel (`?fx=debug`) ima sekciju "Head". Nakon Zijadovog pregleda dodan je nevidljivi depth pre-pass (occluder), da se kroz okrenutu glavu više ne vide drugo uho i unutrašnjost vrata (tech.md §7.4). Unit (12 + 1) i E2E (`tests/e2e/fx-face-turn.spec.ts`: sway bez miša, okret prema mišu u granicama, touch ne okreće; headed Chromium, M4, 2 ponavljanja) prolaze; kontrast iz P1.FACE.10 i dalje prolazi na 4 širine. Ručno pogledano na 1280 i 375 px (0 horizontalnog skrola, konzola čista). **Nije provjereno:** pravi telefon i FPS na slabijim uređajima (P1.QA.08, P3.PERF.02); E2E se u CI-u preskače (nema hardverskog WebGL-a); nagib telefona (prd.md §6.2) nije urađen, jer task traži samo auto-kretanje.
- [x] **P1.FACE.08** Hover raspršivanje (screen-space radijus oko kursora, odbijanje u vertex shaderu, povratak oprugom) · Ko: A · Gotovo kad: radi pri 60 FPS na high tieru. · **Bilješka (2026-12-09):** `src/fx/face/scatter.ts` + blok u `face-points.vert.glsl` (tech.md §7.4). Shader nema stanje po tački, pa je opruga na polju: centar prati kursor krutom oprugom, a jačina je podprigušena opruga (0,3 dok miš miruje, do 1 dok se kreće, na 0 s blagim prebačajem kad miš ode). Tačke unutar radijusa (0,16 visine glave na ekranu) se guraju od kursora i malo prema kameri, rub rupe je "prašnjav" (±25 % po tački), a redoslijed tačaka se ne lomi. Touch ne raspršuje. 59,8–60 FPS na high tieru dok se miš kreće preko lica (Chromium u panelu, Apple M4, 1280 × 800 @2). Unit (15 novih) i E2E (`tests/e2e/fx-face-scatter.spec.ts`, headed Chromium, 2 ponavljanja) prolaze; `pnpm check`, `pnpm build` i `check:bundle` prolaze, konzola čista. **Nije provjereno:** FPS na slabijim uređajima (P3.PERF.02), Safari i Firefox (samo Chromium), izgled uz intro i skrol morph (P1.FACE.06, 09); E2E se u CI-u preskače (nema hardverskog WebGL-a). U istom lokalnom krugu `fx-face-turn.spec.ts` je jednom pao zbog fokusa headed prozora, a sam prolazi 9/9.
- [x] **P1.FACE.09** Skrol morph (napredak skrola hero sekcije 0→1 → tačke lica se pretapaju u vortex; obrnuto na skrol gore) · Ko: A · Gotovo kad: morph je reverzibilan i ne trza. · **Bilješka (2026-12-10):** `src/fx/face/dissolve.ts` + `dissolvePointForm()` u `face-intro.glsl` + blok u oba vertex shadera (tech.md §7.4). Napredak je dio hero sekcije koji je odskrolovao, podijeljen sa 0,6 njene visine, pa je glava potpuno u vortexu dok je još na ekranu; skrol gore je vraća (čista funkcija pozicije, dakle reverzibilno). Protiv trzanja `uDissolve` prati cilj eksponencijalno (10/s, nezavisno od frame ratea), umjesto da skače za korak točkića. Tačke idu putanjom intra unazad: s lica u disk vortexa, vrat prvi, tjeme zadnje, smanjuju se do zrna vortexa i nestaju na kraju leta; na skrol gore glava se formira od tjemena, kao u intru. Splat occludera nestaje čim tačka krene. Potpuno raspadnuta glava se ne crta. Unit (19 novih) i E2E (`tests/e2e/fx-face-dissolve.spec.ts`: cijela na vrhu, raspad i povratak, ≥ 55 FPS na high tieru, učitavanje ispod heroa) prolaze u headed Chromiumu; ostali FX specovi lica i prelaza (17) i dalje prolaze; `pnpm check` prolazi. 59,4 FPS na high tieru dok točkić vozi morph naprijed-nazad (M4, 1280 × 800); pogledano na ~370 px i 1280 px, konzola čista, 0 horizontalnog skrola. **Nije provjereno:** pravi telefon i touch skrol (P1.QA.08), FPS na slabijim uređajima (P3.PERF.02), Safari i Firefox (samo Chromium), integracija s Lenisom (P1.LAY.10); E2E se u CI-u preskače (nema hardverskog WebGL-a).
- [x] **P1.FACE.10** Pozicioniranje lica po breakpointu (desktop desno od teksta, tablet iza, mobilni iznad ili iza teksta sa zatamnjenjem) · Ko: A · Gotovo kad: tekst je čitljiv (AA) na svim breakpointima. · **Bilješka (2026-12-08):** CSS heroa po breakpointu daje kutiju sidra i dva custom propertyja, `--fx-face-dim` i `--fx-face-fade` (zatamnjenje i blijeđenje vrata odozdo), koje FX čita kad se kutija promijeni (tech.md §7.4). Mobilni: velika glava iza teksta, zatamnjena 55 % (Zijadov izbor, varijanta B od tri); tablet: iza desne polovine teksta, 45 %; desktop: desno od H1 u punoj jačini, vrat izblijedi iznad CTA reda. Kontrast izmjeren preko lica na 375, 768, 1280 i 1920 px (`tests/e2e/fx-face-placement.spec.ts`, headed Chromium, M4): H1 3,31:1 (prag 3), ostalo ≥ 4,85:1; 0 horizontalnog skrola i na 360 × 640. Snimke i varijante u `docs/design/p1-face-10/`. **Nije provjereno:** pravi telefon i tablet (P1.QA.08), izgled sa skenom (P1.FACE.11) i s animacijama P1.FACE.06–09; test kontrasta se u CI-u preskače (nema hardverskog WebGL-a).
- [x] **P1.FACE.11** Zamjena placeholdera pravim skenom + fino podešavanje gustine · Ko: A+Z · Zavisi: P1.FACE.03 · Gotovo kad: Zijad kaže da se prepoznaje. · **Bilješka (2026-12-09):** `src/assets/fx/face.bin` je pravi sken (sken 2, `pnpm face:prepare` → `pnpm face:sample`, seed 1; 35k tačaka, 245.040 B sirovo, 192.064 B Brotli), `site.facePlaceholder` je `false`. U repo ide samo kvantizovani oblak tačaka, bez teksture (`docs/face-scan-guide.md` §10); snimke lica nisu u PR-u. Gustina je podešena na skenu: Zijad je izabrao varijantu B (uzorkovanje više po zakrivljenosti nego po tamnoći), a nakon pregleda iz 7 uglova popravljena je brada na ±30° (okrenutost prema svim smjerovima kamere, tamne tačke skoro pune veličine; tech.md §7.4). Zijad je potvrdio da se prepoznaje 2026-12-09. Unit test sada provjerava da `face.bin` nije placeholder; E2E je `tests/e2e/face-bin.spec.ts`. **Nije provjereno:** pravi telefoni (P1.QA.08), izgled uz animacije lica (P1.FACE.06–09); u `fx-face.spec.ts` dva testa lokalno padaju na dev serveru zbog nefiltriranog Astro upozorenja o reduced motionu (nevezano za sken).
- [x] **P1.FACE.12** Vortex oko glave u heru (desktop i tablet): dok je hero na ekranu, centar vrtloga prelazi na glavu, pa čestice kruže oko nje; kako se glava skrolom raspada (P1.FACE.09), disk se glatko vraća u svoju pozu, a krak vortexa više ne ulazi u bradu i vrat · Ko: A+Z · Zavisi: P1.FACE.09, P1.FACE.10 · Gotovo kad: na 768, 1280 i 1920 px glava je u oku vrtloga, prelaz pri skrolu je reverzibilan i ne trza, high tier drži ≥ 55 FPS, kontrast teksta ostaje AA i Zijad je odobrio snimak. · **Bilješka (2026-12-11):** poza diska u `src/fx/vortex/view.ts`, glatki prelaz u `src/fx/face/hero.ts`, breakpoint preko `--fx-face-vortex` u CSS-u heroa (tech.md §7.4). Disk se centrira na glavu, raste (0,42 × visina glave) i otvara (nagib 0,7), oko ose je čisto oko, a dok je oko otvoreno čestice imaju depth test, pa okluder glave sakriva dio prstena iza nje. Prelaz je opruga (~1,4 s) kad se glava pojavi ili ode, a skrol raspad direktno, pa je reverzibilan. Telefon ostaje kao prije. E2E (`tests/e2e/fx-vortex-eye.spec.ts`, headed Chromium, M4): oko na 768, 1280 i 1920 px, povratak i ponovni ulazak na skrol, telefon bez promjene, ≥ 55 FPS; `fx-face-placement.spec.ts` (kontrast na 4 širine) prolazi. Snimci i video u `docs/design/p1-face-12/`. Zijad je odobrio snimak 2026-12-11. **Nije provjereno:** pravi tablet (P1.QA.08), Safari i Firefox (samo Chromium), FPS na slabijim uređajima (P3.PERF.02); E2E se u CI-u preskače (nema hardverskog WebGL-a). Povratak diska pri odlasku s Home provjeren samo vizuelno (debug panel ne preživljava navigaciju).
- [x] **P1.FACE.13** Mobilni hero, glava glavna (ispod 768 px): dok je hero na ekranu, vortex je utišan (~25 %), a glava je manja, stoji iznad teksta i nije zatamnjena; skrolom se raspada u vortex kao i sada, a vortex se vraća u punu jačinu · Ko: A+Z · Zavisi: P1.FACE.12 · Gotovo kad: na 360, 375 i 414 px lice se prepoznaje i ne preklapa H1, kontrast teksta je AA, Zijad je odobrio snimak; u dnevniku odluka je novi red (zamjenjuje varijantu B iz P1.FACE.10). · **Bilješka (2026-12-11):** Zijad je izabrao varijantu C od tri (`docs/design/p1-face-13/`): glava je u srednjem redu mreže heroa, između gornjih labela i H1 (`min-block-size: 30svh`), pa po konstrukciji ne preklapa H1; nije zatamnjena; stoji u oku vortexa kao na tabletu, a cijeli vortex je utišan na ~55 % (`--fx-face-vortex-quiet: 0.45`, uniform `uQuiet`, ista opruga i raspad kao oko iz P1.FACE.12), pa se vraća u punu jačinu dok se glava skrolom raspada. Nagib diska sada uzima u obzir ugao kamere, jer je prsten na telefonu prelazio preko usta (tech.md §7.4). Kontrast na buildu (headed Chromium, M4): H1 3,31:1, muted ≥ 4,85:1, tekst 18,54:1 na 360, 375 i 414 px; tablet i desktop nepromijenjeni. E2E: `hero.spec.ts` (raspored, radi i u CI-u), `fx-vortex-eye.spec.ts` i `fx-face-placement.spec.ts` na 6 širina (lokalno, GPU). **Nije provjereno:** pravi telefon (P1.QA.08), Safari i Firefox, FPS na slabijem telefonu (P3.PERF.02). Na 360 × 640 hero je viši od ekrana (CTA ispod prvog ekrana). Zijad je odobrio konačne snimke 2026-12-11.
- [x] **P1.FACE.14** Bočno svjetlo i rub siluete na licu: svaka tačka u `face.bin` dobija normalu (1 bajt, nova verzija formata); shader dodaje meko bočno svjetlo, tamniju drugu stranu i tanak svijetli rub; svjetlo je fiksno, pa se pri okretu glave osvjetljenje mijenja prirodno · Ko: A+Z · Zavisi: P1.FACE.11 · Gotovo kad: fajl ostaje ≤ 300 KB sirovo i ≤ 200 KB Brotli, oči, obrve i usne se jasnije čitaju na sva 4 tiera i Zijad je odobrio izgled. · **Bilješka (2026-12-11):** format `face.bin` v2 (tech.md §7.4): po tački jedan bajt normale, indeks u 256 pravaca sferne Fibonacci rešetke (greška ≤ ~10°); sampler normale izravna u 4 prolaza i interpolira ih na mjestu tačke, pa su tačke tamo gdje su bile od P1.FACE.11. Samo dodavanje bajta je pod Brotlijem davalo ~208 KB, pa enkoder pozicije zaokružuje na svaku 4. i16 vrijednost (~0,07 px): 280.040 B sirovo, 183.236 B Brotli. Shader: ključno svjetlo odozgo lijevo, fiksno u view spaceu, tamnija desna strana i tanak rub na desnoj strani siluete; tačke u letu (intro, raspad) nisu osvijetljene. Zijad je izabrao varijantu B · bočno od tri (`docs/design/p1-face-14/`). `pnpm check`, `pnpm build`, `check:bundle` i `check:headings` prolaze; FX E2E lica u headed Chromiumu (M4) 43/44, uključujući kontrast na 6 širina i ≥ 55 FPS; jedini pad je stari 404 za `favicon.ico` (P1.SEO.04). **Nije provjereno:** Safari, Firefox, pravi telefoni i FPS na slabijim uređajima (P1.QA.08, P3.PERF.02); E2E s GPU-om se u CI-u preskače. Oči i usne se i dalje čitaju uglavnom iz svjetline skena; svjetlo najviše pomaže nosu, čelu i obrazu. Na `static` tieru nema lica (poster).

#### P1.CNT: Content model (MDX)
- [x] **P1.CNT.01** Zod shema `projects` prema [tech.md §5](tech.md#5-content-model) · Ko: A · Gotovo kad: neispravan frontmatter ruši build s jasnom porukom. · **Bilješka (2026-11-26):** `src/content/schemas/projects.ts` + `src/content.config.ts` (glob `*/index.mdx`, dodan `@astrojs/mdx` iz stacka); build s privremenim projektom pada s porukama po polju (npr. `seo.description: seo.description must be 140–160 characters.`, nepoznato polje, slug ≠ folder). Dok nema projekata, build ispisuje upozorenje glob loadera da je kolekcija prazna (nestaje s P1.WORK.08).
- [x] **P1.CNT.02** Zod sheme `testimonials`, `clients`, `services`, `faq`, `posts`, `lab` · Ko: A · Gotovo kad: sve kolekcije su tipizirane. · **Bilješka (2026-11-26):** sheme su u `src/content/schemas/` (zajednički dijelovi u `shared.ts`), tipovi se generišu kroz `src/content.config.ts`. Build s privremenim unosom u svakoj kolekciji (s referencama i slikama u JSON-u) prolazi, a neispravan unos pada s porukom po polju (npr. `consent must be true…`, `relatedProjects needs 2–3 items.`). Lab ima i `coverAlt`. Referenca na nepostojeći unos Astro samo loguje, bez pada builda (tech.md §5.2).
- [x] **P1.CNT.03** `src/data/site.ts` (ime, URL, email, social, dostupnost, vremenska zona, Cal.com linkovi) · Ko: A · Gotovo kad: nijedan od tih podataka nije hardkodiran van ovog fajla. · **Bilješka (2026-11-26):** Cal.com linkovi su s naloga (`cal.com/lejliczijad/intro-15`, `consultation-45`); GitHub je `github.com/ZijadLejlic`. Dostupnost je "Available for new projects", bez mjeseca (Zijadova potvrda). Ostali profili čekaju P0.ACC.10–13 (`TODO(content)`). `wrangler.jsonc`, `.dev.vars.example` i `.env.example` ponavljaju vrijednosti, a `tests/unit/data/site.test.ts` čuva da se ne raziđu.
- [x] **P1.CNT.04** MDX komponente za case study (`Summary`, `Feature`, `ArchitectureDiagram`, `Gallery`, `Metric`, `Quote`, `BeforeAfter`, `VideoWalkthrough`) · Ko: A · Gotovo kad: primjer MDX-a koristi sve komponente. · **Bilješka (2026-11-26):** komponente su u `src/components/case-study/`, API je u tech.md §5.4. Primjer `tests/fixtures/case-study/example.mdx` (demo slike) koristi svih 8 i renderuje se u unit testu preko Astro Container API-ja. `BeforeAfter` (dvije kolone) i `VideoWalkthrough` (link na YouTube + lokalni poster) su bazne verzije bez JS-a; slider i lite embed dodaju P1.DS.24 i P1.DS.20 bez promjene MDX API-ja (Zijadova odluka). Slike idu kroz `astro:assets` `<Picture>` do P1.DS.23. Dev stranica `/_dev/case-study` dolazi nakon mergea P1.DS.08 (PR #6), koji uvodi `/_dev` rute.
- [x] **P1.CNT.05** Build pada kad sadržaj referencira nepostojeći unos (`reference()`: `projects.client.logo`, `projects.testimonial`, `testimonials.projectRef`, `services.relatedProjects`, `posts.relatedProjects`); Astro 7.4.13 to samo loguje i završava s exit 0 · Ko: A · Zavisi: P1.CNT.02 · Gotovo kad: privremeni unos s `relatedProjects: [ghost]` ruši `pnpm build` (i `build:prod`) s jasnom porukom; ispravne reference prolaze; postoji test; tech.md §5.2 je ažuriran. · **Bilješka (2026-11-26):** Astro nema opciju za to, pa integracija `contentReferences()` (`scripts/checks/content-references.ts`) hvata poruku `[content] Invalid content reference` tokom sinhronizacije i ruši build u `astro:build:start`. `astro dev` i `astro sync` samo loguju. Provjereno na pravom sajtu (post s `relatedProjects: [ghost]` → exit 1 s imenom unosa i polja; ispravna referenca → exit 0) i testom s pravim buildom fixturea.

#### P1.HOME: Home stranica
- [x] **P1.HOME.01** Copy za hero: 3 varijante H1 i podnaslova (EN), Zijad bira · Ko: A+Z · Gotovo kad: tekst je odobren. · **Bilješka (2026-12-07):** Zijad je izabrao varijantu B: H1 "One developer. The whole product.", podnaslov "Full-stack developer building web apps, websites and the videos that launch them. You work with me directly, from the first call through launch and support."; meta description i alternative su u `docs/design/p1-home-01/README.md`. Tvrdnja "support" se mora uskladiti s Process stranicom (P2.PAGES.01).
- [x] **P1.HOME.02** Hero sekcija (H1, podnaslov, CTA, Meet me, badge, mjesto za lice, statični fallback) · Ko: A · Zavisi: P1.HOME.01 · Gotovo kad: LCP < 2,0 s na mobilnom profilu. · **Bilješka (2026-12-07):** `src/components/sections/Hero.astro` (smjer C, copy B doslovno) + `src/fx/face/hero.ts`: `initFx` crta glavu od tačaka u kutiji sidra `[data-fx-face]` i učitava `face.bin` tek kad vortex radi (tech.md §6.3, §7.4). LCP je H1, ~0,85 s uz Lighthouse mobilni profil (Slow 4G, CPU 4×, Playwright Chromium, jer Lighthouse nije instaliran), na `static` i forsiranom `medium` tieru; CLS 0. Bez WebGL-a, JS-a i uz reduced motion ostaje poster. "Meet me" je prebačen u P1.HOME.03 (dugme i modal zajedno, iza `site.introVideoYoutubeId`). Sat iz footera je postao zajednički `local-clock.ts`. Unit i E2E (4 Playwright projekta) prolaze; ručno pogledano na 375, 768, 1024, 1280 i 1920 px, 0 horizontalnog skrola, konzola čista. **Nije urađeno ni provjereno:** glava se pojavljuje bez prelaza (intro P1.FACE.06), mjesto po breakpointu je prva verzija (P1.FACE.10), pravi telefon i FPS na slabim uređajima (P1.QA.08, P3.PERF.02), VoiceOver (P1.QA.05), pravi Lighthouse (P1.QA.06). `View work` vodi na 404 dok ne postoji P1.WORK.01.
- [x] **P1.HOME.03** "Meet me" modal s intro videom (do snimanja: dugme skriveno preko feature flaga) · Ko: A · Zavisi: P1.DS.19, P1.DS.20 · Gotovo kad: flag radi; modal je dostupan. · **Bilješka (2026-12-08):** `src/components/sections/MeetMe.astro` + `meet-me.ts` (tech.md §6.3), spojen u Hero pored CTA-ova. Flag je `site.introVideoYoutubeId`: bez važećeg ID-a komponenta ne renderuje ništa (živi Home nema dugme ni dialog). S ID-em: ghost dugme otvara `Modal` (naslov, opis, `LiteYouTube` bez postera, CTA Book a call u footeru). Unit testovi (flag, markup, bez iframea) prolaze; u browseru panela provjereno na dev galeriji (`/_dev/ui#hero-meet-me`, demo ID): otvaranje, fokus na X, klik na poster pravi nocookie iframe, zatvaranje ga uklanja i vraća fokus, 0 horizontalnog skrola na 375 px, konzola čista. E2E (`tests/e2e/meet-me.spec.ts`, chromium i webkit; mobilni preskaču tastaturu) prolazi: `Esc` zatvara dijalog dok je fokus u njemu, a kad video svira, fokus je u YouTube iframeu (poznato ograničenje LiteYouTube), pa ga zatvara X, koji uklanja iframe i vraća fokus. **Nije provjereno:** Hero s uključenim dugmetom na 4 širine (nema pravog ID-a); poster videa (nema asseta, P1.ABOUT.05); događaj `meet_me_open` (P1.ANL.03); VoiceOver (P1.QA.05). Za uključivanje: upisati ID u `site.ts` (P1.ABOUT.05).
- [ ] **P1.HOME.04** Sekcija Logo traka · Ko: A · Zavisi: P1.DS.16, P0.CNT.13 · Gotovo kad: svi logotipi su optimizovani (SVG ili AVIF) i imaju `alt`.
- [ ] **P1.HOME.05** Sekcija Selected work (5 projekata, scroll animacija) · Ko: A · Zavisi: P1.DS.14 · Gotovo kad: kartice vode na case studyje.
- [ ] **P1.HOME.06** Sekcija Services (6 usluga; u v1 linkuju na `/services#…`, a u v2 na podstranice) · Ko: A · Gotovo kad: nema mrtvih linkova.
- [ ] **P1.HOME.07** Sekcija Stats (samo brojke koje je Zijad potvrdio) · Ko: A+Z · Gotovo kad: svaka brojka ima izvor u `content/intake`.
- [ ] **P1.HOME.08** Sekcija Testimonials (+ linkovi na Clutch i Google) · Ko: A · Zavisi: P1.DS.15, P0.CNT.11 · Gotovo kad: prikazuje stvarne testimonijale.
- [ ] **P1.HOME.09** Sekcija Process teaser · Ko: A · Gotovo kad: link na `/process` (v2), a u v1 sekcija stoji samostalno.
- [ ] **P1.HOME.10** Završna CTA sekcija · Ko: A · Gotovo kad: CTA šalje analytics događaj.
- [x] **P1.HOME.11** Scroll animacije za sve sekcije (GSAP ScrollTrigger + SplitText, cleanup na navigaciji) · Ko: A · Zavisi: P1.LAY.08 · Gotovo kad: bez JS-a i uz reduced motion je sav sadržaj vidljiv. · **Bilješka (2026-12-09):** sistem preko atributa (`src/lib/motion.ts`: `data-reveal="fade|stagger|words"`, `data-scroll-out`), GSAP se učitava lijeno (`motion-gsap.ts`, 47,8 KB gzip) samo na stranicama s atributom i nikad uz reduced motion; GSAP licenca je izuzetak ([ADR-019](docs/adr/019-gsap-license.md), Zijadova odluka). Skriva se samo ono što je ispod prvog ekrana, svaki reveal traje ≤ 0,6 s i ne ostavlja inline stilove; cleanup kroz `onPage()` i `gsap.matchMedia()` (tech.md §8). Uključeno na onome što postoji: hero copy (parallax pri odlasku, samo transform), footer CTA i Contact; Home sekcije P1.HOME.04–10 još ne postoje i samo dodaju atribut (Zijadova odluka o obimu). Unit i E2E (`tests/e2e/scroll-motion.spec.ts`: reveal, navigacija, hero parallax, reduced motion bez GSAP-a, bez JS-a) prolaze u Chromiumu; povezani specovi (footer, contact, hero, header, route focus, page transition, magnetic) prolaze; 0 horizontalnog skrola na 320, 375 i 1280 px s uključenim pokretom, konzola čista. **Nije provjereno:** WebKit i mobilni projekti lokalno (CI), pravi telefon (P1.QA.08), VoiceOver za split naslov (P1.QA.05), integracija s Lenisom (P1.LAY.10).
- [x] **P1.HOME.12** JSON-LD za Home (`WebSite`, `Person`, `ProfessionalService` u jednom `@graph`) · Ko: A · Gotovo kad: validator nema grešaka. · **Bilješka (2026-12-08):** `src/lib/seo/home-graph.ts` (`homeGraph()`) gradi graph od `webSite`, `person` i `professionalService` preko `createGraph()` (ruši build na duplikat `@id` i nedefinisanu referencu), a `src/pages/index.astro` ga šalje kroz `jsonLd` prop. Opisi koriste odobren `HOME_META.description`, `knowsAbout` su 6 usluga iz §7.4, a `sameAs` samo profili koji postoje u `site.ts` (zasad GitHub). Nema `BreadcrumbList` (Home je bez breadcrumbsa) ni `image` na Person (nema fotografije, P0.CNT.15). Provjereno: `pnpm build` daje jedan `ld+json` blok s 3 čvora, a unit test i E2E (`tests/e2e/hero.spec.ts`) provjeravaju strukturu i reference. **Nije provjereno:** Google Rich Results Test i validator.schema.org (traže javni URL, ide uz P1.QA); E2E nije pokrenut lokalno jer Playwright browseri nisu instalirani na ovoj mašini.

#### P1.WORK: Work i case studyji
- [x] **P1.WORK.01** `/work` listing (mreža, sortiranje: istaknuti pa po godini) · Ko: A · Zavisi: P1.CNT.01 · Gotovo kad: svi projekti su prikazani i bez JS-a. · **Bilješka (2026-12-12):** `src/pages/work/index.astro` + `WorkIndexLayout.astro` + `work.ts` (tech.md §5.7). Jedna mreža `ProjectCard`a (sve `small`, pun case study istaknut oznakom "Full case study"), redoslijed: istaknuti, pa novija godina, pa `order` i naslov. Bez JS-a su sve kartice vidljive (E2E). Dok kolekcija nema projekata, stranica prikazuje prazno stanje s "Book a call". Demo harness `/_dev/work` (fixture u `tests/fixtures/work/`). Provjereno: `pnpm check`, `pnpm build`, `check:headings`, `check:bundle` (`/work` 16,3 KB gzip), E2E `work.spec.ts` (+ breadcrumbs, header) u chromium, webkit, Pixel 7 i iPhone 15 nad buildom; pogledano na 375 i 1280 px, konzola čista. **Nije urađeno ni provjereno:** filter (P1.WORK.02), kratki case study nema rutu do P1.WORK.04 (kartica kratkog projekta bi vodila na 404, a danas nema nijednog projekta), VoiceOver (P1.QA.05). Zijad je odobrio copy stranice 2026-12-12.
- [x] **P1.WORK.02** Filter tabovi (`?type=`), `aria-pressed`, animirano preraspoređivanje (FLIP), najava broja rezultata · Ko: A · Gotovo kad: link s filterom se može dijeliti; radi Nazad u browseru. · **Bilješka (2026-12-12):** `WorkFilter.astro` + `work-filter.ts` + kontroler + lijeni `work-filter-flip.ts` (tech.md §5.7). Tabovi (dugmad s `aria-pressed`) postoje samo za tipove koji imaju projekat; bez JS-a traka je skrivena, a sve kartice vidljive. `?type=app|website|video` u URL-u: dijeljeni link otvara stranicu s tim filterom. URL se mijenja s `replaceState`, ne `pushState` (Zijad je potvrdio 2026-12-12): Astro router bi Nazad između filtera iste stranice obradio kao novu stranicu (fetch, swap i čestični prelaz), a njegov popstate listener u Chromiumu uvijek ide prvi, pa se ne može presresti. Zato Nazad ne korača kroz filtere, nego Nazad s druge stranice (npr. case studyja) vraća `/work` s istim filterom. Najava kroz `role="status"` ("Showing 2 web apps."); GSAP Flip 0,45 s, samo bez reduced motion. Provjereno: `pnpm check`, `pnpm test:e2e:fast work.spec.ts` (13 testova u Chromiumu: klik, dijeljeni link, nepoznat tip, Nazad s druge stranice, tastatura, s animacijom, bez JS-a), pogledano na 375 i 1280 px (0 horizontalnog skrola, konzola čista). **Nije provjereno:** WebKit i mobilni projekti lokalno (CI), VoiceOver (P1.QA.05), pravi projekti (danas ih nema, pa produkcijska `/work` nema traku).
- [x] **P1.WORK.03** Šablon punog case studyja (`/work/[slug]`, svih 12 sekcija iz §7.3) · Ko: A · Zavisi: P1.CNT.04 · Gotovo kad: primjer projekta se renderuje bez grešaka. · **Bilješka (2026-12-09):** `src/pages/work/[slug].astro` + `CaseStudyLayout.astro` + `case-study.ts` (tech.md §5.5). Layout pravi hero, summary karticu, testimonijal i "Next project"; sekcije 3–10 su MDX tijelo s fiksnim `##` naslovima, a build pada ako fali obavezna sekcija ili je red pogrešan. Završni CTA je CTA footera (bio bi dupliran). Hero lead je `summary`, a `outcome` je rezultat u summary kartici. Demo projekat se renderuje na `/_dev/case-study` (fixture, samo dev i preview); unit i E2E (chromium, webkit, 0 horizontalnog skrola na 320–1920 px) prolaze, a pogledano je na 375 i 1280 px. **Nije urađeno ni provjereno:** pravi projekat (ruta trenutno ne pravi nijednu stranicu, P1.WORK.08), kratki case study (P1.WORK.04), kružni next project (P1.WORK.05), JSON-LD `CreativeWork` (P1.WORK.06), VoiceOver (P1.QA.05).
- [x] **P1.WORK.04** Šablon kratkog case studyja · Ko: A · Gotovo kad: primjer se renderuje. · **Bilješka (2026-12-12):** isti `CaseStudyLayout` i ruta `/work/[slug]` sada rade i za `format: short` (tech.md §5.5): hero, summary kartica s live linkom, slobodno MDX tijelo (1–2 pasusa + `Gallery`, build pada na `##` naslov) i "Next project". Za `type: video` hero je `LiteYouTube` s coverom kao posterom (0 zahtjeva prema YouTubeu prije klika). Demo na `/_dev/case-study-short/site|video`. Provjereno: `pnpm check`, `pnpm build`, E2E `case-study.spec.ts` i `work.spec.ts` nad buildom u chromium, webkit, Pixel 7 i iPhone 15 (0 horizontalnog skrola na 320, 375, 1280 i 1920 px); video hero pogledan na 375 px, konzola čista. **Nije provjereno:** pravi projekat (nijedan kratki projekat još ne postoji, P2.WORK.*), vertikalni reelovi (traže polje u shemi), prava reprodukcija s YouTubea, VoiceOver (P1.QA.05), `site` varijanta vizuelno na 1280 px (samo kroz E2E).
- [~] **P1.WORK.05** "Next project" navigacija (kružno) · Ko: A · Gotovo kad: zadnji projekat vodi na prvi. (agent: Claude, 2026-12-13)
- [x] **P1.WORK.06** JSON-LD za case study (`CreativeWork` ili `SoftwareApplication` + `VideoObject` + `BreadcrumbList`) · Ko: A · Gotovo kad: validator nema grešaka. · **Bilješka (2026-12-12):** `caseStudyGraph()` u `src/layouts/case-study.ts` (tech.md §5.5) daje jedan `@graph` za puni i kratki case study: `WebSite`, `Person`, `BreadcrumbList`, `WebPage`, projekat (`SoftwareApplication` za app, inače `CreativeWork`), `VideoObject` uz `youtubeId` i `Review` uz testimonijal; `createGraph` ruši build na duplikat `@id` ili nedefinisanu referencu. `duration` se izostavlja, a `uploadDate` videa je `publishedAt` case studyja (nema pravog datuma uploada u shemi). Unit testovi (6 novih) i `pnpm check` prolaze; build emituje ispravan graf za puni i oba kratka demo primjera. **Nije provjereno:** Google Rich Results Test i validator.schema.org (traže javni URL, P1.QA/P2.QA.02); novi E2E test u `case-study.spec.ts` prolazi, ali dva ranija testa kratkih stranica padaju samo na zastarjelom dev serveru (404 za `/_dev/case-study-short/*`), ne na izmjeni; pravi projekat još ne postoji (P1.WORK.08).
- [ ] **P1.WORK.07** Dijagrami arhitekture kao SVG (dostupni: `<title>` i `<desc>`, tamna paleta) · Ko: A · Gotovo kad: postoji šablon dijagrama.
- [ ] **P1.WORK.08** **Avicena**: nacrt case studyja iz upitnika (EN) · Ko: A · Zavisi: P0.CNT.03, P0.CNT.02 · Gotovo kad: MDX je u PR-u.
- [ ] **P1.WORK.09** **Avicena**: Zijad pregleda činjenice i odobri tekst · Ko: Z · Gotovo kad: PR je odobren.
- [ ] **P1.WORK.10** **Avicena**: slike (optimizacija, crop, mockupi uređaja), dijagram arhitekture · Ko: A · Gotovo kad: sve slike su AVIF + WebP, s `alt`.
- [ ] **P1.WORK.11** **Karamujić Petrol**: nacrt · Ko: A · Zavisi: P0.CNT.04
- [ ] **P1.WORK.12** **Karamujić Petrol**: pregled i odobrenje · Ko: Z
- [ ] **P1.WORK.13** **Karamujić Petrol**: slike i dijagram · Ko: A
- [ ] **P1.WORK.14** **Limont**: nacrt · Ko: A · Zavisi: P0.CNT.05
- [ ] **P1.WORK.15** **Limont**: pregled i odobrenje · Ko: Z
- [ ] **P1.WORK.16** **Limont**: slike i dijagram · Ko: A
- [ ] **P1.WORK.17** **KP Bau**: nacrt · Ko: A · Zavisi: P0.CNT.06
- [ ] **P1.WORK.18** **KP Bau**: pregled i odobrenje · Ko: Z
- [ ] **P1.WORK.19** **KP Bau**: slike i dijagram · Ko: A
- [ ] **P1.WORK.20** **Rezervacija**: nacrt · Ko: A · Zavisi: P0.CNT.07
- [ ] **P1.WORK.21** **Rezervacija**: pregled i odobrenje · Ko: Z
- [ ] **P1.WORK.22** **Rezervacija**: slike i dijagram · Ko: A
- [ ] **P1.WORK.23** Slugovi i meta (title i description) za 5 case studyja, uz kratki keyword check za svaki · Ko: A · Gotovo kad: Zijad je odobrio slugove (nakon lansiranja se ne mijenjaju).
- [ ] **P1.WORK.24** Hover video ili animirani preview za kartice (MP4/WebM ≤ 600 KB, muted, `playsinline`, samo na hover i bez reduced motion) · Ko: A · Gotovo kad: ne učitava se na mobilnom.

#### P1.ABOUT: About
- [ ] **P1.ABOUT.01** Copy (priča, vrijednosti, "Working with me from abroad") na osnovu Zijadovih odgovora · Ko: A+Z · Gotovo kad: odobreno.
- [ ] **P1.ABOUT.02** Stranica (fotografija, tekst, stack grid, timeline, video blok, CTA) · Ko: A · Gotovo kad: responsive 320–2560 px.
- [ ] **P1.ABOUT.03** Scenarij za intro video (60–90 s, EN, struktura: ko sam → šta radim → za koga → kako radim → CTA) + uputstvo za snimanje (svjetlo, kadar, zvuk) · Ko: A · Gotovo kad: `docs/intro-video-script.md`.
- [ ] **P1.ABOUT.04** Snimanje intro videa (telefon + svjetlo + lavalier) · Ko: Z · Zavisi: P1.ABOUT.03 · Gotovo kad: sirovi snimak je predan.
- [ ] **P1.ABOUT.05** Montaža (rez, kolor, zvuk), engleski titlovi (SRT), upload na YouTube (unlisted ili public) · Ko: A+Z · Gotovo kad: YouTube ID je u `site.ts`; titlovi rade.
- [ ] **P1.ABOUT.06** Transkript na About stranici (sklopiv) + `VideoObject` JSON-LD · Ko: A · Gotovo kad: validator prolazi.
- [ ] **P1.ABOUT.07** JSON-LD `Person` (`sameAs`, `knowsAbout`, `jobTitle`) · Ko: A · Gotovo kad: validator prolazi.

#### P1.CONT: Contact i API
- [x] **P1.CONT.01** Stranica `/contact` (2 kartice tipa poziva, info, badge, sat) · Ko: A · Gotovo kad: responsive i dostupna. · **Bilješka (2026-12-08):** `src/pages/contact.astro` + `CallTypeCard.astro` + `contact.ts` (copy, kartice, meta) + `src/lib/seo/contact-graph.ts` (`ContactPage` + `BreadcrumbList`, tech.md §6.3). Kartice "Intro call · 15 min · Free" i "Project consultation · 45 min" vode direktno na Cal.com event typeove iz `site.ts` (novi tab); prije klika 0 zahtjeva prema Cal.com. Info: email, živi sat (skriven bez JS-a), "I reply within 24h on business days" (iz §7.10), badge. Ručno u panelu browsera (Chromium): 0 horizontalnog skrola na 320, 375, 768, 1280 i 1920 px, fokus tastaturom vidljiv, konzola bez grešaka. **Nije urađeno ni provjereno:** Cal.com facade (P1.CONT.02) i forma (P1.CONT.03); link na intro video (čeka P1.HOME.03 i video); copy je Zijad odobrio 2026-12-08; E2E (`tests/e2e/contact.spec.ts`) nije pokrenut lokalno (nema Playwright browsera na ovoj mašini), ide u CI; VoiceOver (P1.QA.05).
- [ ] **P1.CONT.02** Cal.com facade (poster + dugme; embed se učitava na klik; fallback link) · Ko: A · Zavisi: P0.ACC.04–05 · Gotovo kad: 0 zahtjeva prema Cal.com prije klika.
- [x] **P1.CONT.03** Kontakt forma UI (polja iz §7.10, klijentska validacija istom zod shemom, stanja) · Ko: A · Gotovo kad: forma radi s JS-om; bez JS-a se prikazuje `<noscript>` s `mailto:` linkom (Turnstile traži JS). · **Bilješka (2026-12-09):** `src/components/sections/ContactForm.astro` + `contact-form.ts` + `contact-form-controller.ts` (tech.md §6.3), na `/contact` ispod kartica poziva. Astro polja iz P1.DS.21 + vanilla TS kontroler umjesto Svelte islanda (Zijadova odluka). Validacija koristi istu `contactSchema` kao server; greška ide na polje (tekst + ikona, `aria-invalid`, `aria-describedby`), fokus na prvo nevažeće polje, status (polite) za sending / success / error; 422 s poljima, 502, mrežna greška i neočekivan odgovor imaju svoje poruke, a unos ostaje. Bez JS-a forma je skrivena i `<noscript>` daje `mailto:`. Unit (16) i E2E (`tests/e2e/contact-form.spec.ts`, API mockovan; chromium, webkit, Pixel 7, iPhone 15) prolaze; vizuelno 375 i 1280 px, 0 horizontalnog skrola, konzola čista; početni JS `/contact` 42,6 KB gzip (zod u bundleu). **Nije urađeno ni provjereno:** forma ne šalje dok P1.CONT.04 ne doda Turnstile (traži "Complete the security check."), pravo slanje kroz Worker (P1.CONT.12–13), link na `/privacy` vodi na 404 do P1.LEGAL.01, copy forme čeka Zijadovo odobrenje, VoiceOver (P1.QA.05).
- [x] **P1.CONT.04** Turnstile widget (managed, lazy, tamna tema) · Ko: A · Gotovo kad: token se šalje s formom. · **Bilješka (2026-12-12):** `turnstile.ts`, `turnstile-loader.ts` i `turnstile-widget.ts` u `src/components/sections/` (tech.md §6.3). Explicit rendering, skripta se učitava tek kad je forma 200 px od viewporta ili dobije fokus (na 1280 × 800 to je tek pri skrolu); tamna tema, `flexible` širina, `action` iz iste konstante koju server provjerava, slot rezerviše 65 px. Token je jednokratan, pa se widget resetuje poslije svakog odgovora osim 422; blokirana skripta daje poruku s emailom umjesto mrtvog dugmeta. `PUBLIC_TURNSTILE_SITE_KEY` je sad obavezan, a testni ključ u produkcijskom buildu ruši build; CI i PR preview koriste javni testni ključ, produkcija repo varijablu `TURNSTILE_SITE_KEY`. Playwright fixture servira lokalni stub, pa nijedan test ne ide na Cloudflare. Provjereno: `pnpm check`, `pnpm build`, E2E (`contact-form`, `contact`, `scroll-motion`, `page-transition`: 106 prolaza u chromium, webkit, Pixel 7, iPhone 15 nad buildom); ručno pravi widget s testnim ključem na 320 i 1280 px (0 horizontalnog skrola, konzola čista) i pravi siteverify s testnim secretom preko `wrangler dev` (token prolazi, Resend s lažnim ključem daje očekivani 502, widget izda novi token). **Nije provjereno:** pravi (ne-testni) widget i ključ, jer widget u Cloudflare dashboardu pravi Zijad (P1.LAUNCH.02); VoiceOver (P1.QA.05); pravi telefon (P1.QA.08). Testni ključ dodaje traku "For testing only" (73 umjesto 65 px), pa na previewu dugme skoči ~8 px.
- [x] **P1.CONT.05** API `POST /api/contact`: method i content-type provjera, Origin provjera, limit veličine tijela · Ko: A · Gotovo kad: unit testovi za 405, 415, 403 i 413. · **Bilješka (2026-11-29):** `src/server/http.ts` (guardovi koraka 1–4 iz tech.md §9.1 + `json()`/`errorResponse()`) i `src/server/contact.ts`; ruta `src/pages/api/contact.ts` izvozi `ALL`. Origin se poredi tačno; u produkciji samo `https://lejliczijad.com`, a u preview i dev buildu i vlastiti origin Workera. Tijelo se čita kao stream i prekida na 16 KB (i chunked, bez `Content-Length`). Dok ne stignu P1.CONT.06–11, ispravan zahtjev dobija 501 `internal_error`. 35 testova u `tests/api/contact.test.ts` (workerd) prolazi; ručno provjereno `curl`-om protiv `wrangler dev` nad buildom (405, 204, 415, 403, 413, 413 chunked, 501).
- [x] **P1.CONT.06** API: zod `strict()` validacija, normalizacija (trim, NFC), maksimalne dužine · Ko: A · Gotovo kad: testovi za nevažeće i maliciozne ulaze (XSS payloadi, CRLF, unicode trikovi). · **Bilješka (2026-11-29):** `parseJson()` (400 za nečitljiv JSON i ključeve `__proto__`, `constructor`, `prototype`) i `validate()` (422 s porukama po polju, bez eha ulaza) u `src/server/http.ts`; shema `src/server/schemas/contact.ts` + `normalize.ts` (detalji u tech.md §9.1). Jednoredna polja odbijaju CR/LF, kontrolne i bidi znakove; email je samo ASCII, pa homoglyphi padaju; XSS markup u poruci ostaje tekst za escapovanje u P1.CONT.09. Honeypot `website` prihvata do 500 znakova umjesto `max(0)` iz §9.2, da ga korak 7 (P1.CONT.08) tiho odbaci (Zijadova odluka 2026-11-29). 74 unit testa sheme + 16 novih API testova (workerd); ručno provjereno `curl`-om protiv `wrangler dev` (400, 422, 501). Validan zahtjev i dalje dobija 501 dok ne stignu P1.CONT.07–11.
- [x] **P1.CONT.07** API: Turnstile siteverify (secret, remoteip, idempotency key, provjera hostname i action) · Ko: A · Gotovo kad: test s mock-ovanim lažnim tokenom vraća 400. · **Bilješka (2026-12-08):** `src/server/turnstile.ts` (`verifyTurnstile()`), spojeno u `src/server/contact.ts` poslije validacije (tech.md §9.1, korak 9). Šalje `secret`, `response`, `remoteip` (samo `CF-Connecting-IP`) i `idempotency_key`; timeout 5 s, jedan retry samo za `internal-error` i mrežne greške. Prolazi samo `success: true` s našim hostom i `action: contact`; lažan, ponovljen ili tuđi token daje 400 `captcha_failed`, a nedostupan siteverify ili pogrešan secret 503 `internal_error`. Cloudflare test secreti (hostname `example.com`, bez actiona) prihvataju se samo van produkcije. Unit i API testovi (stub, bez mreže) prolaze; ručno protiv `wrangler dev` i pravog siteverify-a: test secret 1x → 501, 2x → 400. **Nalaz:** import iz `astro:env/server` validira sve Worker secrete odjednom, pa ruta vraća 500 dok fali bilo koji (npr. `RESEND_API_KEY`). **Nije provjereno:** pravi (ne-test) ključ, hostname i action s pravim widgetom (P1.CONT.04, P1.LAUNCH.02).
- [x] **P1.CONT.08** API: rate limit (Rate Limiting binding 5/min + KV brojač 20/dan po IP-u, IP samo iz `CF-Connecting-IP`) + honeypot + minimalno vrijeme popunjavanja 3 s · Ko: A · Gotovo kad: šesti zahtjev u minuti dobija 429. · **Bilješka (2026-12-09):** `src/server/spam.ts`, `ratelimit.ts` i `log.ts`, spojeno u `handleContact` prije Turnstilea (tech.md §9.1, koraci 7–8). Popunjen honeypot ili slanje brže od 3 s daju tihi 200 `{ ok: true }`; binding `RL_FORMS` (5 / 60 s po hashu IP-a i endpointu) daje 429 + `Retry-After: 60`, pa siteverify nikad nije pozvan. IP se nigdje ne čuva sirov (`sha256(ip + IP_HASH_SALT + datum)`), `X-Forwarded-For` se ignoriše. Binding koji fali daje 503 (fail closed), a greška bindinga u runtimeu propušta zahtjev dalje uz log. API test sa pravim miniflare simulatorom potvrđuje 429 na šestom zahtjevu. **Nije urađeno:** dnevni KV brojač (20/dan) je napisan i testiran, ali isključen, jer KV namespace mora napraviti Zijad; izdvojeno u P1.CONT.14. **Nije provjereno:** pravi Cloudflare rate limiter na previewu (radi tek uz deploy; Cloudflare broji po lokaciji, pa je limit približan).
- [ ] **P1.CONT.14** Uključiti dnevni limit (20/dan po IP-u): Zijad napravi dva KV namespacea (`pnpm exec wrangler kv namespace create RL_DAILY` i `… RL_DAILY_PREVIEW`) i pošalje ID-jeve; agent ih upiše u `wrangler.jsonc` (produkcija i `previews`) i u ruti zamijeni `daily: 'disabled'` bindingom · Ko: A+Z · Zavisi: P1.CONT.08 · Gotovo kad: 21. zahtjev istog dana s istog IP-a dobija 429 na previewu.
- [x] **P1.CONT.09** Email šablon za Zijada (sva polja escapovana, `Reply-To` samo kao validiran email, bez korisničkog unosa u ostalim headerima) · Ko: A · Gotovo kad: test potvrđuje da je `<script>` u poruci prikazan kao tekst. · **Bilješka (2026-12-09):** `src/server/email/escape.ts` (`escapeHtml`, `escapeMultiline`, `headerText`, `safeReplyTo`) + `src/server/email/templates/contact-notify.ts` (`contactNotify()` → `{ subject, html, text, replyTo? }`, tech.md §10). Sva polja u HTML-u su escapovana, poruka zadržava prelome kao `<br>`; `Reply-To` je samo gola, validirana ASCII adresa (inače se izostavlja); subject nosi samo očišćeno ime (bez CR/LF i kontrola, ≤ 60 znakova), jer ga tech.md §10 dozvoljava; ostale headere (From, To) dodaje slanje iz Worker varijabli. Unit testovi (19) potvrđuju da `<script>` i `<img onerror>` u poruci ostaju tekst. **Nije urađeno ni provjereno:** šablon još nije spojen na rutu i ništa se ne šalje (P1.CONT.11); prikaz u pravom Gmailu i Outlooku (uz P1.CONT.10–11, P1.CONT.13).
- [ ] **P1.CONT.10** Auto-reply klijentu (brendiran, EN, linkovi: Cal.com, Work) · Ko: A · Gotovo kad: stiže na Gmail i Outlook bez spam oznake (test na mail-tester.com ≥ 9/10).
- [x] **P1.CONT.11** Slanje preko Resend API-ja (timeout, retry 1×, generička greška klijentu, log bez PII) · Ko: A · Gotovo kad: pad Resenda vraća korisniku 502 s porukom "Please email me directly". · **Bilješka (2026-12-09):** `src/server/email/send.ts` (`sendEmail()`, REST bez SDK-a, tech.md §9.1 korak 10), spojeno u `handleContact` poslije Turnstilea: `contact-notify` ide na `CONTACT_TO` s `MAIL_FROM`, posjetilac je samo `reply_to`. Timeout 8 s, jedan retry nakon 500 ms samo za prolazne greške (mreža, 429 rate limit, 5xx), isti `Idempotency-Key` u oba pokušaja. Pad Resenda daje 502 `delivery_failed` ("Please email me directly"), a ključ ili adresa koji fale 503 bez poziva Resenda; log `email_failed` nosi samo status i kod greške. Unit (send) i API testovi (stub Resenda) prolaze; ručno protiv `wrangler dev` nad buildom s nevažećim ključem: pravi Resend vraća 401 → ruta 502, bez retryja, log bez PII. **Nije provjereno:** pravo slanje s pravim ključem i verifikovanom domenom (traži P0.DNS.06 i P1.LAUNCH.02; prijem provjerava P1.CONT.13), prikaz u Gmailu i Outlooku; auto-reply je P1.CONT.10.
- [x] **P1.CONT.12** E2E: uspješno slanje (mock Resend u testu), greške validacije, rate limit · Ko: A · Gotovo kad: testovi su zeleni u CI-u. · **Bilješka (2026-12-12):** `tests/e2e/contact-submit.spec.ts` (14 testova). Browser šalje u zamjenu za `POST /api/contact` (`page.route`) koja prati redoslijed pravog pipelinea (tech.md §9.1): zod shema (422), tihi drop za honeypot i prebrzo slanje (200, ništa ne ide), limit 5/min (429 + `Retry-After`), jednokratni Turnstile token (400) i isporuka u snimljeni mock umjesto Resenda. Pokriveno: jedna poruka stigne jednom sa unesenim poljima i forma se resetuje, druga poruka s novim tokenom, dupli klik šalje jednom, honeypot i prebrzo slanje, greške u browseru prije slanja, serverske greške po poljima (fokus na prvo), šesta poruka u minuti dobija 429 i zadržava tekst pa prolazi poslije minute, pao captcha, pad Resenda (502) pa uspješan ponovni pokušaj, nečitljiv odgovor. Prolazi u chromium, webkit, Pixel 7 i iPhone 15 (14 × 4) protiv `astro dev`. **Nije provjereno:** pravi Worker s pravim Resendom, siteverify i rate limiterom u jednom E2E (to pokrivaju `tests/api/contact.test.ts` u workerdu i P1.CONT.13 na produkciji); nijedan test ne šalje pravi email; CI nad buildom (preview) još nije viđen.
- [ ] **P1.CONT.13** Ručni test na produkciji: stvarni email stiže na `support@lejliczijad.com` · Ko: A+Z · Gotovo kad: Zijad potvrdi prijem.

#### P1.LEGAL: Pravne stranice
- [x] **P1.LEGAL.01** Privacy Policy (GDPR, svi obrađivači iz [tech.md §15](tech.md#15-treće-strane-i-privatnost)) · Ko: A · Gotovo kad: nacrt je u PR-u. · **Bilješka (2026-12-12):** nacrt je na `/privacy` (`src/pages/privacy.astro` + `src/layouts/legal.ts` + `LegalLayout.astro`, koji preuzimaju i Impressum i Terms). Obrađivači su lista `PRIVACY_PROCESSORS` (Cloudflare, Umami, Resend, Hostinger, Cal.com i Google za YouTube i kalendar u koji Cal.com upisuje pozive); unit test provjerava da je pokriven svaki servis iz tech.md §15. Sekcije za kalkulator i vodič se prikazuju tek kad njihove stranice postoje. Adresa nije na stranici nego u Impressumu (P1.LEGAL.02). **Čeka Zijadovu odluku (P1.LEGAL.04):** rok čuvanja upita (predloženo 2 godine od zadnjeg kontakta), pravni osnovi, prenos u BiH i SAD (Art. 49(1)(b) i DPF/SCC), da li treba EU predstavnik (Art. 27), Google Calendar kao obrađivač (nije u tech.md §15). Tekst o analitici opisuje stanje nakon P1.ANL.02–03. Provjereno: `pnpm check`, `pnpm build`, `check:headings`, E2E (privacy, footer, contact, breadcrumbs: 91 prolaz u 4 projekta nad buildom), pogledano na 375 i 1280 px, konzola čista. Agent nije pravni savjetnik.
- [ ] **P1.LEGAL.02** Impressum (fizičko lice; podaci iz P0.CNT.17) · Ko: A · Zavisi: P0.CNT.17
- [ ] **P1.LEGAL.03** Terms of Service · Ko: A
- [ ] **P1.LEGAL.04** Zijad (po mogućnosti i pravnik) pregleda sve tri stranice · Ko: Z · Gotovo kad: odobreno.
- [ ] **P1.LEGAL.05** Linkovi u footeru i formama (checkbox "I agree to the Privacy Policy") · Ko: A · Gotovo kad: svaka forma linkuje na Privacy.

#### P1.SEO: SEO osnova
- [x] **P1.SEO.01** `@astrojs/sitemap` (bez `/_dev`, 404 i noindex stranica; `lastmod` iz gita) · Ko: A · Gotovo kad: sitemap je validan. · **Bilješka (2026-11-29):** `@astrojs/sitemap` 3.7.6; filter izbacuje `/404`, `/_dev/*` i `/api/*` (test ruši `pnpm check` ako `noindex` stranica uđe), `lastmod` iz gita po izvoru stranice, a u plitkom clonu se izostavlja pa produkcijski deploy radi `fetch-depth: 0`. Do sada postoji samo Home, pa sitemap ima jedan URL; validacija XML-a u Search Consoleu tek nakon lansiranja (P1.LAUNCH.04).
- [x] **P1.SEO.02** `robots.txt` (produkcija dozvoljava i linkuje sitemap; preview blokira) · Ko: A · Gotovo kad: preview vraća `Disallow: /` + `X-Robots-Tag: noindex`. · **Bilješka (2026-11-29):** `src/pages/robots.txt.ts` + `src/lib/seo/robots.ts`; produkcija linkuje `sitemap-index.xml`, ostala okruženja `Disallow: /`. `X-Robots-Tag: noindex` na previewu već dodaje Cloudflare, a `deploy.yml` sada provjerava i robots.txt (preview, produkcija).
- [x] **P1.SEO.03** Generisanje OG slika pri buildu (satori + resvg, 1200×630, šablon po tipu stranice) · Ko: A · Gotovo kad: svaka stranica ima svoju OG sliku. · **Bilješka (2026-12-08):** `src/lib/seo/og.ts` + `scripts/og/render.ts` + integracija `scripts/og/generate.ts` (tech.md §12.1). `SEO.astro` svakoj stranici koja nije `noindex` daje `og:image` `/og/<putanja>.png`, a integracija nakon builda čita HTML i crta tačno te slike (s `og:title` i `og:description` stranice), pa nijedna stranica ne ostaje bez slike. Šabloni `home`, `page`, `case-study`, `article` (labela i gornji red). satori i resvg su MPL-2.0, što je Zijad prihvatio samo za build-time alate (ADR-018, izuzetak u AGENTS.md §11); fontovi su originalni TTF iz Fontshare ZIP-ova (bez konverzije). Provjereno: `pnpm check` (unit, uključujući pravi render 1200×630), `pnpm build` daje `/og/index.png` i `/og/contact.png`, 404 nema `og:image`, TTF nije u `dist/`. Primjeri u `docs/design/p1-seo-03/`. **Nije provjereno:** prikaz u LinkedIn/X/Slack previewu (traži javni URL, P3.SEO.03); izgled kartice Zijad odobrava u PR-u.
- [x] **P1.SEO.04** Favicon set (SVG + PNG 32/180/192/512) + `site.webmanifest` + `theme-color` · Ko: A · Gotovo kad: realfavicongenerator provjera prolazi. · **Bilješka (2026-12-12):** znak je geometrijsko "Z" (trake u boji teksta, dijagonala u akcentnoj) na boji stranice, koji se čita i na 16 px; `pnpm favicons` (`scripts/favicon/generate.ts`, resvg) piše `favicon.svg`, `favicon-32.png`, `favicon.ico` (browseri ga traže sami), `apple-touch-icon.png` (180, bez zaobljenja), `icon-192.png`, `icon-512.png` i `icon-maskable-512.png` (Z u sigurnoj zoni od 80 %) u `public/`, a izlaz je commitovan. `site.webmanifest` se gradi pri buildu iz `src/lib/seo/icons.ts`, istog izvora kao `<link>` i `theme-color` (`#050507`) u `Icons.astro`, koji `BaseLayout` renderuje na svakoj stranici, i na `noindex`. Izgled znaka je moja odluka (nije bilo varijanti za Zijada), pa se mijenja jednim fajlom (`scripts/favicon/mark.ts`) i ponovnim `pnpm favicons`. **Nije provjereno:** realfavicongenerator (traži javni URL), izgled u pravom tabu Safarija, Chromea i Firefoxa te na iOS početnom ekranu, `Content-Type` manifesta na pravom Workeru (dodan u `_headers`).
- [x] **P1.SEO.05** JSON-LD helperi (tipizirani builderi za `@graph`, `@id` reference) · Ko: A · Gotovo kad: unit testovi za svaki builder. · **Bilješka (2026-11-28):** `src/lib/seo/schema.ts` (12 buildera + `createGraph` + `serializeJsonLd`), 41 unit test; `createGraph` ruši build na duplikat `@id` i nedefinisanu referencu. Nije spojeno ni na jednu stranicu (to rade P1.LAY.02, P1.HOME.12, P1.WORK.06, P1.ABOUT.07); validacija u Rich Results Testu ide s prvom stranicom. Detalji u tech.md §12.2.
- [x] **P1.SEO.06** Pravila za canonical i trailing slash (bez slasha; redirect `/x/` → `/x` sa 301) · Ko: A · Gotovo kad: E2E test redirecta. · **Bilješka (2026-12-09):** `public/_redirects` pravilo `/*/ /:splat 301` pretvara 307 assets handlera u trajni 301 (query ostaje); canonical je već bez slasha (P1.LAY.02). `/index.html` i `/x.html` ostaju 307 (canonical ih normalizuje). Test `tests/e2e/trailing-slash.spec.ts` prolazi u chromium i webkit nad lokalnim buildom (`astro preview`); u `pnpm test:e2e:fast` se preskače (dev nema te redirecte). **Nije provjereno:** pravi Cloudflare deploy (ide kroz PR preview u CI-u), `www` redirect (P1.LAUNCH.01).
- [ ] **P1.SEO.07** i18n struktura (`defaultLocale: 'en'`, bez prefiksa za EN; priprema za `de`/`bs`; hreflang komponenta spremna, a dok postoji samo EN emituje samo `x-default`) · Ko: A · Gotovo kad: dodavanje locale-a ne traži refaktor.
- [x] **P1.SEO.08** `/.well-known/security.txt` + `/llms.txt` (sažetak sajta za AI pretraživače) · Ko: A · Gotovo kad: oba fajla se serviraju. · **Bilješka (2026-12-08):** `src/pages/.well-known/security.txt.ts` i `src/pages/llms.txt.ts` (prerenderovani) + čisti builderi `src/lib/seo/security-txt.ts` i `llms-txt.ts` (tech.md §12.3). security.txt (RFC 9116) ima dva `Contact` (email i GitHub private vulnerability reporting), `Expires` = vrijeme builda + 364 dana (svaki deploy ga obnavlja), `Preferred-Languages` i `Canonical`; `Policy` nije dodan jer politika objave ranjivosti ne postoji. llms.txt (llmstxt.org format) sadrži opis iz odobrenog Home meta opisa, 6 usluga, stranice i kontakt; stranica se lista samo ako njen route fajl postoji u `src/pages`, pa se ne oglašava 404. **Nije provjereno:** `Content-Type` na pravom Workeru/previewu (provjeren samo sadržaj u `dist/client`); security.txt nije potpisan (PGP) jer ključ ne postoji.
- [x] **P1.SEO.09** Audit headinga i internih linkova (skripta koja traži više H1, preskočene nivoe, siročad stranice) · Ko: A · Gotovo kad: skripta je dio CI-a. · **Bilješka (2026-12-09):** `pnpm check:headings` (`scripts/checks/headings.ts`) čita HTML iz `dist/client` i pada ako stranica nema tačno jedan `h1`, outline ne počinje na `h1`, nivo se preskače pri spuštanju (h1→h3) ili stranica nema nijedan interni link s druge stranice. 404 i `/_dev` su izvan audita i ne računaju se kao izvor linkova. Radi u CI-u poslije builda; unit testovi u `tests/unit/headings-check.test.ts`. **Nije provjereno:** pokvareni interni linkovi (footer i header još vode na 404, to je P1.QA.07); skripta nad većim sajtom (danas postoje samo Home i Contact).

#### P1.ANL: Analitika
- [ ] **P1.ANL.01** Cloudflare Web Analytics (uključiti u dashboardu; bez dodatne skripte ako je automatski) · Ko: Z+A · Gotovo kad: podaci se vide.
- [~] **P1.ANL.02** Umami Cloud skripta (`defer`, samo u produkciji, u CSP-u) · Ko: A · Zavisi: P0.ACC.07 · Gotovo kad: pageview je vidljiv u Umamiju. (agent: Claude, 2026-12-12) · **Bilješka (2026-12-12):** `Analytics.astro` + `src/lib/umami.ts` (tech.md §15) u `<head>` BaseLayouta: `<script defer src="https://cloud.umami.is/script.js">` samo u produkcijskom buildu, s `data-website-id`, `data-domains="lejliczijad.com"`, `data-exclude-hash` i `data-do-not-track`; produkcijski build bez važećeg ID-a pada. Tracker šalje na `gateway.umami.is` (provjereno na živom `script.js`), pa je `connect-src` u tech.md §13.3 ispravljen (pravi CSP header je P3.SEC.02). ID je u `deploy.yml` i `ci.yml`. Provjereno: `pnpm check`, produkcijski build (skripta na svih 7 stranica, preview build je nema, build bez ID-a pada), u browseru nad produkcijskim buildom: skripta se učita jednom i ostaje jedna kroz navigaciju, 0 slanja s localhosta, konzola čista. **Ostaje otvoreno:** pageview u Umamiju se vidi tek nakon prvog produkcijskog deploya (sad namjerno pada na content guardu), pa task ostaje `[~]`.
- [~] **P1.ANL.03** Util `track(event, props)` + događaji iz §6.10 · Ko: A · Gotovo kad: svaki događaj je ručno potvrđen u Umamiju. (agent: Claude, 2026-12-12) · **Bilješka (2026-12-12):** `src/lib/analytics.ts` + `analytics-controller.ts` (tech.md §15). Tipizirani `track()` (no-op bez trackera) i `trackAttributes()` za klik-događaje; spojeni su `cta_book_call_click` (6 mjesta), `cal_booking_opened`, `contact_submit_success`, `video_play`, `meet_me_open` i `outbound_live_project`. `estimate_*`, `lead_magnet_submit` i `resume_download` su definisani, ali nespojeni jer njihove stranice ne postoje (P2.EST, P2.LEAD, P2.PAGES.05). Unit i E2E (chromium, recorder umjesto Umamija) prolaze. **Ostaje otvoreno:** ručna potvrda u Umami dashboardu traži produkcijski deploy (sad pada na content guardu), pa task ostaje `[~]`.
- [ ] **P1.ANL.04** Ciljevi (goals) u Umamiju za Book a call i contact submit · Ko: Z (A daje upute) · Gotovo kad: ciljevi postoje.

#### P1.QA: QA prije lansiranja v1 (blokira lansiranje)
- [x] **P1.QA.01** Test overflowa: Playwright na 320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920 i 2560 px, svaka stranica: `scrollWidth <= clientWidth`, nijedan element van viewporta · Ko: A · Gotovo kad: 0 prelaza. · **Bilješka (2026-12-12):** `tests/overflow/overflow.spec.ts` (`pnpm test:overflow`): 7 stranica (Home, Contact, Work, Lab, Lab eksperiment, Privacy, 404) × 11 širina; provjerava `scrollWidth` dokumenta i bodyja i svaki element koji viri van viewporta (elementi unutar `overflow` koji reže se ne računaju, jer ne mogu proširiti stranicu: marquee, lice u heru). Jedini izuzetak je honeypot forme (`.contact-form__trap`), namjerno parkiran lijevo van ekrana. Rezultat: 0 prelaza; chromium (dev server, 77 prolaza) te webkit, Pixel 7 i iPhone 15 nad buildom (147 prolaza, 84 preskočena: mobilni projekti rade samo do 430 px). **Nije provjereno:** pravi telefoni (P1.QA.08), stranice koje još ne postoje (case studyji, services, blog, estimate): nova stranica se dodaje u `PAGES` u specu.
- [ ] **P1.QA.02** Vizuelni regresioni snapshotovi (FX isključen, maska za dinamične dijelove) za sve stranice × 4 breakpointa · Ko: A · Gotovo kad: baseline je odobren.
- [ ] **P1.QA.03** axe test za svaku stranicu (0 kritičnih i ozbiljnih) · Ko: A
- [ ] **P1.QA.04** Ručni test samo tastaturom (cijeli tok F1 i F5) · Ko: A · Gotovo kad: checklista je u PR-u.
- [ ] **P1.QA.05** VoiceOver (macOS + iOS) prolaz kroz Home, case study i Contact · Ko: A+Z · Gotovo kad: bilješke su u PR-u, problemi su riješeni.
- [ ] **P1.QA.06** Lighthouse CI (mobile + desktop) za svaki šablon; budžeti iz NFR-01 · Ko: A · Gotovo kad: svi rezultati ≥ 95.
- [ ] **P1.QA.07** Provjera linkova (interni + spoljni) i HTML validacija · Ko: A · Gotovo kad: 0 grešaka.
- [ ] **P1.QA.08** Pravi uređaji: iPhone 17 Pro Max (Safari), stariji iPhone ako postoji, Android (Chrome, Samsung Internet), MacBook (Safari, Chrome, Firefox), Windows (Edge) · Ko: Z (A daje checklistu) · Gotovo kad: checklista je popunjena.
- [ ] **P1.QA.09** Test bez JS-a i uz reduced motion (sav sadržaj dostupan) · Ko: A
- [ ] **P1.QA.10** Brzi sigurnosni pregled prije v1: headeri (A+), osnovni ZAP baseline, ručni test forme · Ko: A · Zavisi: P3.SEC.01–05 · Gotovo kad: nema High nalaza.
- [ ] **P1.QA.11** Pregled konzole: 0 grešaka i 0 upozorenja na svim stranicama u 3 browsera · Ko: A

#### P1.LAUNCH: Lansiranje v1
- [ ] **P1.LAUNCH.01** Spojiti custom domenu `lejliczijad.com` + `www` → 301 na apex · Ko: A+Z · Gotovo kad: oba rade preko HTTPS-a.
- [ ] **P1.LAUNCH.02** Produkcijske tajne (`wrangler secret put`: Turnstile, Resend, token secret) + Turnstile widget (Managed, hostname `lejliczijad.com`) i repo varijabla `TURNSTILE_SITE_KEY` s njegovim site keyem (P1.CONT.04) · Ko: Z (A daje komande) · Gotovo kad: `/api/contact` radi u produkciji.
- [ ] **P1.LAUNCH.03** Smoke test produkcije (sve stranice 200, forma, Cal.com, video, analitika) · Ko: A · Gotovo kad: checklista je zelena.
- [ ] **P1.LAUNCH.04** Poslati sitemap u Search Console + zatražiti indeksiranje ključnih stranica · Ko: Z · Gotovo kad: sitemap ima status "Success".
- [ ] **P1.LAUNCH.05** Uptime monitoring (UptimeRobot ili Cloudflare Health Checks) za `/` i `/api/health` · Ko: A+Z · Gotovo kad: alarm stiže na email.
- [ ] **P1.LAUNCH.06** Git tag `v1.0.0` + CHANGELOG · Ko: A

---

### FAZA 2: Proširenje (→ lansiranje v2)

#### P2.SEO: Keyword research i strategija
- [ ] **P2.SEO.01** Keyword research za 6 usluga (volumen, težina, namjera; tržišta US, UK i DE na engleskom) → `docs/seo/keywords.md` · Ko: A · Gotovo kad: svaka stranica ima primarnu i 3–5 sekundarnih ključnih riječi.
- [ ] **P2.SEO.02** Keyword mapa za postojeće stranice (Home, About, case studyji) i ispravke title i description · Ko: A · Gotovo kad: nema kanibalizacije (jedna ključna riječ, jedna stranica).
- [ ] **P2.SEO.03** Analiza 5 konkurentskih portfolija i agencija (struktura, sadržaj, šta im fali) · Ko: A · Gotovo kad: `docs/seo/competitors.md`.
- [ ] **P2.SEO.04** Plan internog linkovanja (usluga ↔ case study ↔ blog) · Ko: A · Gotovo kad: matrica linkova je dokumentovana i implementirana.
- [ ] **P2.SEO.05** Blog kalendar za 6 mjeseci (12 tema, ključna riječ, namjera, CTA) · Ko: A+Z · Gotovo kad: Zijad je odobrio kalendar.

#### P2.SRV: Stranice usluga
- [ ] **P2.SRV.01** `/services` pregled (6 kartica, uvod, CTA) · Ko: A
- [ ] **P2.SRV.02** Šablon stranice usluge (sekcije iz §7.4) · Ko: A
- [ ] **P2.SRV.03** Web app development: copy + FAQ + povezani projekti · Ko: A (Z odobrava)
- [ ] **P2.SRV.04** Website development: copy + FAQ + povezani projekti · Ko: A (Z odobrava)
- [ ] **P2.SRV.05** Promo videos: copy + FAQ + embedovi videa · Ko: A (Z odobrava)
- [ ] **P2.SRV.06** Educational videos: copy + FAQ · Ko: A (Z odobrava)
- [ ] **P2.SRV.07** SEO: copy + FAQ · Ko: A (Z odobrava)
- [ ] **P2.SRV.08** AI integration: copy + FAQ · Ko: A (Z odobrava)
- [ ] **P2.SRV.09** JSON-LD `Service` + `FAQPage` za svih 6 · Ko: A
- [ ] **P2.SRV.10** Prebaciti linkove s Home na nove podstranice · Ko: A

#### P2.WORK: Kratki projekti i videa
- [ ] **P2.WORK.01** APS Aluminium (kratki CS + live link + reel) · Ko: A · Zavisi: P0.CNT.08
- [ ] **P2.WORK.02** Promax Home (kratki CS) · Ko: A
- [ ] **P2.WORK.03** Aligner (kratki CS) · Ko: A
- [ ] **P2.WORK.04** Limont reels (video CS) · Ko: A
- [ ] **P2.WORK.05** Ostala videa (po jedan kratki unos po videu ili grupa) · Ko: A · Zavisi: P0.CNT.14
- [ ] **P2.WORK.06** `VideoObject` JSON-LD za sve video unose (thumbnail, uploadDate, duration) · Ko: A

#### P2.BLOG: Blog
- [ ] **P2.BLOG.01** Listing `/blog` (paginacija od 12, tagovi) · Ko: A
- [ ] **P2.BLOG.02** Šablon članka (TOC, vrijeme čitanja, autor, datumi, povezani članci, CTA, lead magnet blok, kod blokovi uz Shiki) · Ko: A
- [ ] **P2.BLOG.03** RSS `/rss.xml` · Ko: A
- [ ] **P2.BLOG.04** JSON-LD `BlogPosting` · Ko: A
- [ ] **P2.BLOG.05** Članak 1: "How I Digitized a Polyclinic: Building Avicena" (case-study priča, link na CS) · Ko: A+Z
- [ ] **P2.BLOG.06** Članak 2: "How Much Does a Custom Web App Cost in 2027?" (podržava lead magnet i kalkulator) · Ko: A+Z
- [ ] **P2.BLOG.07** Članak 3: "Building a Booking System That Actually Gets Used" (Rezervacija) · Ko: A+Z
- [ ] **P2.BLOG.08** Sekcija Insights na Home (3 najnovija) · Ko: A
- [ ] **P2.BLOG.09** IndexNow ping pri deployu novih članaka · Ko: A

#### P2.EST: Kalkulator procjene
- [ ] **P2.EST.01** Zijad pregleda i potvrdi tabelu sati i množioce iz privatnog `content/intake/pricing.md` (model u [tech.md §11](tech.md#11-kalkulator-procjene)) · Ko: Z · Gotovo kad: tabela ima oznaku "approved".
- [ ] **P2.EST.02** Čista funkcija `estimate(input): Result` + konfiguracija `src/data/pricing.ts` · Ko: A · Zavisi: P2.EST.01 · Gotovo kad: 100 % pokrivenost unit testovima, uključujući granične slučajeve.
- [ ] **P2.EST.03** UI korak 1: tip projekta (radio kartice) · Ko: A
- [ ] **P2.EST.04** UI korak 2: obim (dinamična polja po tipu) · Ko: A
- [ ] **P2.EST.05** UI korak 3: funkcionalnosti · Ko: A
- [ ] **P2.EST.06** UI korak 4: rok · Ko: A
- [ ] **P2.EST.07** UI rezultat (raspon cijene i sedmica, uključeno, disclaimer, CTA-ovi, `aria-live`) · Ko: A
- [ ] **P2.EST.08** Stanje u URL-u (dijeljenje procjene) + navigacija nazad i naprijed · Ko: A
- [ ] **P2.EST.09** API `POST /api/estimate` (sva zaštita kao kod P1.CONT.05–11; server **ponovo računa** procjenu, ne vjeruje klijentu) · Ko: A
- [ ] **P2.EST.10** Email: procjena klijentu + obavijest Zijadu · Ko: A
- [ ] **P2.EST.11** Analytics događaji (start, korak, završetak, email) · Ko: A
- [ ] **P2.EST.12** E2E testovi (svi tipovi projekata, mobilni, tastatura) · Ko: A
- [ ] **P2.EST.13** `<noscript>` fallback + link na kontakt · Ko: A

#### P2.LEAD: Lead magnet
- [ ] **P2.LEAD.01** Sadržaj vodiča "How Much Does a Custom Web App Cost in 2027?" (12–20 stranica, struktura → tekst) · Ko: A · Gotovo kad: Zijad je odobrio tekst.
- [ ] **P2.LEAD.02** Dizajn PDF-a (HTML šablon u brendu → PDF preko Playwrighta; tamna i svjetla verzija za štampu) · Ko: A
- [ ] **P2.LEAD.03** Landing `/guide/web-app-cost` · Ko: A
- [ ] **P2.LEAD.04** API `POST /api/lead` (zaštita kao kod P1.CONT) + email s potpisanim linkom (HMAC, ističe za 7 dana) · Ko: A
- [ ] **P2.LEAD.05** `GET /api/guide/download?token=` (provjera potpisa i isteka, stream PDF-a; PDF nije javno dostupan na statičnoj putanji) · Ko: A
- [ ] **P2.LEAD.06** Obavijest Zijadu o novom leadu · Ko: A
- [ ] **P2.LEAD.07** Lead magnet blokovi na blogu i u rezultatu kalkulatora · Ko: A

#### P2.PAGES: Ostale stranice
- [ ] **P2.PAGES.01** `/process` (6 faza, copy + vizual timeline) · Ko: A (Z odobrava)
- [ ] **P2.PAGES.02** `/faq` (25–35 pitanja u grupama) + FAQPage schema · Ko: A (Z odobrava)
- [ ] **P2.PAGES.03** `/resume`: podaci `src/data/resume.ts` (iz P0.CNT.16) · Ko: A
- [ ] **P2.PAGES.04** `/resume`: HTML stranica + print CSS · Ko: A
- [ ] **P2.PAGES.05** `/resume`: PDF generisan pri buildu (Playwright print) + dugme za download (događaj `resume_download`) · Ko: A
- [ ] **P2.PAGES.06** `/lab` listing · Ko: A · **Bilješka (2026-12-12):** minimalni listing (H1, uvod, kartice iz kolekcije) postoji od P2.PAGES.09; ovaj task ga proširuje.
- [ ] **P2.PAGES.07** Lab 1: Vortex playground (slideri, bez slanja podataka) · Ko: A
- [ ] **P2.PAGES.08** Lab 2: Particle text · Ko: A
- [x] **P2.PAGES.09** Lab 3: Face scan explained (pipeline, interaktivni prikaz koraka) · Ko: A · **Bilješka (2026-12-12):** `/lab/face-scan-explained` (tech.md §5.6): pet koraka (Scan, Prepare, Sample, Pack, Draw) s 2D viewerom pravog `face.bin` u canvasu (vanilla TS, bez three.js; početni JS 22,4 KB gzip): prstenovi kamera, linije reza i ishodište, izbor broja tačaka, dekodiranje po slice-ovima, prekidači za svjetlinu, svjetlo, rub i skrivanje zadnje strane, slider okretanja ±180°. Bez JS-a svaki korak je obična sekcija. Sken, tekstura i fotografije se ne prikazuju; brojke u tekstu test provjerava nad pravim fajlom. Uz task (Zijadove odluke): šablon `/lab/[slug]` i minimalni listing `/lab` (P2.PAGES.06 ga proširuje), Polycam kao aplikacija. Provjereno: `pnpm check`, `pnpm build`, `check:headings`, `check:bundle`, E2E `lab.spec.ts` (28 prolaza u chromium, webkit, Pixel 7, iPhone 15 nad buildom), pogledano na 375 i 1024 px, konzola čista. **Nije provjereno:** VoiceOver (P1.QA.05), pravi telefon (P1.QA.08); copy stranice čeka Zijadovo odobrenje u PR-u.

#### P2.SOC: Društveni dokaz
- [ ] **P2.SOC.01** Video testimonijali (montaža, titlovi, YouTube, embed na Home i u case studyju) · Ko: A · Zavisi: P0.CNT.12
- [ ] **P2.SOC.02** Clutch i Google Business badgevi (statični, linkovani; bez skripti treće strane) · Ko: A · Zavisi: P0.ACC.10–11
- [ ] **P2.SOC.03** Zamoliti 3 klijenta za recenziju na Clutchu ili Googleu (šablon poruke priprema A) · Ko: Z

#### P2.QA: QA prije lansiranja v2
- [ ] **P2.QA.01** Ponoviti P1.QA.01–P1.QA.11 za sve nove stranice · Ko: A
- [ ] **P2.QA.02** Rich Results Test za FAQ, Article, Video i Breadcrumbs · Ko: A
- [ ] **P2.QA.03** Git tag `v2.0.0` + CHANGELOG · Ko: A

---

### FAZA 3: Hardening i sertifikacija

#### P3.SEC: Sigurnost
- [ ] **P3.SEC.01** Security headeri u `public/_headers` (ili Worker middleware) prema [tech.md §13](tech.md#13-sigurnost) · Ko: A · Gotovo kad: securityheaders.com A+.
- [ ] **P3.SEC.02** CSP s hashevima za inline skripte (Astro CSP ili build skripta), bez `unsafe-inline` za skripte · Ko: A · Gotovo kad: 0 CSP grešaka u konzoli; Observatory A+.
- [ ] **P3.SEC.03** CSP `report-to` endpoint `/api/csp-report` (rate limitiran, samo logovanje) · Ko: A
- [ ] **P3.SEC.04** HSTS s `preload` (nakon 2 sedmice stabilnog HTTPS-a) + prijava na hstspreload.org · Ko: Z (A vodi) · Gotovo kad: domena je na listi za preload.
- [ ] **P3.SEC.05** `Permissions-Policy`, `COOP`, `CORP`, `Referrer-Policy`, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors` · Ko: A
- [ ] **P3.SEC.06** SRI za sve skripte treće strane gdje je moguće (Umami) ili self-proxy · Ko: A
- [ ] **P3.SEC.07** Threat model (STRIDE) za sve API endpointe → `docs/security/threat-model.md` · Ko: A
- [ ] **P3.SEC.08** OWASP ZAP baseline scan (cijeli sajt) u CI-u · Ko: A · Gotovo kad: 0 High/Medium.
- [ ] **P3.SEC.09** OWASP ZAP active scan na preview okruženju protiv `/api/*` · Ko: A · Gotovo kad: 0 High/Medium.
- [ ] **P3.SEC.10** nuclei scan (templates: misconfig, exposures, cves) · Ko: A
- [ ] **P3.SEC.11** Ručni pen test: XSS (reflected i stored kroz email), HTML injection u emailu, CRLF/header injection, CSRF, JSON parser trikovi, prototype pollution, rate-limit bypass (X-Forwarded-For spoofing), Turnstile replay, veliki payloadi, unicode i homoglyph email, open redirect, path traversal na download linku, manipulacija tokenom (HMAC, istek) · Ko: A · Gotovo kad: izvještaj `docs/security/pentest-report.md` sa svakim testom i rezultatom.
- [ ] **P3.SEC.12** Provjera da u `dist/` nema source mapa, `.env` fajlova, `/_dev` stranica ni internih bilješki (`content/intake`) · Ko: A · Gotovo kad: test u CI-u.
- [ ] **P3.SEC.13** Audit zavisnosti (`pnpm audit`, licence, napušteni paketi) · Ko: A · Gotovo kad: 0 high/critical.
- [ ] **P3.SEC.14** Gitleaks scan kompletne historije · Ko: A · Gotovo kad: 0 nalaza.
- [ ] **P3.SEC.15** Cloudflare: WAF managed rules (free), Bot Fight Mode, rate limiting pravilo za `/api/*` na edgeu · Ko: Z (A vodi) · Gotovo kad: pravila su aktivna i testirana.
- [ ] **P3.SEC.16** Prava Cloudflare API tokena (minimalno: Workers deploy za jedan nalog) i 2FA na svim nalozima (GitHub, Cloudflare, Resend, Cal.com, Hostinger) · Ko: Z · Gotovo kad: checklista je potvrđena.
- [ ] **P3.SEC.17** Rotacija tajni (dokumentovan postupak) · Ko: A · Gotovo kad: `docs/security/secrets-rotation.md`.
- [ ] **P3.SEC.18** Logovanje bez PII (IP hashiran dnevnom solju), obrada grešaka bez stack traceova prema klijentu · Ko: A
- [ ] **P3.SEC.19** SSL Labs test (A+) · Ko: A
- [ ] **P3.SEC.20** DMARC `p=quarantine` nakon 2 sedmice čistih izvještaja (pa `reject`) · Ko: Z (A vodi)
- [ ] **P3.SEC.21** Retest svih nalaza nakon popravki + završni izvještaj · Ko: A
- [ ] **P3.SEC.22** Uključiti CodeQL u `security.yml` (repo varijabla `CODEQL_ENABLED=true`) kad repo postane javan ili kad postoji GitHub Code Security licenca; do tada ostaje isključen (izdvojeno iz P1.ENV.11) · Ko: Z (A vodi) · Gotovo kad: CodeQL job radi na PR-u i sedmično, 0 High/Critical nalaza. · **Bilješka (2026-11-26):** `CODEQL_ENABLED=true` je postavljen u novom javnom repou; CodeQL (JS/TS) je zelen na `main` i na prvom PR-u. Otvoren je 1 Medium nalaz (`js/http-to-file-access` u `scripts/fonts/fetch.ts`, preuzimanje fontova s provjerom SHA-256), 0 High/Critical. Ostaje otvoreno dok ne prođe prvi sedmični (cron) run; trijaža Medium nalaza ide uz to.

#### P3.PERF: Performanse
- [ ] **P3.PERF.01** Bundle analiza (svaka ruta) + uklanjanje nepotrebnog koda · Ko: A
- [x] **P3.PERF.02** Test slabog uređaja (CPU 6×, mreža Slow 4G): LCP, INP i FPS FX-a · Ko: A · **Bilješka (2026-12-12):** `tests/e2e/perf-slow-device.spec.ts` (lokalno, headed Chromium, jedan worker): telefon (Pixel 7 emulacija) i laptop (1280 px), CPU 6× i Slow 4G, hladan load Home, Contact i 404. Rezultat: LCP 1,47–1,51 s (tekst), INP 72–144 ms, CLS ≤ 0,0087, FX 60 FPS bez ijednog framea preko 50 ms i bez pada tiera (telefon `medium`, laptop `high`); svih 6 prolazi. **Nađeno i popravljeno:** CLS 0,07 na Home pri 1280 px, jer su H1 i podnaslov heroa imali mjeru u `ch`, a fallback font ima užu "0", pa se tekst prelamao drugačije dok font ne stigne; mjere su sada u `em` (isti izgled s pravim fontom, provjereno na 412–1920 px). Izvještaj u `docs/perf/p3-perf-02-slow-device.md`. **Nije provjereno:** GPU telefona (DevTools usporava samo CPU, pa je FPS samo granica CPU-a; P1.QA.08), Safari i Firefox, pravi korisnici (RUM, P3.PERF.06). Isti `ch` obrazac je ispravljen i u `--measure-prose` (46,444 em), Contact H1 i case study H1 (Contact CLS na laptopu 0,0087 → 0,0004); `Text` veličine `small` je zbog toga ~1,5 % uži (~67 umjesto 68 znakova).
- [ ] **P3.PERF.03** Pregled slika (dimenzije, `sizes`, AVIF kvalitet, `fetchpriority` za hero) · Ko: A
- [ ] **P3.PERF.04** Cache headeri (hashirani asseti `immutable` 1 godinu, HTML `must-revalidate`, `face.bin` immutable) · Ko: A
- [ ] **P3.PERF.05** Early Hints / preconnect pregled · Ko: A
- [ ] **P3.PERF.06** RUM: Core Web Vitals iz CF Web Analyticsa nakon 2 sedmice; popraviti stranice ispod cilja · Ko: A

#### P3.QA: Puni QA
- [ ] **P3.QA.01** Kompletna regresija: svi E2E, vizuelni, a11y, overflow i link testovi · Ko: A
- [ ] **P3.QA.02** Cross-browser matrica (NFR-06) na BrowserStacku ili pravim uređajima · Ko: A+Z
- [ ] **P3.QA.03** Edge slučajevi: zoom na 200 % i 400 % (WCAG reflow), veliki font u OS-u, landscape na telefonu, uski prozori 280 px, visoki ekrani 2560×1440, ultrawide · Ko: A
- [ ] **P3.QA.04** Prevođenje u browseru (Google Translate) ne lomi layout · Ko: A
- [ ] **P3.QA.05** Print stilovi (case study, resume) · Ko: A
- [ ] **P3.QA.06** Offline ili mrežne greške (forma pokazuje jasnu poruku) · Ko: A

#### P3.SEO: SEO audit
- [ ] **P3.SEO.01** Kompletan tehnički SEO audit (crawl cijelog sajta: statusni kodovi, canonical, duplikati, dubina, orphan stranice, meta dužine) · Ko: A
- [ ] **P3.SEO.02** Schema validator za sve stranice · Ko: A
- [ ] **P3.SEO.03** OG preview (LinkedIn Post Inspector, X, Facebook, Slack, WhatsApp) · Ko: A+Z
- [ ] **P3.SEO.04** Search Console: Coverage, Enhancements, CWV, bez grešaka · Ko: Z (A analizira)
- [ ] **P3.SEO.05** Bing Webmaster + IndexNow provjera · Ko: Z

#### P3.DOC: Dokumentacija i predaja
- [ ] **P3.DOC.01** `docs/how-to-add-project.md` (korak po korak, s primjerom) · Ko: A
- [ ] **P3.DOC.02** `docs/how-to-add-post.md` · Ko: A
- [ ] **P3.DOC.03** `docs/runbook.md` (deploy, rollback, tajne, šta ako forma ne radi, šta ako email ne stiže) · Ko: A
- [ ] **P3.DOC.04** Git tag `v3.0.0` · Ko: A

---

### FAZA 4: Rast (stalno)
- [ ] **P4.01** 1–2 članka mjesečno prema kalendaru · Ko: A+Z
- [ ] **P4.02** Mjesečni SEO izvještaj (Search Console + Umami: upiti, pozicije, konverzije, prijedlozi) · Ko: A
- [ ] **P4.03** Dodavanje novih projekata u roku od 2 sedmice nakon završetka · Ko: A+Z
- [ ] **P4.04** Kvartalni sigurnosni re-scan (ZAP, nuclei, audit, headeri) · Ko: A
- [ ] **P4.05** Kvartalno ažuriranje zavisnosti (major verzije, uz regresiju) · Ko: A
- [ ] **P4.06** Ažuriranje badgea dostupnosti po potrebi · Ko: Z
- [ ] **P4.07** Evaluacija `/de/` verzije nakon 6 mjeseci (po podacima iz DACH-a) · Ko: A+Z

---

## 11. Rizici

| Rizik | Vjerovatnoća | Uticaj | Mitigacija |
|---|---|---|---|
| WebGL efekti ruše performanse i SEO | Srednja | Visok | LCP je tekst, FX se učitava lijeno, adaptivni kvalitet, statični fallback, Lighthouse budžeti u CI-u |
| Migracija DNS-a prekine `support@` email | Srednja | Visok | Backup zapisa (P0.DNS.01), plan koji odobrava Zijad, test emaila odmah nakon migracije |
| Sken lica lošeg kvaliteta | Srednja | Srednji | Uputstvo, provjera kvaliteta (P0.SCAN.04), placeholder model, ponovno skeniranje |
| Kašnjenje sadržaja (upitnici, testimonijali) | Visoka | Visok | Faza 0 paralelno s razvojem, šabloni i upitnici, agent priprema nacrte iz lokalnih foldera |
| Animacije štete pristupačnosti | Srednja | Srednji | Reduced motion svuda, sadržaj nikad ne zavisi od animacije, axe i VoiceOver testovi |
| Spam ili zloupotreba formi | Srednja | Srednji | Turnstile, rate limit, honeypot, WAF |
| Izmišljene tvrdnje u sadržaju | Niska | Visok | Pravilo u AGENTS.md: ništa bez izvora; Zijad odobrava svaki case study |
| Pravni tekstovi nisu ispravni | Srednja | Srednji | Zijad pregleda, preporuka da pogleda i pravnik |
| Lock-in na Cloudflare | Niska | Niski | Statični build je prenosiv; API je mali i izolovan u `src/pages/api` + `src/server` |

---

## 12. Otvorena pitanja

Riješiti prije taska koji je naveden.

| # | Pitanje | Blokira | Default ako nema odgovora |
|---|---|---|---|
| Q1 | Tačan H1 i vrijednosna propozicija | P1.HOME.02 | Agent predlaže 3 varijante (P1.HOME.01) |
| Q2 | Live linkovi i demo nalozi za 5 glavnih projekata | P1.WORK.* | Bez linka, samo screenshotovi |
| Q3 | Konačna tabela sati za kalkulator | P2.EST.02 | Draft iz privatnog `content/intake/pricing.md` |
| Q4 | Smije li telefon biti javan u Impressumu | P1.LEGAL.02 | Samo email + adresa |
| Q5 | Način plaćanja za strane klijente (Wise, PayPal, Payoneer…) za FAQ i Process | P2.PAGES.01–02 | "Bank transfer (SEPA/SWIFT) or Wise" |
| Q6 | Jezici koje Zijad govori (za About i CV) | P1.ABOUT.01 | English, Bosnian/Croatian/Serbian |
| Q7 | Koje su godine iskustva i ukupan broj projekata (za Stats) | P1.HOME.07 | Sekcija se ne prikazuje bez potvrde |
| Q8 | Kako kalkulator računa bez otkrivanja satnice u javnom kodu i JS bundleu (npr. računanje samo na serveru, a brojke kao Worker secret ili privatni modul pri buildu) | P2.EST.02 | Agent predlaže 2–3 varijante prije P2.EST.02 |

---

## 13. Dnevnik odluka

| Datum | Odluka | Razlog |
|---|---|---|
| 2026-11-23 | Lični brend "Zijad Lejlić", domena lejliczijad.com | Povjerenje, pretraga po imenu |
| 2026-11-23 | Full-stack developer pozicija; ciljevi su projekti + remote zaposlenje | Zijadov izbor |
| 2026-11-23 | Primarni CTA Book a call (Cal.com: 15 + 45 min) | Najbolja konverzija kod stranih B2B klijenata |
| 2026-11-23 | Kalkulator procjene umjesto cjenovnika; satnica se ne prikazuje (vrijednost je u privatnom `pricing.md`) | Lead magnet + filtriranje |
| 2026-11-23 | 5 punih case studyja: Avicena, Karamujić Petrol, Limont, KP Bau, Rezervacija | Zijadov izbor |
| 2026-11-23 | Astro + Three.js + MDX, bez baze | SEO, performanse, minimalna površina napada |
| 2026-11-23 | Cloudflare (Workers static assets) za hosting; domena ostaje na Hostingeru, DNS ide na Cloudflare | Brzina, WAF, besplatno |
| 2026-11-23 | Email `support@lejliczijad.com` (Hostinger sanduče); Resend za transakcione emailove | Postojeće sanduče |
| 2026-11-23 | Samo dark tema; crna + električno plava `#4D7CFF`; Clash Display + Satoshi + JetBrains Mono | Vizuelni smjer |
| 2026-11-23 | Hero iz 3D skena (iPhone 17 Pro Max); vortex kroz cijeli sajt; filmski prelazi; magnetni kursor; bez preloadera | Vizuelni identitet + CWV |
| 2026-11-23 | YouTube + lite embed; intro video snimljen telefonom | SEO kanal, besplatno, bez kolačića do klika |
| 2026-11-23 | Analitika: Cloudflare Web Analytics + Umami Cloud; bez kolačića i bez cookie bannera | GDPR, konverzije |
| 2026-11-23 | Lead magnet: "How Much Does a Custom Web App Cost in 2027?" | Uz kalkulator, privlači klijente s budžetom |
| 2026-11-23 | Fizičko lice (freelancer): Impressum, Privacy i Terms | Zijadov status |
| 2026-11-23 | GitHub privatni repo, PR za svaki task, CI obavezan | Kvalitet i kontrola |
| 2026-11-23 | Samo EN; i18n struktura spremna za DE i BS | Fokus, kasnije širenje |
| 2026-11-24 | Testimonijali na bosanskom: agent prevodi na engleski, klijent pismeno odobrava i original i prevod prije objave; za sajt se bira jedan doslovan odlomak ≤ 400 znakova | Sajt je samo EN, a testimonijali se objavljuju doslovno; Zijadov izbor (P0.CNT.10) |
| 2026-11-25 | Hero smjer **C · Off-axis**: predimenzionirana glava od tačaka odsječena desnim rubom, nagnut vortex disk, tekst usidren dolje lijevo na tankoj mreži od 4 kolone, mono labele u uglovima (uloga, lokalno vrijeme CET/CEST), H1 u Clash Display 500 | Zijadov izbor između 3 mockupa (P1.DS.01, `docs/design/p1-ds-01/`) |
| 2026-11-25 | Clash Display i Satoshi se self-hostuju bez subsettinga (ADR-013) | ITF FFL v2.0 zabranjuje subsetting bez pismene dozvole; originalni fajlovi (~41 KB za 2 preloada) su ispod budžeta od 90 KB; Zijadov izbor (opcija A) |
| 2026-11-26 | `--color-accent-pressed` = `#4570F5` (P1.DS.02) | `#3A66E6` je s tamnim tekstom imao 4,10:1 i nije prolazio AA; Zijadov izbor |
| 2026-11-26 | Preload Clash Display 500 + Satoshi 400 (ADR-014) | Hero H1 (LCP) je u Clash Display 500, pa se preloaduje font koji LCP stvarno koristi; Zijadov izbor |
| 2026-11-26 | `--text-display` = `clamp(2.5rem, 0.6rem + 8.4vw, 10rem)` (P1.DS.04) | Sa 48 px na 320 px duge riječi ("Infrastructure") nisu stajale u kolonu; od ~600 px krivulja je skoro ista; Zijadov izbor |
| 2026-11-26 | Svi H1, uključujući hero H1, u Clash Display 600; preload Clash Display 600 + Satoshi 400 (ADR-015, zamjenjuje ADR-014 i težinu H1 iz hero smjera C) | Zijad je uporedio 500 i 600 lokalno i izabrao 600; preloadovan je font LCP naslova na svim stranicama |
| 2026-11-26 | PR preview preko Workers Previews (`wrangler preview`) umjesto `wrangler versions upload` (ADR-016); produkcijski deploy na `main` namjerno pada dok postoji `TODO(content)` | Version URL-ovi koriste produkcijske resurse, a Cloudflare za PR-ove preporučuje Previews; na produkciju ne ide sadržaj s placeholderima; Zijadov izbor (P1.ENV.14) |
| 2026-11-26 | `content/intake/**` i podaci kalkulatora (satnica, tabela sati) prelaze u privatni repo `lejliczijad-private`, kloniran u `content/intake/`; prepis za javni repo ih uklanja i iz historije (P1.ENV.21) | Javni repo bi otkrio satnicu i interne bilješke o klijentima; Zijadov izbor |
| 2026-11-26 | Novi javni repo `ZijadLejlic/lejliczijad-portfolio` s prepisanom historijom (bez ITF fontova, `content/intake/`, cijena i privatnog emaila); stari repo je privatna, arhivirana `lejliczijad-portfolio-archive` sa PR-ovima 1–40 (P1.ENV.20) | GitHub zauvijek čuva `refs/pull/*` starih PR-ova, pa force push ne bi uklonio stare commitove; javni repo omogućava ruleset za `main` (P1.ENV.15) i CodeQL na besplatnom nalogu; Zijadov izbor |
| 2026-11-29 | Lice na mobilnom: loader (P1.FACE.04) uzima najviše 12.000 tačaka (prefiks tiera), bez obzira na tier; `face.bin` ostaje high 35k, medium 20k, low 10k (P1.FACE.03) | prd traži mobile ≤ 12k, a tier 3 telefon po P1.FX.01 dobija `medium` (20k); jedan fajl služi sve uređaje; Zijadov izbor |
| 2026-11-29 | Honeypot `website` u shemi kontakt forme je `z.string().max(500)`, a ne `max(0)`; praznost provjerava korak 7 (P1.CONT.06, P1.CONT.08) | Uz `max(0)` bi popunjen honeypot pao na validaciji (422 s `fields.website`), pa tihi lažni uspjeh iz tech.md §9.1 nikad ne bi radio, a bot bi saznao koje ga je polje odalo; Zijadov izbor |
| 2026-12-03 | Statični poster vortexa ostaje originalan (nezatamnjen); kontrast teksta iznad njega drže meke ploče boje stranice iza `[data-fx-shield]` blokova dok se poster vidi (P1.FX.12, opcija B) | Zatamnjen poster (opcija A) je vortex na `static` tieru, bez JS-a i uz reduced motion učinio skoro nevidljivim; Zijadov izbor |
| 2026-12-06 | Firefox je izbačen iz Playwright E2E testiranja (CI i lokalno); testiraju se Chromium, WebKit (Safari) i mobilni Pixel 7 i iPhone 15 | Firefox ima zanemarljiv udio među ciljnom publikom, a njegovi flaky testovi blokiraju PR-ove; Zijadov izbor |
| 2026-12-08 | Lice na mobilnom: velika glava u sredini iza teksta, zatamnjena 55 % (P1.FACE.10, varijanta B); tablet iza teksta (45 %), desktop desno od H1 | Zijadov izbor između tri varijante (A iznad teksta, B iza teksta, C prva verzija + zatamnjenje), `docs/design/p1-face-10/` |
| 2026-12-08 | satori i `@resvg/resvg-js` (MPL-2.0) su dozvoljeni kao build-time alati za OG slike; MPL-2.0 ostaje zabranjen za kod koji ide u browser ili Worker (ADR-018, P1.SEO.03) | tech.md §2 ih predviđa, a AGENTS.md §11 nije imao MPL na listi; ne ulaze u sajt; Zijadov izbor |
| 2026-12-08 | Dva nivoa provjere (AGENTS.md §3.1): **Lako** je default (`pnpm check` + `pnpm test:e2e:fast` za dirane specove); **Temeljno** (svi browseri, 4 širine, build) samo za server, sigurnost, forme, FX, deploy i CI, layout i lansiranje. E2E u CI-u ide paralelno po Playwright projektu i paralelno s `checks` | Task je trajao pola sata zbog lokalnih buildova i ponavljanja onoga što CI ionako radi; Zijadov izbor |
| 2026-12-09 | Kontakt forma je Astro (postojeća polja iz P1.DS.21) + vanilla TS kontroler, a ne Svelte island (P1.CONT.03) | Polja već postoje kao Astro komponente i renderuju se na serveru; bez `@astrojs/svelte` i Svelte runtimea na stranici; Zijadov izbor |
| 2026-12-09 | GSAP ("Standard no-charge" licenca) je dozvoljen i u browseru, kao izuzetak od liste licenci u AGENTS.md §11; učitava se lijeno, samo na stranicama s animacijama i bez reduced motion (ADR-019, P1.HOME.11) | tech.md i ADR-007 su ga već izabrali; licenca je besplatna i za komercijalnu upotrebu; Zijadov izbor |
| 2026-12-09 | Lice iz skena: varijanta B (uzorkovanje više po zakrivljenosti, `darkness` 0,35 i `curvature` 0,9; okrenutost prema svim smjerovima kamere, tamne tačke skoro pune veličine) umjesto težina iz P1.FACE.03 (P1.FACE.11) | Na skenu su crte lica s ranijim težinama bile slabo čitljive (Zijadov izbor B), a brada je na ±30° izgledala kao rupa (Zijad uočio na pregledu uglova) |
| 2026-12-11 | Mobilni hero (ispod 768 px): glava iznad H1, nezatamnjena, u oku vortexa koji je utišan na ~55 % dok je glava na ekranu (P1.FACE.13, varijanta C); zamjenjuje varijantu B iz P1.FACE.10 (velika glava iza teksta, zatamnjena 55 %) | Na telefonu lice iza teksta i zatamnjeno nije bilo glavni utisak; Zijadov izbor između tri varijante, `docs/design/p1-face-13/` |
| 2026-12-11 | Lice dobija bočno svjetlo i rub siluete iz normala u `face.bin` v2, varijanta B · bočno (P1.FACE.14) | Lice je bez svjetla izgledalo ravno; Zijadov izbor između tri varijante, `docs/design/p1-face-14/` |
| 2026-12-12 | Lab eksperiment Face scan explained je Astro + vanilla TS s 2D canvasom nad pravim `face.bin` (bez three.js i bez Svelte integracije); šablon `/lab/[slug]` i minimalni listing `/lab` nastaju u P2.PAGES.09, a P2.PAGES.06 proširuje listing (P2.PAGES.09) | Lakša stranica i isti pristup kao kontakt forma; nova stranica mora imati dolazni link (`check:headings`); Zijadov izbor |
| 2026-12-12 | Filter na `/work` mijenja URL s `replaceState`, ne `pushState`: Nazad ne korača kroz filtere, nego vodi na prethodnu stranicu; Nazad s druge stranice vraća `/work` s istim filterom (P1.WORK.02) | Astro router bi Nazad između filtera iste stranice obradio kao novu stranicu (fetch, swap, čestični prelaz), a njegov popstate listener u Chromiumu ide prvi; Zijadov izbor |
