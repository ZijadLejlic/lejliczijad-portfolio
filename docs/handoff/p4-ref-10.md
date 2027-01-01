# P4.REF.10 — Selected Work

Zijad je 30.12.2026. odabrao A iz docs/design/p4-ref-10. Priloženi JPG-ovi su prijedlozi prije implementacije. Na Home su istaknuti Avicena i Karamujić Petrol prema preporuci uz A. Work zadržava svoj redoslijed.

- SelectedWork.astro:45 prikazuje do pet direktnih linkova sa slikama i na mobilnom prikazu. Velike kartice koriste metriku ili outcome iz MDX-a. Približna vrijednost ostaje označena. Ostale tri imaju sličicu i opis.
- work-preview.ts:20 daje prednost fokusu nad hoverom. Skrol upravlja orbitom. pictures.ts:225 zadržava jednu WebGL plohu uz prvu karticu i mijenja cover u detalj te kartice. Druga koristi CSS. Bez JS-a ostaju slike i linkovi.
- 39 testova prolazi u izolovanom Vitestu s Astro getViteConfig i configFile false bez Cloudflare adaptera. Ciljani ESLint, Stylelint, Prettier i pnpm typecheck prolaze (2 ranija hinta). Git indeks je read-only, nema commita ni PR-a.
- pnpm check pada u .output/ (14 grešaka i 10 upozorenja). Build i puni E2E staju na listen EPERM 0.0.0.0:9229. Brzi E2E nema spreman dev server. Nema potvrde browsera, GPU-a ni CI-a.

Sljedeće u okruženju s dozvolom za lokalni server pokrenuti:

```sh
pnpm check
pnpm test:unit tests/unit/components/{selected-work,work-preview}.test.ts tests/unit/fx/{pictures,orbit,flight-stage}.test.ts
pnpm build
pnpm test:e2e tests/e2e/{selected-work,fx-pictures,home-orbit,fx-flight}.spec.ts
```

Provjeriti 375/768/1280/1920 px, tastaturu, touch, bez JS-a, reduced motion, fx=off, konzolu, FPS i povratak slike nakon gubitka WebGL konteksta. Snimiti tranziciju i provjeriti vizuelne baseline prije PR-a.
