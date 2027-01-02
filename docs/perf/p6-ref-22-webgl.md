# P6.REF.22 — WebGL i opterećenje po sekcijama

1. januar 2027. · Polazni kod FX-a na `fd18c1c` · Podaci i za Task 27.

## Prije izmjena

Na javnom `/?fx=debug` u ugrađenom browseru (1280 × 720, DPR 2, canvas 2560 × 1440)
automatski je odabran high, 131.072 čestice, float, bez promjene tiera.
Panel je pokazivao 60,0 FPS na heroju, klijentima, projektima, uslugama, izjavama,
About, procesu i završnom CTA-u. To su očitanja pomičnog prosjeka tokom Page Down
navigacije. Kratki prijelazi, let i Estimate nemaju zaseban stabilan uzorak.
Nije bilo upozorenja ni grešaka u toj konzoli. Nema mjerenja zauzetosti CPU/GPU
ili memorije drajvera iz ovog panela. Rezultati sa starijih buildova nisu korišteni
kao mjerenja ove verzije.

Lokalna mjerenja prije izmjena (Node 26.13.1, Vite iz Astro instalacije, gzip 9):

- U postojećem nepotpunom Astro izlazu svih 12 JS fajlova s Vite liste za FX
  ima 195.927 B gzip, uključujući zajedničke module. Renderer sam ima 132.213 B.
  Zbir je gornja granica jer dio modula Home već ima. Izolovani build ulaza
  `src/fx/index.ts` sa statičkim importima ima 192.297 B, iznad 180 KiB.
- Model iz repoa ima 280.040 B, Brotli 180.438 B. Probni prefiksi sa istim
  formatom i četiri ispravno skraćene ravni daju 160.040 / 106.249 B za 20k i
  80.040 / 54.466 B za 10k (sirovo / Brotli). Procjena prenosa zavisi od kompresije
  servera. Podjela bi štedjela oko 72 KiB na desktop medium i 123 KiB na low.
  Mobilni medium i dalje traži svih 35k prema P1.FACE.16. Prijedlog za kasnije
  odobrenje je generisanje manjih fajlova pri buildu, najprije za low.
- Izolovanih 627 FX testova prolazi. U simuliranom DOM-u sa svih pet sidara, pet
  koraka, klijentima i dugmetom, bez leta, `createOrbit.update` čita 22 pravougaonika
  po frameu u svakoj sekciji. Ovo je broj poziva, ne trajanje layouta.

## Trošak po sekciji i kvalitetu

| Dio stranice | CPU rad pri mirovanju | GPU rad uz aktivnu simulaciju |
| --- | --- | --- |
| Hero, About stranica | Položaj lica, opruge, dissolve | Dva prolaza lica i sjaj |
| Klijenti | Položaj i faza logotipa | Prsten i repovi |
| Let | Položaj stagea i skrol | Tunel na high i medium |
| Selected Work | Dekodiranje slika u blizini, matrica panela | Teksture i panel na high i medium |
| Services | Aktivna usluga i donja ivica znaka | Oblik usluge |
| Estimate, Testimonials, About na Home | Putanja do prvog koraka | Ista putanja uz tekst |
| Process | Pet markera i aktivni korak | Putanja i trag |
| CTA | Položaj dugmeta, fokus i pomak natpisa | Prsten oko CTA-a |

Zajednički trošak je simulacija brzine i pozicije (dva prolaza) te crtanje
čestica i zaštita teksta. High / medium / low obrađuju 131.072 / 65.536 / 16.384
čestice. Četiri RGBA32F render targeta traže 8 / 4 / 1 MiB, pola toga za RGBA16F,
bez seeda, bafera ekrana i ostalih objekata. Čak i pri punom obliku shader čita
životni vijek čestice iz simulacije. Zaustavljanje simulacije promijenilo bi sjaj.
Static, reduced motion i FX off bez overridea preskaču učitavanje. Skriven tab i
canvas van ekrana već pauziraju petlju. Prazna scena preskače crtanje nakon čišćenja.

## Plan malih izmjena

