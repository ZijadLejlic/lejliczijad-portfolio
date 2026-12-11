# P1.FX.20: Particle "404"

Dev server (`astro dev`, pa se na dnu vidi Astro toolbar), headed Chromium na Apple M4, `?intro=on`. "Forming" je snimljen ~1,1 s nakon početka intra, "drawn" kad je tekst složen, a "fallback" uz `?fx=off` (isto kao bez JS-a, uz reduced motion i na `static` tieru).

| Širina | Intro (čestice lete iz vortexa) | Složeno | Fallback bez FX-a |
|---|---|---|---|
| 1280 × 800 | [desktop-1280-forming.jpg](desktop-1280-forming.jpg) | [desktop-1280-drawn.jpg](desktop-1280-drawn.jpg) | [desktop-1280-fallback.jpg](desktop-1280-fallback.jpg) |
| 375 × 812 | [mobile-375-forming.jpg](mobile-375-forming.jpg) | [mobile-375-drawn.jpg](mobile-375-drawn.jpg) | [mobile-375-fallback.jpg](mobile-375-fallback.jpg) |

- Čestice kreću iz diska vortexa i slijeću s lijeva na desno (prva "4", pa "0", pa druga "4"); cijeli intro traje 2,2 s.
- Boje su kao u vortexu: bijelo i sivo, ~3 % akcentno plave. Veličina tačke prati razmak između tačaka na ekranu (1,25–3,5 CSS px), pa su cifre jednako guste na telefonu i na širokom ekranu.
- Izmjereno: 60 FPS na high tieru, i tokom intra i poslije; 0 layout shifta; 0 horizontalnog skrola na 375, 768, 1280 i 1920 px.
