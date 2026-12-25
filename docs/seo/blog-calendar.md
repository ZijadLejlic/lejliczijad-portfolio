# Blog kalendar: januar – juni 2027 (P2.SEO.05)

> Datum: 2026-12-25 · Vlasnik: SEO traka · Odobrava: Zijad · Status: **odobren** (Zijad, 2026-12-25)
> Ritam: 2 članka mjesečno (prd.md §7.8: 1–2). Izvršava se kroz P2.BLOG.05–07 i P4.01.

## 1. Pravila

- Jedan članak = jedna primarna ključna riječ. Nijedna ne ponavlja primarnu ni sekundarnu riječ iz [keywords.md](keywords.md) §3 i [keyword-map.md](keyword-map.md).
- Članak cilja informativni upit, a linkuje na stranicu usluge koja cilja komercijalni (keywords.md §4).
- **Nema volumena ni težine.** Alati za keyword podatke nisu bili dostupni. Upiti su izbor po namjeri i temi, uz uzorak SERP-a (§4), ne po izmjerenom prometu.
- Činjenice o projektima dolaze samo iz objavljenih case studyja i `content/intake/*`. Šta još nemamo, stoji u koloni "Treba od Zijada".
- Naslovi su radni. Tri naslova iz prd.md (P2.BLOG.05–07) su zadržana.

## 2. Kalendar

CTA: **Call** = Book a call (`/contact`), **Guide** = `/guide/web-app-cost`.

| # | Objava | Radni naslov (EN) | Primarna ključna riječ | Namjera | CTA | Linkuje na |
|---|---|---|---|---|---|---|
| 1 | jan 2027 (1.) | How I Digitized a Polyclinic: Building Avicena | `digitizing a dental clinic` | I | Call | `/work/avicena`, web-app-development |
| 2 | jan 2027 (2.) | How Much Does a Custom Web App Cost in 2027? | `how much does a custom web app cost` | I/C | Guide | web-app-development, `/work/avicena` |
| 3 | feb 2027 (1.) | Building a Booking System That Actually Gets Used | `how to build a booking system people use` | I | Call | `/work/rezervacija`, web-app-development |
| 4 | feb 2027 (2.) | 7 Signs Your Business Has Outgrown Spreadsheets | `replace spreadsheets with a web app` | I/C | Guide | web-app-development, `/work/kp-bau` |
| 5 | mar 2027 (1.) | Who Sees What: Designing Roles and Permissions for a Business App | `role based access control in a web app` | I | Call | `/work/avicena`, web-app-development |
| 6 | mar 2027 (2.) | Freelancer, Agency or In-House: Who Should Build Your Web App? | `freelancer vs agency for web app` | C | Guide | web-app-development, `/process` |
| 7 | apr 2027 (1.) | How to Write a Project Brief a Developer Can Price | `web app project brief template` | I | Guide | `/process`, web-app-development |
| 8 | apr 2027 (2.) | Core Web Vitals for Business Owners: What to Fix First | `how to improve Core Web Vitals` | I | Call | seo, website-development |
| 9 | maj 2027 (1.) | What a Manufacturer's Website Needs to Bring Inquiries | `what should a manufacturer website include` | I/C | Call | `/work/aps-aluminium`, `/work/promax-home`, website-development |
| 10 | maj 2027 (2.) | Adding AI to an App You Already Have: Where It Helps and Where It Does Not | `how to add AI to an existing application` | I/C | Call | ai-integration |
| 11 | jun 2027 (1.) | What It Costs to Run a Web App After Launch | `web app maintenance costs` | I/C | Guide | web-app-development |
| 12 | jun 2027 (2.) | From Delivery Note to Invoice: Automating Small Business Paperwork | `how to automate invoices and delivery notes` | I | Call | `/work/limont`, web-app-development |

## 3. Šta svaki članak treba

| # | Izvor | Zavisi od | Treba od Zijada |
|---|---|---|---|
| 1 | objavljen case study Avicena | ništa | priča iz prve ruke: kako je krenulo, šta je pošlo krivo |
| 2 | odobren vodič (P2.LEAD.01) | Guide link tek od P2.LEAD.03 | ništa novo |
| 3 | `rezervacija-questionnaire.md` | case study Rezervacija | činjenice iz bilješki: ime salona, da li se sistem koristi. Bez toga se "gets used" ne smije tvrditi |
| 4 | `kp-bau-notes.md` | case study KP Bau | potvrdu šta je papir i Excel zamijenio |
| 5 | Avicena case study, "shared records, private details" | ništa | ništa novo |
| 6 | vodič, strana 11 | ništa | da li iko drugi pomaže na projektima (da tekst bude tačan) |
| 7 | vodič, strana 15 | ništa | ništa novo |
| 8 | sam ovaj sajt (izmjereno) | stranica usluge SEO (P2.SRV.07) | ništa novo; brojke se mjere pri pisanju |
| 9 | APS Aluminium i Promax Home case studyji | ništa | šta su klijenti tražili od sajta |
| 10 | nacrt usluge AI integration | stranica usluge (P2.SRV.08) | stvarni primjer AI funkcije, ako postoji; inače članak bez tvrdnji o iskustvu |
| 11 | vodič, strana 9 | ništa | ništa novo |
| 12 | `limont-notes.md` | case study Limont | potvrdu da se sistem za fakture koristi |

Linkovi na stranice koje još ne postoje (`/work/rezervacija`, `/work/kp-bau`, `/work/limont`, neke usluge) dodaju se kad stranica izađe. Članak se ne objavljuje s mrtvim linkom. Ako case study kasni, članak mijenja mjesto s kasnijim koji je spreman (npr. 3 ↔ 6, 4 ↔ 7).

## 4. Šta je viđeno u SERP-u (2026-12-25, US)

Šest upita, uzorak za teme 1–6; teme 7–12 nisu provjeravane.

- **Cijena web appa:** vodiči agencija s rasponima u USD, uglavnom višim od raspona iz našeg vodiča. Kut: stvarne cijene jedne osobe, u EUR.
- **Softver za ordinacije, spreadsheets, freelancer vs agencija:** uglavnom tekstovi firmi koje prodaju izradu. Kut: jedan stvaran projekat, uključujući šta je namjerno izostavljeno.
- **Booking u salonima:** tekstovi prodavaca booking softvera. Kut: iz ugla onoga ko gradi.
- **Supabase RLS / role:** prvu stranicu drži zvanična dokumentacija. Zato tema 5 cilja odluke o dozvolama, ne Supabase tutorijal.

## 5. Otvoreno

- TODO(verify): sve primarne riječi provjeriti u Ahrefsu ili Keyword Planneru čim bude pristupa (kao keywords.md §5).
- Poslije 3 mjeseca objava pogledati Search Console i prema tome prilagoditi teme 7–12.