Ukloniti komentare iz isporučenog GLSL-a, ponovnu sondu konteksta, dvostruko
podešavanje bafera pri promjeni DPR-a i čitanje neaktivnih elemenata. Osloboditi
stari logo po odlasku sa projekta. Pratiti postojeće budžete lica i nakon promjene
tiera. Zadržati pragove adaptacije i postojeću gustinu na stabilnom telefonu.

## Poslije lokalnih izmjena

| Mjera | Prije | Poslije |
| --- | ---: | ---: |
| Astro klijentski izlaz, ista grupa 12 JS fajlova, gzip 9 | 195.927 B | 180.867 B |
| Izolovani Vite build FX ulaza, gzip 9 | 192.297 B | 177.378 B |
| Privremeni WebGL2 konteksti na uobičajenom pokretanju | 2 | 1 |
| Podešavanja veličine bafera pri promjeni DPR-a | 2 | 1 |
| Oznake ažuriranja dva nepromijenjena bafera štita tokom narednih 60 frameova | 120 | 0 |
| Tačke lica po prolazu pri adaptaciji mobilnog medium na low | 35.000 | 10.000 |
| Pozivi za mjerenje položaja u orbiti na heroju / klijentima / projektima | 22 / 22 / 22 | 7 / 9 / 7 |
| Isti pozivi za usluge / trag / proces / CTA | 22 / 22 / 22 / 22 | 6 / 8 / 12 / 9 |

Astro je u oba slučaja generisao klijentske fajlove prije prekida na Cloudflare
prerenderu. Mjerenje obuhvata JS module sa liste `__vite__mapDeps` u
`FxCanvas.*.js`, svaki zasebno komprimovan kroz Node `gzipSync` na nivou 9.
Ušteda je 15.060 B (7,7 %). Nova gornja granica je 176,6 KiB. Dodatni dinamički
importi za detekciju GPU-a i debug panel mjere se odvojeno kao u P3.PERF.01.
Three.js se i dalje učitava nakon load i idle. Većina uštede dolazi od uklanjanja
komentara iz lokalnih shadera u buildu. Test poredi sve linije GLSL koda i direktive.

Broj poziva u orbiti mjeren je u čvrstom rasporedu 1280 × 800 na 60 Hz, bez leta.
Vrhovi heroja, klijenata, projekata, usluga, procesa i CTA-a su na 0, 1000, 2000,
3000, 5000 i 6000 px. Visina sidra je 300 px. Za svaki pomak 0, 1000, 2000, 2900,
4000, 5000, 6000 i ponovo 0 px slijedi 160 frameova za smirivanje i 60 za brojanje.
U prelazu se računaju obje aktivne figure. Rezultati opisuju rad pojedinih funkcija.
FPS, glavna nit i memorija izmjereni su naknadno, vidi ispod.

### Resursi i ponašanje

- Petlja koristi postojeću listu pretplatnika dok je niko ne promijeni. Pauze zbog
  nevidljivosti, gubitka konteksta i izlaska iz viewporta ostaju nezavisne.
- Oba prolaza lica koriste isti dio geometrije. Promjena tiera ažurira veličinu
  tačaka i svjetlo i tokom učitavanja. Rezerva za oporavak ostaje u memoriji.
- Pri zamjeni stranice otpušta se referenca na staro sidro lica i tekstura logotipa
  prethodnog projekta (128 × 128 × 16 B, 256 KiB podataka). Ranije je mogla ostati
  do narednog logotipa. Ovo ne dokazuje neograničen rast memorije.
- Pregledane su putanje oslobađanja slike projekta, teksture logotipa, dijeljene
  geometrije i oba materijala lica, štitova, materijala orbite i simulacije.
  Na gubitak konteksta simulacija otpušta stari build, a pri obnovi ga gradi ponovo.
  Unit testovi pokrivaju jednu obnovu, drugi gubitak i istek vremena.
- Zadržani su pragovi FPS-a, ograničenja DPR-a, uvjeti za static i postojeći
  jedinstveni model. Prije promjene 35k na stabilnom mobilnom medium treba
  uporediti oštrinu portreta i GPU vrijeme na stvarnom telefonu.

