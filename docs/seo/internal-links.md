# Plan internog linkovanja (P2.SEO.04)

> Datum: 2026-12-30 · Vlasnik: SEO traka
> Pravila provjerava `tests/unit/content/internal-links.test.ts` (dio `pnpm check`). Siročad i pokvarene linkove u buildu hvataju `check:headings` i `check:links`.

## 1. Pravila

| Sa | Na | Pravilo | Odakle link dolazi |
|---|---|---|---|
| Case study | Usluga | ≥ 1 | Polje `services` u projektu; kartica sa sažetkom linkuje svaku uslugu koja ima stranicu |
| Usluga | Case study | 1–3 | Polje `relatedProjects` u usluzi (kartice "Relevant projects") |
| Članak | Case study i usluga | ≥ 1 i ≥ 1 | Linkovi u tekstu članka (`/work/…`, `/services/…`) |
| Case study i usluga | Članak | automatski, najviše 3 najnovija | Blok "Related articles": svaki objavljen članak koji u tekstu linkuje na tu stranicu |

- Veza je uzajamna: projekat iz `relatedProjects` mora tu uslugu imati u svom polju `services`.
- Svaki case study mora biti na bar jednoj stranici usluge.
- Usluga bez stranice (danas AI integration) ostaje običan tekst dok stranica ne postoji.

## 2. Matrica: usluga ↔ case study

**↔** linkuju se u oba smjera · **→** samo case study linkuje na uslugu (usluga prikazuje najviše 3 projekta)

| Case study | Web app | Website | Promo videos | Educational videos | SEO |
|---|---|---|---|---|---|
| Avicena | ↔ | → | | | |
| Karamujić Petrol | ↔ | → | | | |
| Limont | → | → | ↔ | | ↔ |
| KP Bau | → | → | ↔ | | |
| Rezervacija | ↔ | → | ↔ | | → |
| Aligner | | ↔ | | ↔ | |
| APS Aluminium | | ↔ | | | ↔ |
| Promax Home | | ↔ | | | ↔ |

## 3. Članci

Nijedan još nije objavljen. Stanje u njihovim PR-ovima na dan 2026-12-30:

| Članak | Case study | Usluga |
|---|---|---|
| `digitizing-a-dental-clinic` (P2.BLOG.05) | Avicena | Web app (lokalni commit na grani članka, još nije pushan) |
| `custom-web-app-cost` (P2.BLOG.06) | Avicena | Web app |
| `booking-system-people-use` (P2.BLOG.07) | Rezervacija, Avicena | Web app |

## 4. Ostalo

- `/lab/face-scan-explained` je imao link samo s `/lab` (nalaz 1 u [audit.md](audit.md)); drugi link je u uvodu stranice `/services/website-development`.
- Usluge se međusobno linkuju u uvodnom tekstu (npr. Website ↔ SEO, Promo ↔ Educational videos).
