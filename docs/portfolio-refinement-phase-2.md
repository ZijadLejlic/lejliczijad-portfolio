# Portfolio refinement — Phase 2 (Task 21–42)

**Datum:** 2027-01-01 · **Status:** prijedlog za odobrenje, bez implementacije.

Plan je zasnovan na Zijadovom spisku taskova i lokalnom stanju repoa nakon faze 5.
Brojevi taskova su zadržani radi lakšeg otvaranja zasebnih sesija. Nakon odobrenja
treba ih evidentirati u `prd.md` s odgovarajućim ID-jevima i zavisnostima.

## Preporučeni redoslijed i modeli

Težina i effort su procjene, ne izmjerene vrijednosti. Astra je rezervisana za
najteže sistemske zahvate. Sol High pokriva zahtjevnije, ali izolovane funkcionalnosti.

| Red | Task | Težina | Model | Effort | Prioritet | Napomena |
|---:|---|---:|---|---|---|---|
| 1 | 21 — Work multi-category filters | 3/10 | Sol | Medium | High | Čeka odobrenje pravila |
| 2 | 22 — WebGL performance optimization | 10/10 | Astra 6.3 | High | Critical | Prvo baseline |
| 3 | 23 — Selected Work particle animation | 9/10 | Astra 6.3 | High | Critical | Nakon 22 |
| 4 | 24 — Mobile hero refinement | 6/10 | Sol | High | High | Dorada postojeće izvedbe |
| 5 | 25 — Client orbit optimization | 8/10 | Sol | High | High | Prvo izbor varijante |
| 6 | 26 — Global motion & transitions | 9/10 | Astra 6.3 | High | High | Nakon 22–25 |
| 7 | 28 — Project results & social proof | 5/10 | Sol | Medium | High | Samo potvrđene brojke |
| 8 | 29 — Services visual refinement | 6/10 | Sol | High | Medium | Dorada, ne redizajn od nule |
| 9 | 30 — Case study gallery | 6/10 | Sol | High | Medium | Proširiti postojeću galeriju |
| 10 | 31 — CTA & conversion | 5/10 | Sol | High | High | Bez izmjena servera |
| 11 | 32 — Particle face storytelling | 4/10 | Sol | Medium | Medium | Postojeći Lab eksperiment |
| 12 | 33 — Personal branding & recruiter UX | 4/10 | Sol | Medium | Medium | CV tek kad bude dostavljen |
| 13 | 36 — SEO & localization | 7/10 | Sol | High | Medium | Najprije odobrenje proširenja ADR-034 |
| 14 | 34 — About me video | 7/10 | Sol | High | High | Video potreban za završetak |
| 15 | 35 — Video testimonials | 8/10 | Sol | High | High | Video izjave i saglasnosti |
| 16 | 37 — Analytics & conversion tracking | 5/10 | Sol | High | Medium | Nakon video/CTA integracija |
| 17 | 27 — Lighthouse & Core Web Vitals | 9/10 | Astra 6.3 | High | Critical | Nakon svih izmjena |
| 18 | 38 — Final independent audit | 10/10 | Astra 6.3 | High | Critical | Nova sesija; prvo izvještaj |

### Rezime

- **Astra 6.3 High — 5 taskova:** 22, 23, 26, 27, 38.
- **Sol High — 9 taskova:** 24, 25, 29, 30, 31, 34, 35, 36, 37.
- **Sol Medium — 4 taska:** 21, 28, 32, 33.
- Ukupno 18 obaveznih taskova; 4 opcionalna su na kraju.
- Ako Sol dođe do problema u zajedničkom WebGL pipelineu (npr. 25, 34 ili 35), ne
  raditi naslijepo: izolovati problem i tek tada po potrebi uključiti Astru.

## Pravila za cijelu fazu

- Zadržati identitet, boje, fontove, arhitekturu i postojeće URL-ove. Bez novih
  dependencyja ili dekorativnih animacija bez opravdanja i potrebnog odobrenja.
