# P1.FX.14: particle page transition

Home → Contact → Home → Back, on the dev server (`/?fx=high`), Playwright Chromium on Windows with
a hardware GPU (NVIDIA, ANGLE D3D11), 1280×800, recorded by Playwright and re-encoded to 960×600.
The Astro dev toolbar is visible at the bottom; it is not part of the site.

| File | What it shows |
| --- | --- |
| `page-transition.webm` | The whole run: three navigations, each out → swap → in. |
| `before.png` | Home at rest, before the click. |
| `out.png` | Mid `transition-out`: the hero copy and the head fade and shrink into the vortex, which speeds up and pulls in. |
| `in.png` | End of `transition-in`: Contact has grown back out of the vortex, which is still drawn in tight. |

Timing (measured in the browser pane, Chromium, dev server): click → `astro:after-preparation`
315 ms (navigation waited for the out half, cap 350 ms), swap at ~375 ms, phases done at ~665 ms.
The canvas is the same element after the swap and keeps `data-fx-status="running"`.

Values: out 300 ms (`--ease-in-out`), content to opacity 0 and scale 0.94 toward the viewport
centre; in 350 ms (`--ease-out`), content from opacity 0 and scale 1.03. The vortex uses the
`transition-out` and `transition-in` presets from P1.FX.13 unchanged (speed ×3, swirl ×2.2,
attract 1; then speed ×1.6, swirl ×1.4, attract 0.3), then tweens to the page state over 700 ms.
These are first values; they change with Zijad's review of the video.
