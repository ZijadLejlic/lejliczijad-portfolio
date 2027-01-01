# ADR-031 · Čestice crtaju temu stranice umjesto vortexa na svakoj stranici

- **Status:** Accepted
- **Datum:** 2026-12-31
- **Task:** P5.UP.15, P5.UP.16
- **Odobrio:** Zijad (plan upgradea, 2026-12-30)
- **Dopuna:** 2027-01-01, P6.REF.27: vortex se ne vidi ni u prelazu; P6.REF.28: uklonjena je i njegova simulacija (Zijad odobrio oba koraka u chatu)

## Kontekst
Ista galaksija je stajala iza sadržaja na svim podstranicama. Nije govorila ništa o stranici, a tekst je stalno imao čestice iza sebe. Shader Home orbite je uz to na Direct3D-u trebao 2,5–2,9 s hladne kompilacije na svakoj stranici, i na onoj koja ga ne crta.

## Odluka
- Podstranica nema čestica u mirovanju, osim ako sama zatraži oblik: `<PageShape shape="…" />` pored naslova. Oblici: `windows` (Work), `head` (About), `layers` (Services), `path` (Process), `bars` (Estimate), `calendar` (Contact) i `logo` (case study).
- Logo klijenta se ne crta u shaderu: tačke se čitaju iz slike logotipa koja je već u okviru. Zato novi klijent ne traži novi kod, a ista slika je i mirna verzija.
- Oblik se složi za 1,6 s i raspe s prvim skrolom. Na povratku na vrh se složi ponovo, istim putem.
- ~~Vortex ostaje na Home i kao kratak prelaz između stranica (P1.FX.14).~~ Dopuna 2027-01-01: stari vortex je u prelazu izgledao kao bag. Sada se čestice stare stranice ugase na mjestu, a čestice nove se pojave i slože. Trajanje prelaza i kretanje sadržaja su isti. Stranica bez oblika nema čestica ni u prelazu.
- ~~Simulacija vortexa zasad ostaje, jer iz nje Home i oblici uzimaju životni vijek čestice (treperenje).~~ Dopuna 2027-01-01 (P6.REF.28): uklonjena. Životni vijek se računa u vertex shaderu iz identiteta čestice i vremena, s istim trajanjem i istim gašenjem, pa oblici izgledaju isto. Time prestaje da važi i GPGPU dio ADR-006. Uslov da GPU može crtati u float teksture je ostao, da nijedan uređaj ne pređe s mirne slike na živi FX bez provjere.
- Čestice imaju dva shader programa s istim uniformima: `home` (sekcije početne) i `page` (oblici, `PAGE_SHAPE`). Oba se kompajliraju u pozadini (`compileAsync`), a drugi se pripremi 5 s nakon starta.
- `low` tier dobija mirniju verziju: bez njihanja, sporije i s gašenjem umjesto rasipanja. Bez FX-a (reduced motion, `?fx=off`, bez JS-a, greška) na istom mjestu stoji mirna slika oblika.

## Posljedice
- Novi oblik je funkcija u `page-shapes.glsl`, ime u `PAGE_SHAPES` i mirna slika (`scripts/fx/capture-shape.ts`). Kad se izgled oblika promijeni, slika se snima ponovo.
- FX na podstranici krene za oko 0,45 s umjesto oko 3,9 s (hladan cache, desktop s Direct3D-om). Pet oblika iz P5.UP.16 dodaje na to oko 0,4 s, jer su svi u istom programu. Ako se doda još oblika, program treba podijeliti po obliku.
- Stranice bez oblika ne crtaju i ne simuliraju ništa dok miruju.
- Fotografija na About je prešla iz uvoda u "My story", jer je mjesto pored naslova sada za glavu.
