# Keyword mapa: postojeće stranice (P2.SEO.02)

> Datum: 2026-12-21 · Vlasnik: SEO traka · Odobrava: Zijad
> Izvor istine za kod je `src/data/keyword-map.ts` (unit test `tests/unit/data/keyword-map.test.ts` ruši build ako se ista ključna riječ nađe na dvije stranice). Ovaj dokument objašnjava odluke. Ključne riječi za 6 usluga dolaze iz [keywords.md](keywords.md) §3.
> Volumeni i težina nisu dostupni (nema Ahrefs/Keyword Planner pristupa), pa ih ovdje nema; vidi keywords.md §1.

## 1. Pravilo

Jedna ključna riječ = jedna stranica. Svaka stranica ima 1 primarnu i do 5 sekundarnih. Case studyji i blog ne ciljaju primarne riječi usluga, nego upite o industriji i tipu proizvoda, i linkuju prema usluzi (plan linkova: P2.SEO.04).

## 2. Mapa

| Stranica | Status | Primarna | Sekundarne |
|---|---|---|---|
| `/` | postoji | `full-stack developer` | `hire freelance web app developer`, `Zijad Lejlić` |
| `/about` | postoji | `web developer from Bosnia and Herzegovina` | `remote web developer in CET timezone` |
| `/work` | postoji | `web development case studies` | `web developer portfolio`, `website case studies` |
| `/work/avicena` | nacrt (`draft: true`, P1.WORK.09) | `dental clinic management software` | `clinic management software developer`, `patient records web app`, `dental clinic website`, `PZU Avicena` |
| `/work/aps-aluminium` | postoji | `aluminum manufacturer website` | `PVC windows and doors company website`, `fence and gate manufacturer website`, `APS Aluminium` |
| `/work/promax-home` | postoji | `chair manufacturer website` | `website with product catalog`, `Webflow product catalog website`, `Promax Home` |
| `/work/aligner` | postoji | `clear aligner website` | `clear aligner landing page`, `orthodontic landing page design`, `Avicena Aligner` |
| `/work/karamujic-petrol` | postoji | `gas station management software` | `fuel station management system`, `fuel stock and debt tracking software`, `Karamujić Petrol` |
| `/work/limont` | postoji | `sheet metal company website` | `invoicing system for small business`, `delivery note and invoice PDF generator`, `Limont` |
| `/work/kp-bau` | postoji | `construction company management software` | `construction company website`, `fleet and material stock tracking app`, `KP Bau` |
| `/work/rezervacija` | nema stranice (P1.WORK.*), rezervisano | `salon booking web app` | `salon appointment booking platform`, `web version of a mobile booking app`, `Rezervacija` |
| `/blog` | postoji | `web development blog` | `custom web software costs`, `booking system development` |
| `/lab` | postoji | `WebGL experiments` | `interactive WebGL demos` |
| `/lab/face-scan-explained` | postoji | `face scan to point cloud` | `three.js point cloud shader`, `Polycam scan to WebGL` |
| `/contact` | postoji | `book a call with Zijad Lejlić` | `web developer consultation call` |
| `/services/*` (6) | web-app-development, website-development i seo postoje; ostale 3 rezervisane (P2.SRV.*) | vidi keywords.md §3 | vidi keywords.md §3 |

Bez ključnih riječi: `/privacy`, `/impressum`, `/terms`, `/404` (pravne i tehničke stranice, ne ciljaju upite).

## 3. Sudari koje je mapa našla i kako su riješeni

1. **Home i web-app usluga.** Home cilja `hire freelance web app developer` (prd.md §7.1), a keywords.md §3.1 je imao `freelance web app developer` i `full-stack developer for hire`: ista namjera na dvije stranice. Riješeno na strani usluge (kako je keywords.md §4 i predvidio): obje riječi su izbačene iz `/services/web-app-development`, a umjesto njih je `web app development for startups`. Home ostaje kako piše u prd.md.
2. **Dva case studyja i riječ "company website".** Oba su imala `company website` i `Webflow website`, pa su se takmičila međusobno i s uslugom website-development. Sad svaki cilja svoju industriju (aluminij i PVC, stolice), a opće riječi su izbačene. Ime klijenta je navigacijski upit i pripada samo svom case studyju.
3. **Naslovi bez ključne riječi.** `Work`, `Blog` i `Lab` su u naslovu imali samo naziv sekcije (AGENTS.md §8 traži primarnu riječ). Dodane su.
4. **Case studyji i usluga website-development.** Primarna riječ usluge (`freelance web developer`) nije ni na jednom case studyju, a title oba case studyja sadrži "Website", ali uz industriju.

