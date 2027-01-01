# P4.REF.02 — Hero copy refinement

Status: odobreni copy implementiran; provjera nije završena. Zijad je 29.12.2026. odobrio varijantu A i nastavak na istoj grani kao Task 01.

## Tri varijante

### A — Odabrana

**One developer. The whole product.**

I build web apps that help your team track orders and inventory, and websites where customers can browse your products and request a quote.

### B — Poslovni problem

**Still writing invoices by hand?**

I build web apps that generate PDF invoices and websites where customers can request a quote.

### C — Lični pristup

**I’m Zijad Lejlić, your web developer.**

I’ve built a scheduling app for a dental clinic and a product catalog website for a furniture maker. What would help your business?

Primjeri iz postojećih projekata Karamujić Petrol, Promax Home, Limont i Avicena. Video usluga ostaje u ponudi; SEO meta podaci i vizuelni smjer nisu mijenjani.

## Implementacija

- `src/components/sections/hero.ts`: novi lead, postojeći H1.
- Primarni CTA `Book a call` → `/contact`; sekundarni `View work` → `/work`. Bez izmjena navigacije, FX-a ili CSS-a.
- `tests/e2e/hero.spec.ts`: dodana provjera doslovnog odobrenog podnaslova. Postojeći test preloma pokriva širine 320, 375, 768, 1024, 1280 i 1920 px.

## Provjera i nastavak

Ciljani ESLint, Prettier i `git diff --check` prolaze. Direktno pokretanje Chromiuma blokirano je greškom `MachPortRendezvousServer: Permission denied (1100)`. Prelomi i vizuelni pregled nisu potvrđeni. `pnpm check` staje na postojećim ESLint greškama u `.output/hero-prijedlog/` i `.output/orbita-prijedlog/` (14 grešaka, 10 upozorenja); ovi fajlovi nisu mijenjani.

Nakon što je dev server dostupan, za Task 01 i 02 zajedno pokrenuti `pnpm check`, `pnpm build`, `pnpm test:e2e:fast tests/e2e/hero.spec.ts` i pregledati hero na 375, 768, 1280 i 1920 px, uz dodatnu provjeru na 320 px i kompaktnim telefonima. Tek tada označiti `[x]`. Commit/PR nisu napravljeni u ovoj sesiji.
