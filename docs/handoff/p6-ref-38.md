# P6.REF.38 — Nezavisni audit portfolija

**2. januar 2027. · Preporuka je odgoditi merge.** Prvo riješiti pogrešnu potvrdu slanja i gubitak odabira pri promjeni jezika. Zatim provjeriti tačnu verziju koja ide u PR na stvarnom Workeru i u browserima. Nema potvrđenog Critical nalaza u izvršenim provjerama. Procjena je djelimična jer nema rezultata izvođenja u browseru.

Pregledana je grana `chore/batch-refinement-phase-2` na `0e4ac81` s lokalnim izmjenama zatečenim prije audita. Uključena su i 64 izmijenjena i 20 novih nepraćenih fajlova. Audit nije mijenjao aplikaciju, testove ni vizuelne baselineove. Nije bilo slanja poruka, rezervacija, objave ni pristupa privatnom cjenovniku.

## Nalazi po prioritetu

Težina označava procijenjeni napor popravke od 1 do 10. P1 je za provjeru ili odluku prije mergea, P2 za narednu doradu, P3 po izboru. Svaka izmjena ide u zaseban task.

| ID | Ozbiljnost | Prioritet | Težina | Nalaz | Dokaz |
|---|---|---|---|---|---|
| A1 | High | P1 | 5 | Potvrda slanja prve procjene vidi se uz novu | Reprodukovano u kontroleru na EN i BS |
| A2 | Medium | P1 | 4 | Promjena jezika vraća kalkulator na početak i uklanja Work filter | Generisani linkovi i stvarni parseri |
| A3 | Medium | P1 | 4 | Nove BS rute nemaju istu provjeru pristupačnosti i preljeva kao osnovne stranice | Popisi ruta u testovima |
| A4 | Medium | P1 | 3 | Vizuelne reference prethode izmjenama Home i About | Git diff, rezultat vizuelnog testa nepoznat |
| A5 | Medium | P2 | 4 | Posjetilac mora ponoviti podatke iz procjene pri prelasku na kontakt | HTML i kod, UX preporuka |
| A6 | Low | P2 | 2 | Ime se dvaput pojavljuje u 14 OG opisa | Generisani HTML i pregled jedne BS kartice |
| A7 | Low | P2 | 1 | Lokalni lint obuhvata stare radne kopije | Dva pokretanja ESLinta |
| A8 | Optional | P3 | 2 | Ukloniti ponovljeni naslov i razmotriti prikaz rezultata Limonta | Tekst EN i BS početne stranice |

### A1 · Potvrda pripada pogrešnom rezultatu

**Gdje** — `src/components/sections/estimate-email-controller.ts` (110–157, 186–192) i `estimator-controller.ts` (138–148). Odgovor na zahtjev bezuslovno upisuje status i resetuje formu. U međuvremenu se `answers` može promijeniti, dok se status tokom slanja ne čisti.

**Reprodukcija** — U izolovanom testu na oba jezika pozvati `attachEstimateEmail` sa simuliranim elementima i zamjenskim `fetch` koji čeka. Prikazati A (`#type=landing&step=result`), otvoriti obrazac i pokrenuti simulirano slanje. Pozvati `update(null)` pa `update(B)` za `#type=web-app&roles=3&step=result`. Tek tada vratiti simulirani HTTP 200 sa `{"ok":true}`. Oba dodatna testa padaju na očekivanju da B nema status uspjeha. Zabilježeno je `sent landing / current web-app / visible true / status success`. Nije kontaktiran endpoint.

**Uticaj i popravka** — Korisnik može očekivati drugu procjenu u inboxu iako je zahtjev sadržao prvu. Vezati odgovor za verziju procjene pri slanju. Zakašnjeli odgovor smije završiti stanje zauzetosti, ali ne smije resetovati novu formu, prebaciti fokus ili prikazati poruku uz drugi rezultat. Sačuvati tačno jedno brojanje prihvaćenog zahtjeva. Dodati regresijske testove za uspjeh i grešku nakon promjene rezultata i kontrolni slučaj bez promjene. Potvrditi i kroz Playwright s odgođenim odgovorom.