### Mjerenje na hardverskom Chromiumu

2027-01-01, MacBook zaposlen samo ovim testom, `FX_PROFILE=1`. Polazni `main` i zbirna verzija
taskova 21–25 mjereni su istovremeno, tier po tier, pa dijele isto opterećenje. Razlika zato
uključuje i pauzu logotipa izvan ekrana iz P6.REF.25; na static je to jedini veći izvor uštede.
Vrijednosti su prije / poslije: najniži rAF FPS, prosječan `taskMs` po sekciji u dvije sekunde,
najviše živih WebGL resursa i JS heapa (MiB).

| Viewport | Tier | Min. FPS | Glavna nit | GPU resursi | JS heap |
| --- | --- | ---: | ---: | ---: | ---: |
| 1280 × 800 | high | 58 / 60 | 377 / 277 ms (−26 %) | 16,8 / 16,8 | 7,0 / 6,6 |
| 1280 × 800 | medium | 60 / 60 | 400 / 341 ms (−15 %) | 9,2 / 9,2 | 6,8 / 6,6 |
| 1280 × 800 | low | 60 / 60 | 408 / 335 ms (−18 %) | 2,1 / 2,1 | 6,6 / 6,3 |
| 1280 × 800 | static | 60 / 60 | 236 / 154 ms (−35 %) | 0,0 / 0,0 | 3,7 / 3,7 |
| 375 × 812, emulacija | high | 59 / 60 | 322 / 264 ms (−18 %) | 18,8 / 18,8 | 6,9 / 6,6 |
| 375 × 812, emulacija | medium | 60 / 60 | 362 / 293 ms (−19 %) | 11,5 / 11,5 | 6,8 / 6,5 |
| 375 × 812, emulacija | low | 60 / 60 | 380 / 303 ms (−20 %) | 2,1 / 2,1 | 6,5 / 6,3 |
| 375 × 812, emulacija | static | 60 / 60 | 190 / 119 ms (−37 %) | 0,0 / 0,0 | 3,6 / 3,6 |

U sekciji klijenata nema jasne uštede (na desktop medium i low je izmjereno i više). Jedan par
mjerenja po tieru ne razdvaja male razlike od šuma.

Test memorije: nakon 50 navigacija i 10 minuta mirovanja GPU resursi ostaju na 15,34 MB, a JS heap
raste 6,6 % (najviše 7,6 %, granica 10 %). Petnaest posjeta slikama projekata ostavlja 10 tekstura,
kao i prije. GPU vrijeme, potrošnja energije i stvarni telefon nisu mjereni.

### Ponavljanje na hardverskom Chromiumu

Za obje revizije koristiti isti browser, isti uređaj i isti viewport. Za početni
kod primijeniti samo dodatak testa iz `tests/e2e/fx-memory.spec.ts`. Bez kontakta
sa stvarnim korisnicima ili slanja formi.

```sh
FX_PROFILE=1 pnpm exec playwright test tests/e2e/fx-memory.spec.ts --project=chromium --project=pixel-7 --headed --workers=1 --grep 'FX profile' --reporter=html
pnpm exec playwright test tests/e2e/fx-memory.spec.ts --project=chromium --headed --workers=1
```

Prvi poziv daje JSON priloge po tieru, za 1280 × 800 i emulaciju 375 × 812.
Prati dvije sekunde rAF-a po položaju nakon 1,5 s mirovanja. `taskMs` je razlika
Chromium TaskDuration za cijelu stranicu. `draws` su WebGL pozivi crtanja,
`glBytes` procjena živih resursa bez glavnog bafera, `heapBytes` JS heap poslije GC-a.
Na static se očekuje nula WebGL poziva čak i kada rAF brojač radi. Za vrijeme
na GPU-u potreban je zaseban profil na uređaju. Drugi poziv uključuje 50 navigacija,
10 minuta mirovanja i provjeru tekstura projekata. Granica rasta je 10 % za prvi test.