- Sačuvati EN/BS, accessibility, reduced motion, `?fx=off` i funkcionalnost bez JS-a.
- Prvo dokazati problem, zatim doraditi samo ono što još nedostaje. Ne ponavljati
  već realizovane taskove iz faza 4 i 5.
- Veće vizuelne izmjene: 2–3 varijante i Zijadov izbor prije implementacije.
- Planirana jedna zajednička grana za fazu, od svježeg maina; svaki task zasebna
  sesija i vlastiti commitovi. Potrebno potvrditi da zbirna grana vrijedi i za
  temeljne taskove, jer AGENTS.md §3.2 inače za njih traži zaseban PR.
- Ciljane provjere po tasku prema AGENTS.md §3.1; kompletan CI/E2E na kraju.
  Bez stvarnog slanja kontakt formi, rezervacija i produkcijskog deploya.
- Taskovi s nedostajućim materijalom mogu se pripremiti, ali nisu završeni dok
  materijal i sve provjere nisu dostupni.

## A — Performance, UX i animacije

### Task 21 — Work multi-category filters
**Sol / Medium · 3/10 · High**

- Projekat može pripadati više kategorija, izvedenih iz postojećih podataka.
- Kombinovani projekti u Websites i Web apps; Videos ostaje zaseban.
- Sačuvati URL filter, FLIP animacije, Back/Forward i EN/BS; ažurirati brojače i testove.
- Ciljani brojevi iz Zijadovog prijedloga: All 8 jedinstvenih projekata + video;
  Websites 8, Web apps 5, Videos 10. Prvo verificirati ih iz sadržaja.

**Odluka prije rada:** P4.REF.06 je završen prema ranijem pravilu (Websites samo
ako je website glavni dio projekta). Potvrditi da novo pravilo zamjenjuje staro;
ne mijenjati postojeće kategorije prije odobrenja.

### Task 22 — WebGL performance optimization
**Astra 6.3 / High · 10/10 · Critical · Temeljno**

- Početni profil CPU/GPU, FPS, memorije i render pipelinea po sekcijama i tierovima.
- Optimizovati particle count, DPR, adaptive quality, idle rendering, vidljivost
  sekcija i background tab; provjeriti potrebu za 35.000 čestica na mobilnom medium tieru.
- Izmjeriti korist od zasebnih face modela po tierovima i optimizacije Three.js chunka.
- Provjeriti disposal svih GPU resursa, navigaciju, context loss/recovery i lifecycle.
- Testirati high/medium/low/static, reduced motion, FX off; ponoviti test memorije.
- **Gotovo kad:** dokumentovan je before/after na uporedivim profilima, bez vizuelne
  regresije i unutar postojećih budžeta. Prvo izvještaj, pa odobrenje većih izmjena.
  Sačuvati rezultate i za Task 27.

### Task 23 — Selected Work particle animation refinement
**Astra 6.3 / High · 9/10 · Critical · Temeljno**

- Nadograditi postojeći P4.REF.10 i P5.UP.02; analizirati formiranje screenshotova.
- Spriječiti praznu sliku, particle šum, nestajanje pri brzom/reverznom skrolu,
  hoveru, keyboard fokusu, View work kliku i povratku iz case studyja.
- Mobilni screenshot vidljiv i dok se animira; zaštita pri sporom učitavanju i
  fallback bez WebGL-a. Razmotriti particle efekat oko rubova.
- Predložena trajanja: reveal 300–450 ms; hover 250–350 ms. Izmjeriti i prilagoditi.
- **Gotovo kad:** screenshot odmah prepoznatljiv i čitljiv; stabilan i bez WebGL-a.

### Task 24 — Mobile hero refinement
**Sol / High · 6/10 · High**

- Provjeriti postojeći P5.UP.01 i P5.UP.18 prije izmjena; sačuvati desktop izgled.
- Doraditi odnos lica i teksta, tipografiju, visinu, razmake i CTA; safe-area,
  dynamic viewport i Safari adresna traka; portrait/landscape i EN/BS prelomi.
- Provjera: 320×568, 360×800, 375×667, 390×844, 393×852, 430×932,
  768×1024, 1024×768. Dodatno provjeriti ranije ciljane male visine.