### A2 · Prebacivanje jezika gubi stanje

**Gdje** — `src/components/layout/LanguageSwitch.astro` (28), `src/lib/i18n.ts` (`switchPath`), `src/components/sections/estimator.ts` i `work-filter.ts`.

**Reprodukcija** — Na `/estimate#type=web-app&roles=3&step=features` odabrati BS. Sva tri generisana linka vode na `/bs/estimate`. Parser vraća korak `type`. Na `/work?type=video` odredište je `/bs/work`, a parser vraća `all`. Isto vrijedi u obrnutom smjeru. Provjereno razrješavanjem URL-ova iz HTML-a i pozivom parsera, bez klika u browseru.

**Uticaj i popravka** — Odredišna stranica ne nasljeđuje izbor. Pri promjeni jezika prenijeti samo podržani filter i normalizovani fragment kalkulatora kroz postojeće parsere. Ne prenositi podatke kontakt forme, proizvoljne parametre niti odgovore u query string. Zadržati običan link bez JS-a. Testirati header, meni, footer i Back u oba smjera.

### A3 · Nepotpuno pokriće novih stranica

**Gdje i reprodukcija** — Uporediti `tests/e2e/expanded-bosnian.spec.ts` s popisima u `tests/a11y/axe.spec.ts` i `tests/overflow/overflow.spec.ts`. Osam novih ruta (About, Process, Estimate i pet detalja usluga) ima E2E provjeru širine dokumenta na 375, 768, 1280 i 1920 px. Nema ih u axe i detaljnom pregledu pojedinačnih elemenata, uključujući 320 px.

**Uticaj i popravka** — Preduga lokalizovana kontrola ili pogrešan pristupačni naziv mogu proći trenutne provjere. Uključiti nove rute u oba skupa i testirati otvorenu email formu, validaciju i rezultat s lažnim odgovorima. Ovo je nedostatak pokrića. Stvarno prelijevanje nije utvrđeno.

### A4 · Vizuelne reference

**Gdje i reprodukcija** — `tests/visual/pages.spec.ts` i `tests/visual/pages.spec.ts-snapshots/`. Posljednja izmjena referenci je `fd18c1c`. Komanda `git diff --stat origin/main -- tests/visual` ne pokazuje izmjene, iako su se promijenili Hero, Services, About i Work. Test koristi cijelu stranicu i toleranciju od 0,2 %.

**Uticaj i popravka** — Očekujem razlike u CI-u. Pad nije potvrđen. Pokrenuti `pnpm test:visual:docker`, pregledati razlike po širini i tek nakon odobrenja osvježiti namjerne promjene u Linux okruženju. Ne povećavati toleranciju. Dodati barem BS Estimate i primjer BS usluge.

### A5 · Procjena i kontakt

**Gdje i reprodukcija** — `src/components/sections/Estimator.astro` (227–235), `estimator.ts` (421), `src/pages/contact.astro`. Na rezultatu odabrati konsultacije od 45 minuta. Link vodi na `/contact#project-consultation` ili `/bs/contact#project-consultation`. Sidro postoji. Prenosi se izbor vrste razgovora, bez sažetka procjene. Obrazac za poruku ponovo traži vrstu projekta i budžet.

**Uticaj i popravka** — Korisnik prepisuje već odabrano. Kao zasebnu UX doradu ponuditi kopiranje lokalizovanog sažetka na izričit klik i mogućnost uređivanja prije slanja. Zadržati postojeći kontakt i kalendar bez automatskog slanja podataka. Za ovu preporuku nema mjerenja odustajanja.

### A6 · OG slika i alternativni tekst

