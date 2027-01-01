# Kako dodati projekat na `/work`

Vodič za dodavanje novog case studyja (P3.DOC.01). Primjer na kraju svakog koraka koristi **izmišljeni** projekat „Example Bakery“: služi samo da pokaže format i ne smije se objaviti.

Pozadina: polja i pravila su u [tech.md §5.1](../tech.md#51-projects), komponente u §5.4, šabloni stranice u §5.5. Ako se vodič i shema (`src/content/schemas/projects.ts`) raziđu, važi shema.

Projekat je jedan folder u `src/content/projects/`. Stranica `/work/<slug>`, kartica na `/work`, OG slika, JSON-LD i sitemap nastaju iz njega; rute i komponente ne diraš.

## 1. Skupi podatke i dozvole

- Popuni kopiju upitnika `content/intake/project-questionnaire.md` (privatni repo, [dev-setup-windows.md](dev-setup-windows.md) i P1.ENV.21).
- Potvrdi dozvolu za ime klijenta, logo, live link i screenshotove. Za novog klijenta dozvola se traži ponovo (AGENTS.md §7).
- Ništa ne izmišljaj. Ono što ne znaš ostaje `TODO(content): …`, a produkcijski build tada pada, i kad je projekat `draft`.

## 2. Odluči format i slug

| Format | Kada | Tijelo stranice |
|---|---|---|
| `short` | sajt ili video, malo materijala | jedan ili dva pasusa i `Gallery`; **bez** `##` naslova |
| `full` | aplikacija ili veći projekat | fiksne `##` sekcije (korak 5) |

`slug` je kebab-case, na engleskom, bez datuma. To je ime foldera i URL, i **ne mijenja se nakon objave**.

Primjer: `short`, `example-bakery` → `/work/example-bakery`.

## 3. Pripremi slike

| Slika | Veličina | Gdje se vidi |
|---|---|---|
| `cover.webp` | 1440 × 900 | hero case studyja (reže se na 16:9, pa bitno ne stavljaj uz gornji i donji rub) |
| `thumb.webp` | 800 × 600 | kartica na `/work` |
| mobilni screenshot | 780 × 1688 | `Gallery` |

- WebP, po mogućnosti do ~150 KB. AVIF i manje širine pravi build.
- **Bez ličnih podataka** krajnjih korisnika (imena, emailovi, telefoni, pacijenti, narudžbe). Zamagli ih ili koristi demo podatke.
- Slike stoje u folderu projekta (ili u `images/` podfolderu), ne u `public/`.

```
src/content/projects/example-bakery/
├─ index.mdx
├─ cover.webp
├─ thumb.webp
└─ home-mobile.webp
```

## 3a. Pripremi video (ako postoji)

Videi stoje na samom sajtu, ne na YouTubeu ([ADR-029](adr/029-self-hosted-video.md)). Original ostaje kod tebe.

1. Kompresuj ga (treba `ffmpeg`). Treći argument je sekunda za poster:

   ```bash
   bash scripts/video/compress.sh ~/Desktop/original.mp4 example-bakery 12
   ```

   Rezultat je `public/video/example-bakery.mp4` (mora biti manji od 25 MiB) i `.output/video/example-bakery.png`.
2. Poster pretvori u WebP (do ~100 KB) i stavi ga u folder projekta.
3. Kad neko govori, dodaj engleske titlove: `public/video/example-bakery.en.vtt`.
4. U frontmatter dodaj:

   ```yaml
   videos:
     - file: example-bakery.mp4
       title: Example Bakery promo
       description: A short promo for the order form. No voiceover; the on-screen text is in Bosnian.
       poster: ./video-example-bakery.webp
       aspect: portrait
       durationSeconds: 45
       addedAt: 2026-12-29
   ```

   Uz titlove dodaj i `subtitles: example-bakery.en.vtt`.

Video bez projekta ide u `src/content/videos/<id>.json` (poster pored njega) s istim poljima, uz `id` i `client`; vidi se samo na `/work`.

Prije objave pogledaj cijeli video: bez ličnih podataka krajnjih korisnika (AGENTS.md §7).

## 4. Napiši frontmatter

`src/content/projects/example-bakery/index.mdx`:

```yaml
---
slug: example-bakery
title: 'Example Bakery: an online order form'
client:
  name: Example Bakery
  country: Bosnia and Herzegovina
  industry: Food production
type: website
format: short
featured: false
order: 30
year: 2026
duration: 2 weeks
role: Design and development
services: [website-development]
stack: [Astro]
summary: A website with an order form for a bakery, so customers can send cake orders online.
outcome: A live website where customers can send an order without calling.
cover: ./cover.webp
coverAlt: Home page of the Example Bakery website on desktop, with a photo of bread and the order button.
thumb: ./thumb.webp
thumbAlt: Close crop of the Example Bakery home page headline over a photo of bread.
seo:
  title: 'Example Bakery: Bakery Website with an Order Form'
  description: 'Case study: I designed and built a website for Example Bakery, a small food producer, with an online order form that replaces phone orders for cakes.'
  keywords:
    - bakery website with order form
    - Example Bakery
publishedAt: 2026-12-22
draft: true
---
```

Polja koja nisu očigledna:

| Polje | Pravilo |
|---|---|
| `type` | `app`, `website` ili `video`; `video` traži `videos` ili `youtubeId` |
| `videos` | videi na samom sajtu (korak 3a); opciono |
| `featured`, `order` | redoslijed na `/work`: prvo `featured`, pa novija `year`, pa manji `order`, pa naslov |
| `services` | samo `web-app-development`, `website-development`, `promo-videos`, `educational-videos`, `seo`, `ai-integration` |
| `problem` | ≤ 200 znakova; obavezno za `full` (Problem u sažetku na vrhu, uz `summary` i `outcome`) |
| `summary` | ≤ 160 znakova |
| `seo.title` / `seo.description` | ≤ 60 / 140–160 znakova |
| `year` | ne smije biti poslije godine `publishedAt` |
| `metrics` | `label`, `value`, `approximate`, `source` (fajl u `content/intake/`); izostavi ako brojki nema |
| `liveUrl` | samo `https://`; izostavi ako sajt nije javan |
| `duration`, `youtubeId`, `hoverVideo`, `testimonial`, `client.logo`, `updatedAt` | opciono |
| `draft` | `true` se vidi na dev serveru i preview deployu, nikad na produkciji |

Nepoznato ili pogrešno napisano polje ruši build s imenom polja.

## 5. Napiši tijelo

Copy je US English, u prvom licu, bez buzzworda (AGENTS.md §7). Komponente se importuju u MDX-u, a slike za njih kao obični importi.

### Kratki (`short`)

Ispod frontmattera:

```mdx
import Gallery from '@/components/case-study/Gallery.astro';
import homeMobile from './home-mobile.webp';

Example Bakery takes cake orders by phone and needed a way to get them in writing. I designed and built a website with an order form that sends each order by email.

<Gallery
  label="Example Bakery website screens"
  images={[
    {
      src: homeMobile,
      alt: 'Example Bakery home page on a phone: logo, headline and an order button.',
      caption: 'Home page on a phone',
    },
  ]}
/>
```

### Puni (`full`)

`##` naslovi su tačno ovi i ovim redom (`###` je slobodan):

1. `## The challenge`
2. `## Who uses it and how`
3. `## The solution`
4. `## Architecture`
5. `## Process`
6. `## Before and after` (opciono)
7. `## Results`
8. `## Video walkthrough` (opciono)

`Architecture` i `Process` idu u `<Details>` (otvaraju se na klik), a naslov u `<Fragment slot="heading">`; bez toga pada unit test.

Hero, summary, testimonijal i „Next project“ pravi layout iz frontmattera; ne piši ih u tijelu.

Komponente: `Feature`, `Gallery`, `ArchitectureDiagram` ([vodič za dijagrame](design/architecture-diagrams.md)), `BeforeAfter`, `Details`, `Metric`, `VideoWalkthrough`. Gotov primjer sa svim sekcijama: [`tests/fixtures/case-study/full/body.mdx`](../tests/fixtures/case-study/full/body.mdx) (kopiraj strukturu, ne demo sadržaj). Props: tech.md §5.4.

## 6. Testimonijal i logo (ako postoje)

**Testimonijal:** `src/content/testimonials/<id>.json`, pa u projektu `testimonial: <id>`.

```json
{
  "id": "example-bakery-owner",
  "quote": "Tekst klijenta, doslovno.",
  "lang": "bs",
  "quoteEn": "The client's words in English.",
  "author": "Name Surname",
  "role": "Owner",
  "company": "Example Bakery",
  "projectRef": "example-bakery",
  "source": "direct",
  "date": "2026-12-22",
  "consent": true
}
```

Citat ide doslovno (≤ 400 znakova), ispravljaju se samo tipfeleri. Za engleski citat izostavi `lang` i `quoteEn`. `consent: true` piši samo ako dozvola stvarno postoji.

**Logo:** `src/content/clients/<id>.json` (`id`, `name`, `logo`, `url?`, `consent: true`), logo u istom folderu, pa u projektu `client.logo: <id>`.

`id` mora biti isti kao ime fajla. Referenca na unos koji ne postoji ruši `pnpm build`.

## 7. Dodaj ključne riječi i testove

1. `src/data/keyword-map.ts`: novi red. Ključne riječi moraju biti **iste** kao `seo.keywords` (prva je `primary`), i nijedna ne smije već pripadati drugoj stranici.

   ```ts
   {
     path: '/work/example-bakery',
     kind: 'case-study',
     primary: 'bakery website with order form',
     secondary: ['Example Bakery'],
   },
   ```

2. `docs/seo/keyword-map.md` §2: isti red u tabeli.
3. `tests/overflow/overflow.spec.ts`: dodaj `{ name: 'example bakery', path: '/work/example-bakery' }` u `PAGES`.

## 8. Provjeri lokalno

Potrebni su Node i `.env` po [dev-setup-windows.md](dev-setup-windows.md) (bez `.env` build pada s `EnvInvalidVariables`).

```powershell
pnpm dev
```

Otvori `http://localhost:4321/work` i `http://localhost:4321/work/example-bakery` na 375 i 1280 px: slike, redoslijed kartica, linkovi, konzola bez grešaka.

Zatim:

```powershell
pnpm check
```

```powershell
pnpm build
```

Poruke grešaka navode polje ili unos koji treba popraviti. Prije objave pokreni i provjeru placeholdera; u njenom izvještaju ne smije biti nijedan tvoj fajl (može prijaviti stare placeholdere drugdje u `src/`):

```powershell
pnpm check:content
```

Novi projekat mijenja stranicu `/work`, pa vizuelni snapshoti u CI-u padaju dok ne obnoviš baseline (treba pokrenut Docker Desktop):

```powershell
pnpm test:visual:update
```

## 9. PR i objava

1. Grana `content/<task-id>-<slug>`, commit npr. `feat(content): add Example Bakery case study [<TASK-ID>]` (AGENTS.md §5).
2. PR sa screenshotovima i popisom onoga što nije provjereno. Dok je `draft: true`, Zijad pregleda na preview URL-u.
3. **Zijad odobrava svaki case study** prije merge-a.
4. Za objavu: `draft: false` i tačan `publishedAt`. Kasnije izmjene sadržaja dobijaju `updatedAt`.

## Česte greške

| Poruka ili simptom | Uzrok |
|---|---|
| `frontmatter slug "x" must match the folder name "y"` | `slug` i ime foldera se razlikuju |
| `Unknown field "…"` | tipfeler u imenu polja |
| build pada na sekcijama | `full`: naslov fali, ponovljen je ili ispremetan; `short`: tijelo ima `##` |
| `invalid content reference` | `testimonial` ili `client.logo` pokazuje na unos koji ne postoji |
| `content-guard: … placeholder(s) found` | ostao je `TODO(content)`, `lorem` ili `PLACEHOLDER` u `src/` |
| projekta nema na produkciji | `draft: true` |
