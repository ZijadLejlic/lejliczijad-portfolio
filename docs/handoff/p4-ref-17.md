# P4.REF.17 — Adaptive particle intensity

Varijanta A implementirana 30.12.2026. Status [~] do provjere na GPU-u.

- `src/fx/vortex/orbit.ts` koristi postojeće granice sekcija, interpolira intenzitet i resetuje ga izvan Home. `src/fx/index.ts` prosljeđuje faktor u `particles.ts`. Nema dodatne petlje, DOM mjerenja, shadera ni GPU resursa. Vrijednosti su u tech.md §7.3.
- Izolovani Vitest bez Cloudflare plugina prolazi (584 FX testa). Testovi pokrivaju simulirane korake na 30/60/120 FPS, pauzu, promjenu stranice, opacity i ponovno korištenje geometrije na high/medium/low, te postojeću logiku static, reduced motion i off. Typecheck i ciljani ESLint i Prettier prolaze.
- Puni check pada u postojećim backup skriptama pod .output/ (14 grešaka, 10 upozorenja). Build i Playwright zaustavlja listen EPERM na 9229, dev port 4321 je takođe blokiran. Headed Chromium ne može pokrenuti Crashpad. Git metadata je read-only, bez commita ili PR-a.
- Sljedeće pokrenuti na mašini sa hardverskim WebGL-om, pregledati FPS priloge iz fx-intensity i izvještaj fx-memory (50 navigacija i 10 min mirovanja). Potvrditi prikaz na 375, 768, 1280 i 1920 px, povratak kroz sekcije, tastaturu, kontrast, konzolu, overflow, reduced motion i ?fx=off. Snimiti prelaze za PR. Nema mjerenja stvarnog FPS-a ili memorije iz ove sesije.

```sh
pnpm check
pnpm build
pnpm exec playwright test tests/e2e/fx-{intensity,boot,transition,shield,face-dissolve,loop,vortex}.spec.ts --headed --workers=1
pnpm exec playwright test tests/e2e/fx-memory.spec.ts --project=chromium --headed --workers=1
```