**Gdje i reprodukcija** — `src/lib/seo/og.ts` (`ogHeadline`, `defaultOgImage`), `scripts/og/render.ts`. U 14 HTML stranica `og:image:alt` dvaput sadrži ime. To uključuje deset detalja usluga, oba About, EN FAQ i Process. Na `/bs/services/web-app-development` vrijednost je „Izrada web aplikacija po mjeri | Zijad Lejlić · Zijad Lejlić, full-stack programer“. Na generisanom PNG-u ime je i u vrhu i u naslovu.

**Uticaj i popravka** — Duži naslov se nepotrebno prelama. Funkcija uklanja sufiks s crtom, dok usluge koriste `|`. Podržati oba separatora i dodavati potpis u alt samo kada ime već nije u naslovu. Testirati i prirodne naslove poput About. Sačuvati postojeći SEO title.

### A7 · Lokalni lint

**Gdje i reprodukcija** — `eslint.config.js` (36 nadalje). `pnpm check` staje na 14 grešaka i 10 upozorenja iz ignorisanog Git foldera `.output/` s ranijim prototipovima i backupom. `pnpm exec eslint . --ignore-pattern '.output/**' --max-warnings=0` prolazi.

**Uticaj i popravka** — Lokalna zbirna komanda ne stiže do ostalih koraka. Uskladiti ESLint ignore s generisanim izlazima ili odvojiti radne kopije. Nema potrebe brisati materijale. Nije dokaz greške u čistom CI checkoutu.

### A8 · Selected Work

**Gdje i reprodukcija** — `src/components/sections/selected-work.ts`, `SelectedWork.astro` (40–55, 88–100) i `src/i18n/bs/home.ts`. Nadnaslov i H2 ponavljaju „Selected work“ odnosno „Izdvojeni radovi“. Samo dva istaknuta projekta prikazuju rezultat. Limontovih 24 zahtjeva za ponudu u približno prva dva mjeseca vidi se u case studyju.

**Uticaj i popravka** — Klijent koji skenira listu može propustiti dokaz učinka web stranice. Zadržati H2, skratiti nadnaslov i razmotriti kratku liniju rezultata uz Limont iz postojećeg izvora, bez promjene redoslijeda ili novih tvrdnji. Prvo odobriti izgled.

## Šta posjetilac može saznati

**Klijent.** Prvi ekran opisuje kome pomažeš i koje procese mijenjaš. Početne cijene od 3.000 € za aplikacije i 1.250 € za stranice daju okvir prije kalkulatora. Za oba jezika postoje različiti primjeri na Home i Services, linkovi prema odgovarajućim vrstama procjene, odvojeni razgovori od 15 i 45 minuta i opcija „Još ne znam“ za budžet. Najviše koristi sada donosi pouzdaniji prelazak između koraka A1, A2 i A5.

**Recruiter.** About vodi do iskustva, GitHuba, LinkedIna i konkretnih projekata. Avicena povezuje ulogu, poslovni problem i tehničku odluku vidljivu u sažetku zatvorenog detalja. Javna verzija CV-a, lični video i video izjave klijenata ostaju otvoren sadržaj. Njihovo odsustvo nisam računao kao kvar. Tekstualne izjave i projektni videozapisi postoje.

**UI/UX i frontend.** Statički HTML daje razumljiv redoslijed naslova i linkove bez skripti. Kontakt nudi email, kalkulator link na kontakt, galerija linkove na slike, a video ima nativnu alternativu. Kontrole galerije imaju imena, brojač koristi `aria-live`, a kontroler ima obradu strelica i čišćenje sesije. To ne potvrđuje stvarni fokus, čitljivost preko čestica, ponašanje dodira ili raspored u browseru.

## Dokazi i granice mjerenja