- **Gotovo kad:** lice, poruka i CTA dostupni bez nepotrebnog skrolanja, nema overflowa.
  Ako zahvat dira FX, provjera je Temeljno; samo responsive CSS je Lako.

### Task 25 — Client orbit optimization
**Sol / High · 8/10 · High**

- Doraditi P4.REF.14: visina sekcije, razmak i vidljivost manjih logotipa.
- Zadržati desktop orbitu te pauzu na hover/focus; dodati ručnu pauzu i
  offscreen pauzu gdje nedostaje; spriječiti ometanje logotipa česticama.
- Mobilne varijante: A) kompaktnija orbita; B) grid 4×2 sa suptilnim revealom.
- **Gotovo kad:** ranije se dolazi do prvog projekta; logotipi su čitljivi i
  pristupačni. Zijad bira varijantu; veći FX zahvat eventualno Astra i Temeljno.

### Task 26 — Global motion & transitions polish
**Astra 6.3 / High · 9/10 · High · Temeljno**

- Pregled easing/duration, Lenis, GSAP/ScrollTrigger, scroll restoration,
  page transitions i interakcija hover/focus; spriječiti duple inicijalizacije.
- Testirati brzo skrolanje u oba smjera, sadržaj koji ostaje vidljiv, cleanup,
  prelaze sekcija i reduced motion.
- Provjeriti Process korake na desktopu (bez preskakanja); sačuvati odobreni
  mobilni accordion iz P5.UP.04.
- **Gotovo kad:** fluidne tranzicije bez praznog sadržaja, duplih listenera i
  regresija. Shared-element tranzicije ostaju opcionalni Task 40.

### Task 27 — Lighthouse & Core Web Vitals optimization
**Astra 6.3 / High · 9/10 · Critical · Temeljno**

- Koristiti početna mjerenja iz 22, uz Lighthouse baseline prije optimizacije.
- Production build: LCP, TBT, Speed Index, CLS, INP gdje se može mjeriti,
  long tasks, JS execution, CSS recalculation/layout thrashing.
- Pregled fontova/preloada/fetchpriority, slika, caching, unused JS/CSS, lazy
  loading i odgođenih third-party skripti.
- Najmanje tri mjerenja po varijanti, medijan, ista oprema i profil; prije/poslije.
- **Gotovo kad:** očuvani važeći Lighthouse CI i budžeti iz tech.md §14, bez
  žrtvovanja particle identiteta. Težiti desktop i mobile ≥95 Performance, te
  100 Accessibility/Best Practices/SEO. Cilj 100 nije garancija.
- Izvorni prijedlog navodi mobile Performance 85+, ali važeći PRD i CI traže
  95+. Ne smanjivati limite ili testove; konačni cilj potvrditi sa Zijadom.

## B — Dizajn, sadržaj i konverzije

### Task 28 — Project results & social proof
**Sol / Medium · 5/10 · High**

- Nadograditi P5.UP.23: istaknuti brojke i poslovni rezultat na Home i case
  studyjima, posebno Limont; razlikovati web/app rezultate.
- Po potrebi napraviti varijante redoslijeda projekata i suptilnog count-upa.
- Potvrđeno u PRD-u: Karamujić Petrol ~50 sati sedmično i Limont 24 zahtjeva za
  ponudu. Avicena ~50 upita/3 mjeseca iz novog prijedloga mora se ponovo potvrditi
  jer P5.UP.23 kaže da ostali projekti ostaju bez brojke.
- **Gotovo kad:** samo potvrđene činjenice, čitljive na mobilnom i desktopu.

### Task 29 — Services visual refinement
**Sol / High · 6/10 · Medium**

- Zadržati dvije glavne usluge i dodatne usluge iz P5.UP.07.
- Ukloniti ponavljanje screenshotova; koristiti različite stvarne primjere;
  popraviti kartice, početne cijene, hover i razmake, mobile i particle simbol.
