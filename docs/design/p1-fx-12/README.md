# P1.FX.12: čitljivost teksta iznad vortexa

Tekst iznad FX canvasa drži WCAG AA kontrast i tamo gdje su čestice najsvjetlije. Implementacija i ugovor su u [tech.md §7.3](../../../tech.md#73-čestice) ("Štitovi iza teksta").

## Plafoni po tonu

Blok teksta nosi `data-fx-shield="<ton>"`. Ton je najtamnija boja teksta u bloku, jer njoj treba najtamnija pozadina. Štit pokriva **sadržaj** bloka (kutija `Range`-a preko teksta i djece), a ne kutiju elementa: naslov je blok pune širine i kad ima dvije riječi, pa bi štit cijelog reda presjekao vortex (i lice u heru) tamnom trakom. Iza sadržaja (+12 px) nijedan kanal framebuffera ne prelazi plafon, a plafon se gasi na 48 px oko njega. Blok čiji sadržaj nema površinu koristi kutiju elementa.

| Ton | Tekst | Prag | Najsvjetliji mogući piksel |
|---|---|---|---|
| `text` | `--color-text` | 4,5:1 | `rgb(106 106 106)` |
| `muted` | `--color-text-muted` | 4,5:1 | `rgb(52 52 52)` |
| `accent` (default) | `--color-accent` (pokriva i `accent-hover` i `danger`) | 4,5:1 | `rgb(25 25 25)` |
| `large` | `--color-text`, ≥ 24 px | 3:1 | `rgb(134 134 134)` |

`--color-text-subtle` se i dalje ne koristi iznad canvasa ([contrast.md](../contrast.md), pravilo 1).

## Izmjereno (`tests/e2e/fx-shield.spec.ts`, headed)

`/_dev/shield` stavlja tekst svakog tona na podlogu koju nema nijedna stranica: potpuno bijeli „logo“ preko cijelog ekrana. Uz `?fx=high` ga crtaju čestice, a uz `?fx=off` stoji sama bijela slika. U sredini je prazna zona bez štita. Slova se sakriju, pa se u 6 frameova traži najsvjetliji piksel iza teksta svakog bloka (kutija sadržaja, isto što pokriva štit). Test pada i ako zona bez štita ne postane svjetlija nego što bilo koji štit dozvoljava, jer tada podloga nije ni izmjerena. Do P6.REF.28 podloga je bio stari vortex i njegov poster; ti redovi su u tabeli ostavljeni radi poređenja.

| | text | muted | accent | large | bez štita |
|---|---|---|---|---|---|
| Bijela podloga od čestica (chromium, 2027-01-01) | 4,92:1 | 4,85:1 | 4,72:1 | 3,31:1 | `rgb(255 255 255)` |
| Bijela slika s pločama (`?fx=off`, chromium, 2027-01-01) | 4,64:1 | 4,70:1 | 4,72:1 | 3,18:1 | `rgb(255 255 255)` |
| Stari vortex, 2026-12-03 (chromium, firefox, webkit, Pixel 7) | 4,92:1 | 4,85:1 | 4,72:1 | 3,31:1 | `rgb(255 255 255)` |
| Stari vortex, 2026-12-03 (iPhone 15) | 4,99:1 | 4,92:1 | 5,47:1 | 3,31:1 | `rgb(255 255 255)` |
| Stari poster s pločama, 2026-12-03, najslabiji u 5 browsera | 4,99:1 | 4,91:1 | 4,77:1 | 3,18:1 | `rgb(255 255 255)` |

Bez štita podloga dostiže čistu bijelu (s `--color-text-muted` to je 2,56:1). Ploče su računate za čisto bijeli piksel, što bijela slika i mjeri.

## Poster

Mirne slike (portret, oblici stranica) su CSS slike i ne mogu dobiti `MIN` blend, pa dok se vidi poster (FX ne crta), svaki `[data-fx-shield]` blok iza sebe stavlja meku ploču boje stranice (`src/styles/fx-shield.css`): `::before` ispod sloja teksta puni kutiju, a njegov `box-shadow` (širenje 1,5rem, zamućenje 1rem) prekriva prepuste slova i omekšava ivicu. Ploča nije na samom bloku, jer grid i flex djeca crtaju svoju sjenu preko teksta prethodnog bloka (P4.REF.13). Neprozirnost po tonu je `shieldPlateAlpha()`: piksel × (1 − a) + stranica × a ostaje ispod sive tog tona i na čisto bijelom pikselu (`text` 58 %, `muted` 80 %, `accent` 92 %, `large` 47 %). Unit test drži CSS jednakim izračunu.

Ploče rade i bez JS-a. Kad živi canvas nacrta prvi frame, poster se gasi 400 ms. Za to vrijeme se vidi kroz providni canvas, pa ploče ostaju dok se fade ne završi. Tek tada `setFxPosterVisible(false)` stavlja `data-fx-poster-faded` (na `transitionend`, ili najkasnije nakon 1 s), a ploče nestaju. Kad se poster vrati (gubitak konteksta), oznaka se odmah skida.

Zamućenje je namjerno malo: 48 px na svakom bloku je u WebKitu (M4) dodavalo ~45 ms po crtanju Homea, a 16 px dodaje ~9 ms. Na slabom telefonu na `static` tieru to bi bilo višestruko sporije.

## Poznata ograničenja

- Tokom brzog skrola kompozitor može pomjeriti tekst jedan frame prije nego canvas pročita nove pozicije; pomak do 12 px pokriva unutrašnja margina, a ostatak meki rub.
- Ploča pokriva kutiju elementa, ne samo tekst (CSS ne zna gdje tekst završava), pa naslov pune širine na posteru ima širu tamnu zonu nego na živom canvasu.
- Tokom fadea postera ploče zatamnjuju i živi canvas iza teksta, pa nakon ~400 ms vortex iza teksta malo posvijetli, do plafona štita.
- Tekst koji nije u komponenti sa štitom (`Heading`, `Text`, `Eyebrow`, `Prose`, `Link`, `Tag`, `Button` secondary/ghost, polja forme i `FormStatus`, header, footer) mora dobiti `fxShieldAttributes(ton)`. Komponente s punom pozadinom (`Badge`, `ProjectCard`, `Modal`, mobilni meni, primarno dugme) ga ne trebaju. MDX komponente case studyja su pokrivene kad stoje unutar `Prose`.
- Kutija sadržaja se čita svaki frame (`Range.getBoundingClientRect()`), ali samo za blokove čija je kutija elementa blizu viewporta.