## 4. Promjene title i description

| Stranica | Title prije | Title poslije | Description |
|---|---|---|---|
| `/work` | `Work: Projects and Case Studies — Zijad Lejlić` | `Web Development Case Studies and Projects — Zijad Lejlić` | nepromijenjen |
| `/work/aps-aluminium` | `APS Aluminium: Company Website Case Study` | `APS Aluminium: Aluminum Manufacturer Website` | nov: izbačena fraza "company website" (kanibalizacija), dodani galerija i forma za upit, iz sažetka case studyja |
| `/work/promax-home` | `Promax Home: company website and chair catalog` | `Promax Home: Chair Manufacturer Website and Catalog` | nepromijenjen |
| `/blog` (i tag stranice) | `Blog: Insights — Zijad Lejlić` | `Web Development Blog: Insights — Zijad Lejlić` | nepromijenjen |
| `/lab` | `Lab: Experiments — Zijad Lejlić` | `Lab: WebGL Experiments — Zijad Lejlić` | nepromijenjen |

Ostaju kako jesu (odobreni copy ili već bez sudara): Home (title i description varijanta B), Contact, Privacy, Terms, `/lab/face-scan-explained`. Svi title ≤ 60 i description 140–160 znakova (provjerava `assertMeta` i Zod shema pri buildu).

## 5. Za Zijada (odluke)

- ❓ **Home:** da li ostaje `hire freelance web app developer` (prd.md §7.1)? Preporuka: da; sudar je riješen na strani usluge.
- ❓ **About:** stranica postoji od P1.ABOUT.02, a odobreni H1 i description sadrže "web developer from Bosnia and Herzegovina". Da li iko to traži, još nije provjereno u alatu.
- TODO(verify): sve nove riječi provjeriti u Ahrefsu ili Keyword Planneru čim bude pristupa (isto kao keywords.md §5).

## 6. Proširenje BS konverzijskih stranica (P6.REF.36)

Prijedlog ključnih riječi prema namjeri upita, bez izmišljenih volumena,
pozicija ili podataka iz Search Consolea. Engleski URL i njegova BS verzija
ostaju isti entitet u hreflang paru, ali ciljaju upite na svom jeziku.

| BS ruta | Primarni upit | Sekundarni upiti | Namjera / sljedeći korak |
|---|---|---|---|
| /bs/about | full-stack programer iz Bosne i Hercegovine | web programer Brčko, Zijad Lejlić programer | upoznavanje / Kontakt |
| /bs/process | proces izrade web projekta | faze razvoja web aplikacije, saradnja s programerom | povjerenje / Kontakt |
| /bs/estimate | kalkulator cijene web projekta | cijena izrade web stranice, procjena cijene web aplikacije | procjena / Kontakt |
| /bs/services/web-app-development | izrada web aplikacija po mjeri | poslovne web aplikacije, razvoj MVP aplikacija | usluga / Procjena |
| /bs/services/website-development | izrada web stranica za firme | web dizajn po mjeri, poslovne web stranice | usluga / Procjena |
| /bs/services/promo-videos | izrada promo videa | promotivni video za firme, video za društvene mreže | usluga / Procjena |
| /bs/services/educational-videos | izrada edukativnih videa | animirani edukativni video, video obuka zaposlenih | usluga / Procjena |
| /bs/services/seo | tehnički SEO | SEO audit web stranice, optimizacija Core Web Vitals | usluga / Kontakt |

Home ostaje lični brend; Services je pregled ponude; stranice usluga
odgovaraju na konkretnu namjeru. Estimate cilja procjenu cijene, ne opću ponudu
izrade. Case studyji zadržavaju upite vezane za industriju i poslovni problem.
Volumen i stvarne pozicije provjeriti tek kada Zijad omogući pristup
Search Consoleu / Keyword Planneru.

**Blog:** zadržati odobreni kalendar januar–juni 2027 iz
[blog-calendar.md](blog-calendar.md). Prvi prioriteti su Avicena, cijena web
aplikacije i rezervacije; svaki članak povezuje stvarni case study i relevantnu
uslugu. Blog ostaje EN prema ADR-036; BS stranice označavaju poveznice na
engleske članke. Ne objavljivati sadržaj ni slati IndexNow ping u ovom tasku.
