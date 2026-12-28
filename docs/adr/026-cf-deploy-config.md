# ADR-026 · `cloudflare.config.ts` i `cf` umjesto `wrangler.jsonc` i `wrangler deploy`

- **Status:** Proposed (postaje Accepted kad Zijad odobri merge PR-a 260)
- **Datum:** 2026-12-28
- **Task:** nadogradnja `@astrojs/cloudflare` 14 → 15 (Dependabot PR 260)
- **Mijenja:** ADR-016 (samo komande i mjesto konfiguracije; pravilo o odvojenim preview resursima ostaje)

## Kontekst
`@astrojs/cloudflare` 15 koristi `@cloudflare/vite-plugin` 2. On više ne čita Wrangler konfiguraciju: build pada dok postoji samo `wrangler.jsonc`. Podešavanja se čitaju iz `cloudflare.config.ts`, a deploy radi novi Cloudflareov CLI `cf`.

## Odluka
- Podešavanja Workera su u `cloudflare.config.ts`. `wrangler.jsonc` je obrisan.
- `cf` 1.4.0 (devDependency, MIT ili Apache-2.0, ne ulazi u browser ni u Worker) radi produkcijski deploy (`cf deploy --prebuilt`), preview (`cf previews deploy --prebuilt`) i brisanje previewa (`cf previews delete`).
- Preview build se pravi s `CLOUDFLARE_PREVIEW_BUILD=true`. Tada je `isPreview` u konfiguraciji `true` i build dobija preview KV i rate limit namespaceove. `cf deploy` odbija preview build, a `cf previews deploy` odbija svaki drugi. `tests/unit/ci/preview-isolation.test.ts` pada ako preview i produkcija dijele resurs.
- `wrangler` ostaje devDependency za ono što `cf` nema ili nema tako jednostavno: `rollback`, `tail`, `secret put` i `preview secret put`. Bez konfiguracije u repou te komande traže ime Workera (`--name lejliczijad`).
- Secreti se ne deklarišu za deploy, jer deploy pada ako deklarisan secret ne postoji na Cloudflareu. Deklarišu se samo kad postoji lokalni `.dev.vars`; bez toga Worker lokalno ne dobija njegove vrijednosti.
- `build.sourcemap: false` u `astro.config.ts`. Plugin inače pravi source mape Workera kad je uključen Observability, a `cf deploy` ih uploaduje.

## Posljedice
- Build izlaz je u `.cloudflare/output/v1` (stranice u `workers/default/assets`), a ne u `dist/`. `outDir` na to ne utiče. Putanja za provjere je na jednom mjestu, u `scripts/checks/build-output.ts`.
- `cf deploy` u CI-u je stroži od `wrangler deploy`: ako je Worker u međuvremenu mijenjan u dashboardu ili preko API-ja, deploy se prekida umjesto da pregazi izmjenu. Stara verzija ostaje živa. Postupak je u `docs/runbook.md` §2.3.
- Previewi više nemaju vlastitu poruku s brojem PR-a (`cf previews deploy` nema `--message`).
- Povratak na staro je revert PR-a 260: vraća adapter 14, `wrangler.jsonc` i `wrangler deploy`.