- Koristiti aktuelnu odobrenu cjenovnu politiku iz ADR-033, ne mijenjati cijene.
- **Gotovo kad:** glavne usluge lako razlikovati i razumjeti. Interaktivne
  demonstracije fakture, termina, zaliha ili izvještaja izdvojiti u Task 39.

### Task 30 — Case study gallery improvement
**Sol / High · 6/10 · Medium**

- Proširiti P4.REF.12 i postojeći pregled slika: cijela slika, zoom/pinch,
  swipe, prethodna/sljedeća, indikator slike i lazy loading.
- Sačuvati Escape, keyboard navigation i vraćanje fokusa; zaključati skrol
  pozadine dok je galerija otvorena.
- **Gotovo kad:** galerija upotrebljiva na desktopu, tabletu i telefonu i
  zatvaranje vraća fokus bez gubitka pozicije.

### Task 31 — CTA & conversion optimization
**Sol / High · 5/10 · High**

- Prvo 3 varijante završnog CTA, jasna razlika poziva 15 i 45 minuta.
- Zadržati P5.UP.03 (jedan klik do 15-min kalendara, Contact bez JS-a),
  diskretnu poruku, konzistentne CTA i postojeće CTA iz case studyja.
- Provjeriti budžetsko polje, Estimate → Contact prijenos rezultata,
  error/success stanja i booking na mobilnom.
- **Gotovo kad:** svi konverzijski putevi rade bez stvarne rezervacije ili
  slanja. Serverska validacija/sigurnost isključivo zaseban task.

### Task 32 — Particle face storytelling
**Sol / Medium · 4/10 · Medium**

- Iskoristiti `/lab/face-scan-explained` (P2.PAGES.09); diskretan link
  i tooltip „How I built this“, povezivanje s Aboutom i tehnologijama.
- Provjeriti hover, touch i tastaturu; ne odvlačiti pažnju od glavnog CTA.
- **Gotovo kad:** tehnički eksperiment lako otkriti, bez ometanja heroja.

### Task 33 — Personal branding & recruiter experience
**Sol / Medium · 4/10 · Medium**

- Zadržati novu fotografiju iz P5.UP.24 i postojeću About strukturu.
- Istaknuti CV (kad bude dostavljen), GitHub, LinkedIn, iskustvo, stack,
  samostalnu odgovornost, stvarne sisteme i tehničke odluke case studyja.
- **Gotovo kad:** recruiter brzo razumije uloge i kompetencije, bez novih
  neprovjerenih tvrdnji; nedostajući CV ostaje označen kao content-pending.

## C — Video, SEO, analytics i završna provjera

### Task 34 — About me video integration
**Sol / High · 7/10 · High · Temeljno ako dira FX**

- Pripremiti 2 vizuelne varijante; nakon odobrenja Home About karticu zamijeniti
  video sekcijom sa posterom, play, trajanjem, fullscreenom, EN/BS titlovima i
  transkriptom. Zadržati zasebnu About stranicu.
- Koristiti postojeću video infrastrukturu, učitavanje tek na klik; pauzirati
  pozadinski FX pri reprodukciji, vratiti ga nakon zatvaranja.
- Provjeriti tastaturu, mobilni player, focus management i CLS.
- Predloženo trajanje 35–45 s. **Čeka video i titlove**; do tada ostaje
  funkcionalna kartica. Potvrditi proširenje ADR-034 ako video ide na /bs.

### Task 35 — Video testimonials integration
**Sol / High · 8/10 · High**

- 2–3 vizuelne varijante za kombinovane tekstualne i video izjave.
- Koristiti postojeće video i carousel komponente; stvarni thumbnailovi,
  ime/funkcija/kompanija, trajanje, EN/BS titlovi i link na projekat.
- Bez autoplay i zahtjeva prije klika; jedan video istovremeno, zaustaviti
  zatvaranjem i promjenom kartice; provjeriti swipe, focus i tastaturu.
- Sačuvati doslovne tekstualne izjave. Predloženi klijenti: Avicena,
  Karamujić Petrol, Limont; 20–35 s po videu. **Čeka snimke i saglasnosti.**

