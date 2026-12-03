# P1.FX.12: čitljivost teksta iznad vortexa

Tekst iznad FX canvasa drži WCAG AA kontrast i na najsvjetlijem dijelu vortexa. Implementacija i ugovor su u [tech.md §7.3](../../../tech.md#73-vortex-simulacija) ("Štitovi iza teksta").

## Plafoni po tonu

Blok teksta nosi `data-fx-shield="<ton>"`. Ton je najtamnija boja teksta u bloku, jer njoj treba najtamnija pozadina. Štit pokriva **sadržaj** bloka (kutija `Range`-a preko teksta i djece), a ne kutiju elementa: naslov je blok pune širine i kad ima dvije riječi, pa bi štit cijelog reda presjekao vortex (i lice u heru) tamnom trakom. Iza sadržaja (+12 px) nijedan kanal framebuffera ne prelazi plafon, a plafon se gasi na 48 px oko njega. Blok čiji sadržaj nema površinu koristi kutiju elementa.

| Ton | Tekst | Prag | Najsvjetliji mogući piksel |
|---|---|---|---|
| `text` | `--color-text` | 4,5:1 | `rgb(106 106 106)` |
| `muted` | `--color-text-muted` | 4,5:1 | `rgb(52 52 52)` |
| `accent` (default) | `--color-accent` (pokriva i `accent-hover` i `danger`) | 4,5:1 | `rgb(25 25 25)` |
| `large` | `--color-text`, ≥ 24 px | 3:1 | `rgb(134 134 134)` |

`--color-text-subtle` se i dalje ne koristi iznad canvasa ([contrast.md](../contrast.md), pravilo 1).

## Izmjereno (`tests/e2e/fx-shield.spec.ts`, headed, 2026-12-03)

`/_dev/shield` stavlja tekst svakog tona na jezgro vortexa (`?fx=high`), a u sredini je prazna zona bez štita. Slova se sakriju, pa se u 6 frameova traži najsvjetliji piksel iza teksta svakog bloka (kutija sadržaja, isto što pokriva štit). Živi test pada i ako zona bez štita ne postane svjetlija nego što bilo koji štit dozvoljava, jer tada vortex nije ni izmjeren.

| | text | muted | accent | large | bez štita |
|---|---|---|---|---|---|
| Živi vortex (chromium, firefox, webkit, Pixel 7) | 4,92:1 | 4,85:1 | 4,72:1 | 3,31:1 | `rgb(255 255 255)` |
| Živi vortex (iPhone 15) | 4,99:1 | 4,92:1 | 5,47:1 | 3,31:1 | `rgb(255 255 255)` |
| Poster (`?fx=off`), najslabiji u 5 browsera | 16,68:1 | 6,97:1 | 4,90:1 | 16,14:1 | `rgb(24 24 26)` |

Bez štita jezgro vortexa dostiže čistu bijelu (s `--color-text-muted` to je 2,56:1).

## Poster

Poster ne zna gdje je tekst, pa je cijela slika ograničena na najstroži ton (`posterMaxLuminance()`): svjetla su meko kompresovana (`L' = c · (1 − e^(−L/c))` u linearnoj luminanci, c = 0,007 zbog greške AVIF enkodera), a tamni dijelovi ostaju isti. Izmjereni maksimum nakon kodiranja je 0,0098 (granica 0,0113). Fajlovi su sada ~7 KB (landscape) i ~9 KB (portrait).

## Poznata ograničenja

- Tokom brzog skrola kompozitor može pomjeriti tekst jedan frame prije nego canvas pročita nove pozicije; pomak do 12 px pokriva unutrašnja margina, a ostatak meki rub.
- Tokom fadea postera (400 ms) poster se vidi ispod canvasa, pa je pozadina kratko do ~20/255 svjetlija od izračunate.
- Tekst koji nije u komponenti sa štitom (`Heading`, `Text`, `Eyebrow`, `Prose`, `Link`, `Tag`, `Button` secondary/ghost, polja forme i `FormStatus`, header, footer) mora dobiti `fxShieldAttributes(ton)`. Komponente s punom pozadinom (`Badge`, `ProjectCard`, `Modal`, mobilni meni, primarno dugme) ga ne trebaju. MDX komponente case studyja su pokrivene kad stoje unutar `Prose`.
- Kutija sadržaja se čita svaki frame (`Range.getBoundingClientRect()`), ali samo za blokove čija je kutija elementa blizu viewporta.
