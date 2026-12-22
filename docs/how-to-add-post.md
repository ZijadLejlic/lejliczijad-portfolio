# Kako dodati članak na `/blog`

Vodič za objavu novog članka (P3.DOC.02). Primjer koristi **izmišljeni** članak „How a bakery takes orders online“: služi samo da pokaže format i ne smije se objaviti.

Pozadina: polja su u [tech.md §5.2](../tech.md#52-ostale-kolekcije), pravila šablona i listinga u §5.4. Ako se vodič i shema (`src/content/schemas/posts.ts`) raziđu, važi shema.

Članak je jedan folder u `src/content/posts/`. Iz njega nastaju stranica `/blog/<slug>`, kartica na `/blog`, stranice tagova, unos u `/rss.xml`, OG slika, JSON-LD i sitemap. Rute i komponente ne diraš.

## 1. Pripremi sadržaj

- **Ništa ne izmišljaj** (AGENTS.md §7): svaka brojka i tvrdnja o projektu ima izvor u `content/intake/*`. Ono što ne znaš ostaje `TODO(content): …`, a produkcijski build tada pada, i kad je članak `draft`.
- US English, prvo lice jednine, kratke rečenice, bez buzzworda.
- Odaberi **jednu primarnu ključnu riječ** koju nema nijedna druga stranica ([keyword mapa](seo/keyword-map.md)). Članak cilja informativne upite, a ne primarne riječi usluga; prema usluzi linkuje.

## 2. Odluči slug i tagove

- `slug` je kebab-case, na engleskom, bez datuma (`2027` je dozvoljeno, `2027-01` nije). To je ime foldera i URL, i **ne mijenja se nakon objave**.
- `tags` su kebab-case, npr. `web-apps`. Svaki tag dobija svoju indeksiranu stranicu `/blog/tag/<tag>`, pa prvo koristi postojeće i drži ih kratkim (dug tag ruši build zbog dužine naslova).

Primjer: `bakery-online-orders`, tag `websites`.

## 3. Pripremi slike

| Slika | Veličina | Gdje se vidi |
|---|---|---|
| `cover.webp` | 1600 × 900 | hero članka (16:9) i kartica na `/blog` (16:10, reže se sa strane) |
| slike u tekstu | do 1600 px širine | unutar članka |

- WebP, po mogućnosti do ~150 KB. AVIF i manje širine za cover pravi build.
- Bitan sadržaj drži dalje od rubova covera.
- **Bez ličnih podataka** krajnjih korisnika na screenshotovima.
- Slike stoje u folderu članka, ne u `public/`. OG slika se generiše sama.

```
src/content/posts/bakery-online-orders/
├─ index.mdx
├─ cover.webp
└─ order-form.webp
```

## 4. Napiši frontmatter

`src/content/posts/bakery-online-orders/index.mdx`:

```yaml
---
slug: bakery-online-orders
title: 'How a bakery takes orders online'
description: A short example post that shows how an order form replaces phone calls in a small bakery.
publishedAt: 2026-12-22
tags: [websites]
cover: ./cover.webp
coverAlt: Order form of a bakery website on a laptop screen, next to a tray of bread rolls.
seo:
  title: 'Online Order Form for a Bakery: an Example'
  description: 'An example article about taking bakery orders online: what the order form asks, where the order goes and what the owner no longer does by phone.'
  keywords:
    - online order form for a bakery
draft: true
---
```

| Polje | Pravilo |
|---|---|
| `title` | `h1` na stranici i naslov kartice |
| `description` | ≤ 160 znakova; hero, kartica i RSS |
| `seo.title` / `seo.description` | ≤ 60 / 140–160 znakova |
| `seo.keywords` | prva je primarna |
| `publishedAt` | `YYYY-MM-DD`; određuje redoslijed (najnoviji prvi) |
| `updatedAt` | opciono; upiši kod značajne izmjene, ne prije `publishedAt` |
| `tags` | bar jedan, bez duplikata |
| `relatedProjects` | opciono, lista slugova iz `src/content/projects/`; za sada se ne prikazuje na stranici |
| `draft` | `true` se vidi na dev serveru i preview deployu, nikad na produkciji |

Autora, vrijeme čitanja i „Keep reading“ (članci sa zajedničkim tagovima) računa šablon. Nepoznato ili pogrešno napisano polje ruši build s imenom polja.

## 5. Napiši tijelo

Običan Markdown ispod frontmattera:

````mdx
Orders by phone get lost. This example shows what changes when customers write them down themselves.

## What the form asks

The form has only the fields the owner needs: the cake, the date and a phone number.

![Order form with fields for the cake, the pickup date and a phone number.](./order-form.webp)

## Where the order goes

Each order arrives by email, so nothing depends on someone remembering a phone call.

## What changed

The website is one part of the job. I described a real one in the [Promax Home case study](/work/promax-home). If you want something similar, [get in touch](/contact).
````

- Naslovi su `##` i `###`, bez preskakanja. `#` ne piši (`h1` pravi šablon). Sadržaj („On this page“) se pojavi kad ima najmanje 3 takva naslova.
- Svaka slika ima opisni `alt`.
- **Blokove koda za sada ne koristi:** Shiki na `<pre>` stavlja `style` atribut, pa `pnpm check:html` (i CI) padaju na `no-inline-style`. Inline `kod` radi. Kad se provjera popravi, obriši ovu stavku.
- **Interni linkovi:** najmanje dva iz teksta, npr. na case study i uslugu ili `/contact` (AGENTS.md §8). Linkuj samo stranice koje postoje.
- Ne piši CTA ni povezane članke, to dodaje šablon.
- Ne importuj komponente: tijelo ide i u RSS, gdje su provjereni samo Markdown elementi.

## 6. Dodaj ključne riječi i test

1. `src/data/keyword-map.ts`: novi red. Uz **prvi** članak dodaj i `'article'` u uniju `kind` u istom fajlu.

   ```ts
   {
     path: '/blog/bakery-online-orders',
     kind: 'article',
     primary: 'online order form for a bakery',
     secondary: [],
   },
   ```

2. `docs/seo/keyword-map.md` §2: isti red u tabeli.
3. `tests/overflow/overflow.spec.ts`: dodaj `{ name: 'bakery post', path: '/blog/bakery-online-orders' }` u `PAGES`.

## 7. Provjeri lokalno

Potrebni su Node i `.env` po [dev-setup-windows.md](dev-setup-windows.md).

```powershell
pnpm dev
```

Otvori `http://localhost:4321/blog` i `http://localhost:4321/blog/bakery-online-orders` na 375 i 1280 px: cover i slike, sadržaj, linkovi, konzola bez grešaka. Pogledaj i `http://localhost:4321/rss.xml`.

Zatim:

```powershell
pnpm check
```

```powershell
pnpm build
```

```powershell
pnpm check:headings
```

```powershell
pnpm check:links
```

```powershell
pnpm check:html
```

Prije objave pokreni provjeru placeholdera; u njenom izvještaju ne smije biti nijedan tvoj fajl:

```powershell
pnpm check:content
```

## 8. PR i objava

1. Grana `content/<task-id>-<slug>`, commit npr. `feat(blog): add bakery ordering article [<TASK-ID>]` (AGENTS.md §5).
2. PR sa screenshotovima i popisom onoga što nije provjereno. Dok je `draft: true`, Zijad pregleda na preview URL-u.
3. **Zijad odobrava članak** prije merge-a.
4. Za objavu: `draft: false` i `publishedAt` na dan objave.
5. Poslije deploya provjeri stranicu i `/rss.xml` na produkciji, pa stranicu u [Rich Results Testu](https://search.google.com/test/rich-results).

## Česte greške

| Poruka ili simptom | Uzrok |
|---|---|
| `slug "x" must match the file name "y"` | `slug` i ime foldera se razlikuju |
| `slug must not contain a date` | godina i mjesec u slugu |
| `Unknown field "…"` | tipfeler u imenu polja |
| `seo.description must be 140–160 characters` | prekratak ili predug meta opis |
| `no-inline-style` u `check:html` | blok koda u članku (korak 5) |
| `content-guard: … placeholder(s) found` | ostao je `TODO(content)`, `lorem` ili `PLACEHOLDER` u `src/` |
| članka nema na produkciji | `draft: true` |
