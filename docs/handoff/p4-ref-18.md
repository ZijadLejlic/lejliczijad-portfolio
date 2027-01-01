# P4.REF.18 — Motion & transitions refinement

Implementirano lokalno 30.12.2026. Status [~] do pregleda u browseru.

- `src/lib/motion-gsap.ts` (revealTween, followFlight) završava preskočeni ulaz preko onLeave i uklanja stare animacije naslova iz skupa za štampu. Trajanja su u tech.md §8.
- SelectedWork i ProjectCard koriste ease-out, 200 ms za opacity i strelicu, 400 ms za uvećanje do 1,04. Work preview na abort vraća početni izbor.
- `src/fx/transitions/controller.ts` (attachPageTransitions, createContentAnimator) otkazuje WAAPI animacije pri prekidu i završetku te odbacuje zakašnjele rezultate. Shared-element prelaz ostaje van obima jer aktivni FX preskače browserov snapshot, a prva kartica koristi WebGL. Nema potvrđene vizuelne koristi od zasebne tranzicije.
- Prošlo 648 testova iz tests/unit/fx i ciljanih grupa motion, lifecycle, smooth-scroll, work-preview, selected-work i project-card uz Astro getViteConfig s configFile false bez Cloudflare plugina. Prošli typecheck, ciljani ESLint, Stylelint i Prettier.
- Puni check pada na skriptama u .output (14 grešaka, 10 upozorenja). Build blokira listen EPERM na 9229. Dev server i lokalni browseri se ne pokreću. Git ne dozvoljava index.lock pa nema commita ni PR-a.

Sljedeće provjeriti skok skrola u tests/e2e/scroll-motion.spec.ts, hover, fokus, prekide navigacije, povratak i konzolu na 375, 768, 1280 i 1920 px uz FX, ?fx=off i reduced motion. Snimiti video za PR.

```sh
pnpm check
pnpm build
pnpm test:e2e scroll-motion.spec.ts page-transition.spec.ts view-transitions.spec.ts fx-transition.spec.ts selected-work.spec.ts
```