| Provjera | Rezultat |
|---|---|
| Lokalni repo | `pnpm lint:css`, `pnpm typecheck` (0 grešaka, 0 upozorenja, 2 hinta), `pnpm format:check`, `pnpm check:content` i `git diff --check` prolaze. Za `pnpm check` vidi A7. |
| Standardni build i testovi | `pnpm build`, `pnpm test:unit` i `pnpm test:api` blokira Cloudflare inspector s `listen EPERM 0.0.0.0:9229`. I test običnog lokalnog servera na 127.0.0.1 vraća EPERM. |
| Izolovana provjera | Privremena kopija izvora i instaliranih paketa, Node 26.13.1, preview varijable, bez Cloudflare adaptera. Samo za statički build izostavljene su serverske rute API i media. Vraćene su prije pokretanja unit testova. Bez privatnih konfiguracija i bez promjena u izvornom kodu repoa. |
| Unit u kopiji | 2.297 prošlo, 17 preskočeno, 0 palo. Dodatne probe za A1 i A2 izvedene su odvojeno. Dva namjerno postavljena regresijska testa za A1 padaju na postojećem kodu. |
| HTML i SEO | 70 generisanih HTML fajlova uključujući 21 dev primjer. Od 49 javnih stranica 47 je u sitemapu. Izostavljeni su 404 i prazan blog. HTML validacija i hijerarhija naslova prolaze. Projektna provjera JSON-LD prošla na 48 stranica. Generisano 47 OG slika. |
| Linkovi i lokalizacija | 20 EN/BS parova s recipročnim oznakama. Među 182 različita interna odredišta nisam našao nedostajući fajl, rutu ili obično sidro. Fragmenti s parametrima provjereni su odvojeno za A2. Projektni SEO crawler čitao je lokalne fajlove preko zamjenskog odgovora. Nema prijavljenih grešaka ili upozorenja. Nisu mjereni HTTP statusi, stvarni redirecti, vanjski linkovi, Git lastmod ili indeksacija. Preview očekivano koristi noindex. |
| Work i video | U oba jezika 8 projekata, 8 u Websites, 5 u Web apps i 10 videa. Svih 10 MP4 fajlova postoji. U 44 instance playera kroz sve stranice aktivni video nema početni src. Nisu potvrđeni Worker Range/206, dekodiranje, vrijeme titlova, zvuk ili stvarni mrežni zahtjevi. |
| Analitika | Pregledani delegirani klikovi, odvajanje otvaranja kalendara od potvrde, deduplikacija video događaja po ID-u, DNT i izostavljanje hash fragmenta. Unit testovi u kopiji prolaze. Konverzijski događaji nisu provjereni u produkcijskom Umamiju. |
| Performanse kopije | Najveći početni JS 59,3 KiB gzip bez Three.js, CSS 16,5 KiB gzip, HTML 14.904 B gzip. Dva predučitana fonta ukupno 42,7 KiB. Hero poster 20.259 B, face.bin 280.040 B odnosno 180.438 B Brotli. Sam renderer 132.235 B gzip. Veličina cijelog FX grafa i CWV ostaju nemjereni. |
| FX | Pregledani odgođeno učitavanje, provjera WebGL2, reduced motion, `?fx=off`, pauziranje petlje, čišćenje i pravila high/medium/low/static. Unit testovi nisu mjerenje GPU-a. Raniji rezultati drugih sesija nisu preuzeti kao novo mjerenje. |
| Browseri i CI | Playwright je popisao 3.308 E2E, 1.224 overflow i 92 axe slučaja prije uslovnih preskakanja, te 52 vizuelna slučaja za Chromium. Pokretanje prve tri grupe stalo je prije prvog testa na buildu servera. Chromium, Firefox i WebKit nisu se mogli samostalno pokrenuti. Ugrađeni browser odbija lokalni file protokol. Nema rezultata udaljenog CI-a za ove lokalne izmjene. |

## Šta ostaje prije odluke o mergeu