### Task 36 — SEO expansion & localization
**Sol / High · 7/10 · Medium · Temeljno za nove stranice**

- Proširiti /bs na Estimate i glavne detaljne stranice usluga; razmotriti
  About i Process. Sačuvati engleski izvor, slugove, EN fallback i x-default.
- Provjeriti canonical/hreflang, sitemap, robots, interne linkove, OG,
  Person/VideoObject/SoftwareApplication structured data i plan ključnih riječi.
- Pripremiti blog strategiju; provjeriti indeksaciju samo ako je pristup dostupan.
- **Odluka prije rada:** ADR-034 trenutno ograničava BS stranice; odobriti
  proširenje i evidentirati odluku. Ne objavljivati blog članke bez odobrenja.
- **Gotovo kad:** ključni konverzijski put u oba jezika i validiran SEO.

### Task 37 — Analytics & conversion tracking
**Sol / High · 5/10 · Medium**

- Nadograditi P5.UP.21 i postojeći Umami funnel (project_open → cal_booking_opened).
- Inventar postojećih eventa, provjeriti deduplikaciju i client-side navigaciju.
- Pratiti otvaranje projekta, video play/completion, estimate start/complete/
  contact click, testimonial play, otvaranje kalendara, uspješan kontakt,
  CV/GitHub/LinkedIn klikove; ponovo koristiti postojeće nazive gdje postoje.
- Booking completion samo ako postoji pouzdan signal. Bez PII, bez stvarnog
  slanja forme ili rezervacije. Dokumentovati događaje i privacy usklađenost.
- **Gotovo kad:** početak i završetak konverzije jasno odvojeni, bez dupliranja.

### Task 38 — Final independent audit
**Astra 6.3 / High · 10/10 · Critical · Temeljno**

- Nova nezavisna sesija; **prvo izvještaj bez izmjena koda**.
- Perspektive klijenta, recruitera, UI/UX i senior frontend developera.
- Desktop, tablet, mobile; Chrome, Firefox, Safari, fizički iPhone/Android ako
  dostupni; accessibility, keyboard, screen reader, reduced motion, overflow.
- Lighthouse/CWV, FX FPS, memorija i dugotrajno korištenje, svi tierovi,
  animacije i fallback bez JS-a/WebGL-a.
- EN/BS, linkovi, metadata, JSON-LD, Estimate, kontakt, booking, video, analytics.
- Kompletan CI i E2E suite nakon završetka faze; bez stvarnih kontakt upita.
- Nalaze klasifikovati: Critical, High, Medium, Low, Optional. Za svaki lokacija,
  reprodukcija, uticaj, rješenje, težina i prioritet; jasno izdvojiti
  neizvršene provjere. Fixevi se rade u zasebnim taskovima.

## D — Opcionalno (tek nakon odobrenja)

| Task | Težina | Model | Effort | Preporuka |
|---|---:|---|---|---|
| 39 — Interactive business application demo | 9/10 | Astra 6.3 | High | Najveća potencijalna demonstracijska vrijednost |
| 40 — Shared-element page transitions | 9/10 | Astra 6.3 | High | Samo ako ne ugrožava performanse |
| 41 — Interactive before & after | 7/10 | Sol | High | Tek uz potvrđene procese i brojke |
| 42 — Portfolio microinteractions | 6/10 | Sol | Medium | Najniži prioritet |

- **39:** sintetički podaci, bez autentifikacije; demo faktura, termin, zalihe,
  izvještaji, izolovano stanje i reset; lazy load.
- **40:** Work → Case Study animirani screenshot, Astro ClientRouter i FX
  kompatibilnost, Back/Forward, scroll restoration, reduced motion i fallback.
- **41:** pregled procesa prije/poslije, broj koraka i potvrđene uštede; case
  study integracija, responsive i a11y.
- **42:** magnetic buttons, hover, active stanja, ikonice, loading i success,
  eventualno cursor; suptilnost i bez regresije performansi.

Ako se opcionalni taskovi odobre, realizovati ih prije Taska 27 i 38.
