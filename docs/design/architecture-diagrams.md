# Dijagrami arhitekture za case studyje

Šablon: [`architecture-template.svg`](../../src/components/case-study/architecture-template.svg). Pravila provjerava `checkDiagramSvg()` u [`diagram.ts`](../../src/components/case-study/diagram.ts), a testovi ruše `pnpm check` ako SVG u `src/content/projects/**` ili `src/content/lab/**` krši pravila.

## Kako napraviti dijagram za projekat
1. Kopiraj šablon u `src/content/projects/<slug>/architecture.svg`.
2. Promijeni ID prefiks `arch-template` u `<slug>-arch` na **svim** mjestima (`aria-labelledby`, `<title>`, `<desc>`, `<marker>`, `marker-end`).
3. Napiši `<title>` (naslov dijagrama) i `<desc>` (tok riječima, ≥ 60 znakova: ko koga zove i šta se dobije). `<desc>` je jedini opis koji čuje screen reader.
4. Razmjesti čvorove i veze. Ostani na `viewBox="0 0 640 H"`; širi dijagram se na telefonu skrola, pa ne širi preko 640.
5. U MDX-u: `import Architecture from './architecture.svg'` pa `<ArchitectureDiagram caption="…"><Architecture /></ArchitectureDiagram>`. SVG se nikad ne piše direktno u MDX.

## Vokabular (jedine dozvoljene klase)
| Klasa | Za šta |
|---|---|
| `arch-node` | Čvor (servis, aplikacija, korisnik) |
| `arch-node--accent` | Dio koji je Zijad napravio; deblji plavi rub |
| `arch-node--external` | Tuđi servis; isprekidan rub |
| `arch-group`, `arch-group-label` | Okvir oko čvorova koji idu zajedno (npr. okruženje) |
| `arch-label`, `arch-sublabel` | Ime čvora i jedan red tehnologije ispod |
| `arch-edge`, `arch-edge--dashed` | Veza sa strelicom; isprekidana za asinhronu |
| `arch-edge-label` | Kratka oznaka na vezi (protokol, rute) |
| `arch-arrowhead` | Samo unutar `<marker>` |

## Zabranjeno
`fill`, `stroke`, `style`, `font-size`, `font-family`, `opacity`; `<style>`, `<script>`, `<foreignObject>`, `<image>`, `<a>`, `<use>`; vanjski URL-ovi; `width` i `height` na korijenu. Boje i veličine slova mijenjaju se samo u `ArchitectureDiagram.astro`, iz tokena.

## Pravila sadržaja
- Značenje nikad nije samo boja: akcent se čita i po debljini ruba, vanjski servis po uzorku, a asinhrona veza po isprekidanoj liniji.
- Ništa ne izmišljaj: čvorovi i veze moraju postojati u projektu (izvor je upitnik u `content/intake`). Nepoznato ostavi van dijagrama i pitaj Zijada.
- Najviše ~8 čvorova; više od toga razbij u dva dijagrama.