1. **Utvrditi sadržaj PR-a.** Sam push trenutnog HEAD-a izostavio bi lokalne izmjene. Sačuvati zasebne commitove autora, uključujući nepraćene BS stranice, prevode i testove. U PRD-u su 29, 30, 32, 33, 36 i 37 još otvoreni. Za 31, 34 i 35 nema zasebne oznake završetka. U planu 27 i 28 označavaju Lighthouse i rezultate projekata, dok istoimeni ID-jevi u PRD-u pokrivaju uklanjanje vortexa. Ta dva commita ne dokazuju da su obavljena prvobitno planirana mjerenja.
2. **Potvrditi sadržaj.** Za Avicenu postoje izvor i potvrda iz decembra u MDX-u. Kasnija bilješka P5.UP.23 izdvaja samo Karamujić i Limont, a plan traži ponovnu provjeru. Prije objave usaglasiti zadržavanje postojećih približno 50 upita za tri mjeseca te odobriti prevode usluga i izmijenjene case studyje. Ništa od toga nije samostalno mijenjano.
3. **Ponoviti provjere na kandidatu za merge.** Koristiti izolovani preview s testnim vezama i mockovima za slanje, Turnstile, kalendar i analitiku. Bez produkcijskih rezervacija i upita. Pokrenuti i puni CI kad je odobren PR.

```sh
pnpm check
pnpm format:check
pnpm check:content
pnpm test:api
pnpm build
pnpm check:bundle
pnpm check:budgets
pnpm check:headings
pnpm check:schema
pnpm check:links
pnpm check:html
pnpm exec playwright test tests/e2e tests/overflow tests/a11y
pnpm test:visual:docker
pnpm exec playwright test tests/e2e/fx-memory.spec.ts --project=chromium --headed
```

4. **Ručno provjeriti prikaz i upravljanje.** Chrome, Firefox i Safari, fizički iPhone i Android kada su dostupni. Playwright projekti pokrivaju Chromium i WebKit s desktop i mobilnim profilima. Za Firefox i pravi Safari treba zasebna provjera. Pregledati 320, 375, 768, 1280 i 1920 px, zoom 200 %, horizontalni skrol, kontrast i konzolu. Proći Tab, Shift+Tab, Enter, Escape, čitač ekrana, pinch, swipe, povrat fokusa i pozicije skrola. Ponoviti bez JS-a, bez WebGL-a, uz smanjeno kretanje i uz `?fx=off`.
5. **Izmjeriti brzinu.** U lokalnom production buildu bez objave pokrenuti `pnpm check:dev-pages`, `pnpm check:dist-leaks` i `pnpm lhci`. Zabilježiti medijan barem tri mjerenja po profilu. Mobilne p75 ciljeve LCP < 2 s, CLS < 0,05 i INP < 200 ms procijeniti iz stvarnih podataka kad su dostupni. Na sva četiri FX nivoa provjeriti FPS, pozadinski tab i gubitak konteksta. Na stvarnom GPU-u ponoviti 50 navigacija i 10 minuta mirovanja s granicom rasta JS/GPU memorije od 10 %.
6. **Ponoviti konverzije na oba jezika.** Usluga → Estimate → rezultat → konsultacije, direktan poziv od 15 minuta, greške i uspjeh kontakt forme, kasni odgovor A1, povratak na projekat i ponovljeni video. Koristiti mockove i lokalni zapis događaja. Provjeriti da se ne šalju lični podaci, odgovori ni iznosi i da se otvaranje kalendara ne broji kao rezervacija.

**Status [~]** · Izvještaj je pripremljen. Prvi naredni zahvat je regresijski test i popravka A1. Završna verifikacija ostaje otvorena do mjerenja i pregleda kandidata za merge.

Evidencija je u `prd.md` uz P6.REF.38. Upis `.git/index.lock` vraća `Operation not permitted`. Izvještaj i red statusa ostali su lokalni, bez commita, pusha ili PR-a. Pri izdvajanju commita uzeti samo red Taska 38 iz već izmijenjenog PRD-a i ovaj izvještaj.
