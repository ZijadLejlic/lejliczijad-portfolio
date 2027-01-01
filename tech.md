# Tehnička specifikacija: lejliczijad.com

> Verzija 1.0 · 23.11.2026 · Prati [prd.md](prd.md) · Pravila rada su u [AGENTS.md](AGENTS.md)
>
> Ovaj dokument je **izvor istine za tehničke odluke**. Promjena odluke ide kroz ADR (§20) i Zijadovo odobrenje.
> Tamo gdje piše **"provjeriti pri implementaciji"**, agent mora potvrditi tačnu vrijednost u zvaničnoj dokumentaciji, a ne iz sjećanja.

---

## Sadržaj
1. [Pregled arhitekture](#1-pregled-arhitekture)
2. [Stack](#2-stack)
3. [Struktura repozitorija](#3-struktura-repozitorija)
4. [Rendering, rute i build](#4-rendering-rute-i-build)
5. [Content model](#5-content-model)
6. [Dizajn tokeni](#6-dizajn-tokeni)
7. [WebGL / FX arhitektura](#7-webgl--fx-arhitektura)
8. [Animacije i interakcije](#8-animacije-i-interakcije)
9. [API specifikacija](#9-api-specifikacija)
10. [Email](#10-email)
11. [Kalkulator procjene](#11-kalkulator-procjene)
12. [SEO implementacija](#12-seo-implementacija)
13. [Sigurnost](#13-sigurnost)
14. [Performanse](#14-performanse)
15. [Treće strane i privatnost](#15-treće-strane-i-privatnost)
16. [Testiranje](#16-testiranje)
17. [CI/CD i okruženja](#17-cicd-i-okruženja)
18. [DNS i email zapisi](#18-dns-i-email-zapisi)
19. [Monitoring i operacije](#19-monitoring-i-operacije)
20. [ADR: zapisi arhitektonskih odluka](#20-adr-zapisi-arhitektonskih-odluka)

---

## 1. Pregled arhitekture

```
                         ┌──────────────────────────── Cloudflare ────────────────────────────┐
 Browser ── HTTPS ──►    │  DNS · TLS 1.3 · WAF · Bot Fight · Edge rate limit · CDN cache     │
                         │                                                                    │
                         │  Worker "lejliczijad"  (Workers + Static Assets)                   │
                         │   ├─ /*        → statični HTML/CSS/JS/slike iz dist/ (bez Workera) │
                         │   └─ /api/*    → Astro server endpoints (prerender = false)        │
                         │                   ├─ zod validacija                                │
                         │                   ├─ Turnstile siteverify ───────► challenges.cf   │
                         │                   ├─ Rate Limiting binding + KV (dnevni limit)     │
                         │                   ├─ R2 (privatni bucket: lead magnet PDF)         │
                         │                   └─ Resend API ─────────────────► email           │
                         └────────────────────────────────────────────────────────────────────┘
 Treće strane (samo na klik ili defer):  Cal.com embed · youtube-nocookie · Umami Cloud · CF Web Analytics
 Email sanduče: Hostinger (support@lejliczijad.com) · MX ostaje na Hostingeru
```

**Principi:**
1. **Static-first.** Svaka stranica je prerenderovan HTML. Server kod postoji samo za `/api/*`.
2. **Nema baze i nema sesija.** Zato nema SQL injectiona, session hijackinga ni "auth" površine napada.
3. **Progresivno poboljšanje.** Sadržaj radi bez JS-a. FX, animacije i islands su dodatak.
4. **Ne vjeruj klijentu.** Server validira sve i ponovo računa sve (npr. procjenu).
5. **Zero third-party by default.** Ništa treće strane se ne učitava bez korisnikove akcije, osim analitike bez kolačića.

---

## 2. Stack

> Verzije se **pinuju tačno** (`"astro": "x.y.z"`, bez `^`) na najnoviju stabilnu u trenutku scaffolda (P1.ENV.01) i bilježe se u ADR-001.

| Sloj | Tehnologija | Napomena |
|---|---|---|
| Runtime | Node.js LTS (`.nvmrc`), pnpm (`packageManager` polje) | Corepack |
| Framework | **Astro** (najnovija stabilna) | `output: 'static'` + endpointi s `prerender = false` |
| Adapter | `@astrojs/cloudflare` | Workers + Static Assets |
| Islands | **Svelte 5** (`@astrojs/svelte`) | Samo za eventualne buduće islands. Kontakt forma, filter, Lab eksperiment i kalkulator su Astro + vanilla TS (§6.3, §5.7, §5.6, [ADR-027](docs/adr/027-estimate-astro-vanilla.md)); `@astrojs/svelte` nije podešen |
| Sadržaj | `@astrojs/mdx`, Content Layer (`src/content.config.ts`) s zod shemama | |
| 3D/FX | **three.js** (moduli: WebGLRenderer, BufferGeometry, ShaderMaterial, `GPUComputationRenderer` iz `three/addons`, `MeshSurfaceSampler`) | Lijeno učitavanje |
| GPU tier | `@pmndrs/detect-gpu` (novo ime paketa `detect-gpu`) | Lijeno; benchmark tabele se bundluju iz `node_modules`, ne s unpkg-a (P1.FX.01) |
| Animacije | **GSAP** (core, ScrollTrigger, SplitText, Flip) | "Standard no-charge" licenca (besplatna, uključujući sve pluginove), izuzetak od AGENTS.md §11 ([ADR-019](docs/adr/019-gsap-license.md)); lijeno, nikad u početnom bundleu |
| Smooth scroll | **Lenis** | Samo desktop, bez reduced motion |
| Validacija | **zod** | Dijeljene sheme klijent/server u `src/server/schemas` |
| Email | **Resend** (REST preko `fetch`, bez SDK-a ako to smanjuje bundle) | |
| Anti-bot | **Cloudflare Turnstile** | managed mode |
| OG slike | `satori` + `@resvg/resvg-js` (build-time) | MPL-2.0, dozvoljeno samo za build ([ADR-018](docs/adr/018-og-images-satori-resvg.md)) |
| Slike | `astro:assets` (sharp) | AVIF + WebP |
| Kod u blogu | Shiki (ugrađen u Astro) | Tema usklađena s tokenima |
| Sitemap | `@astrojs/sitemap` | |
| Video | `VideoPlayer` (kontrole browsera), fajlovi na sajtu | [ADR-029](docs/adr/029-self-hosted-video.md); `LiteYouTube` ostaje za intro video |
| Testovi | Vitest, `@cloudflare/vitest-plugin` (novo ime za `@cloudflare/vitest-pool-workers`), Playwright, `@axe-core/playwright`, Lighthouse CI, `html-validate`, `linkinator` | |
| Kvalitet | ESLint (flat), Prettier, Stylelint, TypeScript strict, Husky, lint-staged, commitlint | |
| Sigurnost u CI-u | gitleaks, CodeQL, `pnpm audit`, OWASP ZAP (docker), nuclei | |
| Face pipeline | Blender (headless, Python) + Node skripta | Lokalno, ne u CI-u |
| Fontovi | **Clash Display** (naslovi), **Satoshi** (tekst), **JetBrains Mono** (labele i brojevi) | Fontshare (ITF Free Font License) + OFL; licence provjeriti i zapisati u `docs/licenses.md` |

**Zabranjeno bez ADR-a:** jQuery, Bootstrap, Tailwind, React (osim ako ADR ne kaže drugačije), bilo koji UI kit, CSS-in-JS runtime, Google Fonts CDN, Google Analytics, bilo koji tracking pixel.

---

## 3. Struktura repozitorija

```
lejliczijad-portfolio/
├─ AGENTS.md  CLAUDE.md  prd.md  tech.md  README.md  CHANGELOG.md
├─ astro.config.ts
├─ cloudflare.config.ts
├─ package.json  pnpm-lock.yaml  tsconfig.json  .nvmrc  .editorconfig
├─ eslint.config.js  .prettierrc  .stylelintrc.json  commitlint.config.js  lint-staged.config.js
├─ .husky/ pre-commit  commit-msg
├─ lighthouserc.json  playwright.config.ts  vitest.config.ts
├─ .github/
│  ├─ workflows/ ci.yml  security.yml  deploy.yml  lighthouse.yml  zap.yml
│  ├─ PULL_REQUEST_TEMPLATE.md  ISSUE_TEMPLATE/  CODEOWNERS  dependabot.yml
├─ content/
│  └─ intake/                 # privatni repo lejliczijad-private (P1.ENV.21), u .gitignore; NE ulazi u build
│     ├─ project-questionnaire.md  <projekat>-notes.md  short-projects.md
│     ├─ testimonials/  logos/  photo/  assets/<projekat>/
│     └─ _raw/                # .gitignore: sken, sirovi video, veliki fajlovi
├─ docs/
│  ├─ dns-backup.md  dns-plan.md  face-scan-guide.md  intro-video-script.md  licenses.md
│  ├─ seo/ keywords.md  competitors.md  content-calendar.md
│  ├─ security/ threat-model.md  pentest-report.md  secrets-rotation.md
│  └─ runbook.md  how-to-add-project.md  how-to-add-post.md
├─ scripts/
│  ├─ face/ prepare.py  sample.ts  placeholder.ts
│  ├─ og/ generate.ts
│  ├─ lab/ face-scan-cover.ts
│  ├─ pdf/ resume.ts  guide.ts  guide-html.ts  guide-markdown.ts  guide.css
│  └─ checks/ content-guard.ts  content-references.ts  initial-js.ts  headings.ts  dist-leaks.ts  overflow-report.ts
├─ public/
│  ├─ _headers                # security i cache headeri
│  ├─ favicon.svg  favicon-32.png  apple-touch-icon.png  icon-192.png  icon-512.png
│  ├─ site.webmanifest
│  └─ .well-known/security.txt
├─ src/
│  ├─ assets/
│  │  ├─ fonts/               # woff2 (+ TTF samo za OG slike, ADR-018); Clash/Satoshi originalni, bez subseta (ADR-013), ne commituju se, preuzima ih `pnpm install` (ADR-017)
│  │  ├─ images/              # globalne slike
│  │  └─ fx/ face.bin  vortex-poster-landscape.avif  vortex-poster-portrait.avif  {head,windows,layers,path-wide,path-tall,bars,calendar}-poster.avif
│  ├─ components/
│  │  ├─ ui/                  # Button, Link, Tag, Badge, Icon, Modal, Accordion …
│  │  ├─ layout/              # Header, MobileMenu, Footer, SEO, SkipLink, Breadcrumbs, Analytics
│  │  ├─ sections/            # Hero, ContactForm (+ contact-form.ts, controller, turnstile*.ts), WorkFilter (+ work-filter*.ts), LogoMarquee, SelectedWork …
│  │  ├─ case-study/          # Summary, Feature, ArchitectureDiagram, Metric …
│  │  ├─ lab/                 # LabCard, FaceScanExplained (+ face-scan.ts, face-scan-render.ts, controller)
│  │  ├─ forms/               # polja (Astro: Input, Textarea, Select, Checkbox, RadioCard, FieldGroup, FieldError, FormStatus + form.ts, form-dom.ts)
│  │  └─ media/               # Picture, VideoPlayer, LiteYouTube, BeforeAfter, HoverVideo
│  ├─ content/
│  │  ├─ projects/<slug>/index.mdx + images/
│  │  ├─ posts/<slug>/index.mdx + images/
│  │  ├─ services/<slug>.mdx
│  │  ├─ lab/<slug>.mdx
│  │  ├─ testimonials/<id>.json
│  │  ├─ clients/<id>.json
│  │  └─ faq/<group>.json
│  ├─ content.config.ts
│  ├─ data/ site.ts  nav.ts  pricing.ts  resume.ts  legal.ts
│  ├─ fx/
│  │  ├─ boot.ts              # jedini FX kod u početnom bundleu: load + idle → import('./index')
│  │  ├─ index.ts             # javni API: initFx(), fx.setState(), fx.dispose()
│  │  ├─ core/ capabilities.ts  renderer.ts  loop.ts  quality.ts  state.ts  input.ts
│  │  ├─ vortex/ simulation.ts  particles.ts  mouse.ts  scroll.ts  view.ts  shields.ts  orbit.ts
│  │  ├─ flight/ stage.ts  anchor.ts
│  │  ├─ pictures/ pictures.ts  morph.ts  panel.ts  anchor.ts
│  │  ├─ face/ loader.ts  points.ts  hero.ts  hero-anchor.ts  intro.ts  turn.ts  scatter.ts  dissolve.ts
│  │  ├─ glyphs/ anchor.ts  sample.ts  points.ts  glyphs.ts
│  │  ├─ transitions/ controller.ts
│  │  ├─ cursor/ cursor.ts  magnetic.ts
│  │  ├─ shaders/ *.glsl      # importovani kao string (vite ?raw)
│  │  └─ debug/ mount.ts  panel.ts
│  ├─ layouts/ BaseLayout.astro  CaseStudyLayout.astro  WorkIndexLayout.astro  PostLayout.astro  LegalLayout.astro  (+ case-study.ts, work.ts, lab.ts)
│  ├─ lib/
│  │  ├─ seo/ meta.ts  schema.ts  og.ts
│  │  ├─ analytics.ts  umami.ts  motion.ts  motion-controller.ts  motion-gsap.ts  smooth-scroll.ts  smooth-scroll-controller.ts  lifecycle.ts  format.ts  dom.ts
│  ├─ pages/
│  │  ├─ index.astro  about.astro  process.astro  contact.astro  estimate.astro
│  │  ├─ resume.astro  faq.astro  privacy.astro  impressum.astro  terms.astro  404.astro
│  │  ├─ work/index.astro  work/[slug].astro
│  │  ├─ services/index.astro  services/[slug].astro
│  │  ├─ blog/[...page].astro  blog/tag/[tag]/[...page].astro  blog/[slug].astro
│  │  ├─ lab/index.astro  lab/[slug].astro
│  │  ├─ guide/web-app-cost.astro
│  │  ├─ rss.xml.ts  robots.txt.ts  llms.txt.ts  og/[...route].png.ts
│  │  ├─ _dev/ui.astro        # samo dev
│  │  ├─ media/[file].ts      # videi s podrškom za Range (§9.8)
│  │  └─ api/ contact.ts  estimate.ts  estimate/email.ts  lead.ts  guide/download.ts  csp-report.ts  health.ts
│  ├─ server/
│  │  ├─ schemas/ contact.ts  estimate.ts  estimate-email.ts  lead.ts
│  │  ├─ http.ts              # json(), error(), guards (method, content-type, origin, size)
│  │  ├─ turnstile.ts  ratelimit.ts  spam.ts  tokens.ts  email/ send.ts  templates/*.ts (contact-notify, contact-autoreply, brand)  escape.ts
│  │  └─ log.ts
│  ├─ styles/ tokens.css  reset.css  base.css  typography.css  utilities.css  prose.css  page-transition.css
│  └─ env.d.ts
└─ tests/
   ├─ unit/  api/  e2e/  visual/  a11y/  fixtures/
```

**Pravila:**
- `src/server/**` se nikad ne importuje iz klijentskog koda (ESLint `no-restricted-imports`). Izuzetak su `schemas/*`, koje su dijeljene.
- `content/intake/**` nikad ne ulazi u `dist/` (provjera `scripts/checks/dist-leaks.ts`) ni u ovaj repo. To je zaseban privatni repo `lejliczijad-private`, kloniran lokalno u `content/intake/` (P1.ENV.21). CI ga nema, pa build i testovi ne smiju zavisiti od njega.
- Jedna komponenta = jedan fajl. Ime komponente je PascalCase, sve ostalo kebab-case ili camelCase prema tipu fajla.
- **Path alias:** jedan alias `@/*` → `./src/*`, definisan samo u `tsconfig.json` (`compilerOptions.paths`). Astro (i Vite ispod njega) ga čita odatle, pa se ne duplira u `astro.config.ts`. Primjeri: `@/components/ui/Button.astro`, `@/lib/seo/meta`, `@/server/http`, `@/fx`. Vitest ga dobija preko `getViteConfig()` iz `astro/config` za projekat `unit`, a projekat `api` (workerd, bez Astro pluginova) preko Vite opcije `resolve.tsconfigPaths` (P1.ENV.08).
- Prazni folderi iz ove strukture se drže kroz `.gitkeep` dok ne dobiju prve fajlove; tada se `.gitkeep` briše.
- **Dev stranice (`/_dev/*`):** Astro ne rutira fajlove koji počinju s `_`, pa `src/pages/_dev/ui.astro` sam po sebi nije stranica. Integracija u `astro.config.ts` ga ubacuje (`injectRoute`) samo za `astro dev` i za build s `PUBLIC_DEPLOY_ENV` = `development` ili `preview` (`src/lib/dev-pages.ts`; nepoznata ili prazna vrijednost se tretira kao produkcija). Produkcijski build ga zato uopšte nema u `dist/`, a PR preview ga prikazuje (P1.DS.08, P1.DS.26). CI to dokazuje: drugi build s `PUBLIC_DEPLOY_ENV=production` (`--outDir dist-prod-check`) prolazi `pnpm check:dev-pages` (`scripts/checks/dist-dev-pages.ts`), koji pada na `_dev` folder ili fajl i na link `/_dev/` u tekstualnim fajlovima (HTML, sitemap).

---

## 4. Rendering, rute i build

- `astro.config.ts`: `site: 'https://lejliczijad.com'`, `trailingSlash: 'never'`, `build.format: 'file'`, `output: 'static'`, `adapter: cloudflare()`, `prefetch: { prefetchAll: false, defaultStrategy: 'hover' }`.
- **View Transitions (P1.LAY.07):** `BaseLayout` renderuje `<ClientRouter />` (`astro:transitions`), pa se navigacija na istom originu radi bez punog reloada (fallback `animate` za browsere bez View Transitions API-ja; uz reduced motion Astro gasi animacije). Element s istim `transition:persist` imenom na staroj i novoj stranici se prenosi kao isti DOM čvor: FX canvas koristi ime `FX_CANVAS_PERSIST` (`'fx-canvas'`, `src/lib/view-transitions.ts`), pa WebGL kontekst, renderer i petlja prežive navigaciju, a `initRenderer()`/`initLoop()` vraćaju postojeće instance (§7.1). FxCanvas (P1.FX.02) mora biti na svakoj stranici kroz BaseLayout pod tim imenom. Moduli skripti se izvršavaju jednom po dokumentu; kod koji mora raditi na svakoj stranici sluša `astro:page-load` (P1.LAY.08 uvodi `onPage()`). Prefetch: `prefetchAll` ostaje `false`, pa prefetchuju samo linkovi s `data-astro-prefetch`; `Link` ga stavlja na svaki interni link koji ne otvara novi tab (`prefetch` prop: `hover` default, `viewport`, `tap`, `load`, `false`). Astro preskače prefetch uz Save-Data i 2G. Dev stranica `/_dev/transitions/one|two` i `tests/e2e/view-transitions.spec.ts` provjeravaju da se renderer ne pravi ponovo (brojač init poziva ostaje 1 kroz 11 navigacija, uključujući Nazad) i da hover i viewport prefetch rade.
- Svaka ruta osim `/api/*` i `/media/*` je prerenderovana. Fajlovi tih ruta imaju `export const prerender = false`.
- Workers static assets: `html_handling: "drop-trailing-slash"`, `not_found_handling: "404-page"`. Worker se poziva **samo** za `/api/*` i `/media/*` (`runWorkerFirst`).
- **Worker (P1.ENV.13):** `cloudflare.config.ts` (ime `lejliczijad`, `entrypoint: "@astrojs/cloudflare/entrypoints/server"`, pinovan `compatibilityDate`, vars `CONTACT_TO` i `MAIL_FROM`, Workers Logs 100 %, bez source mapa; [ADR-026](docs/adr/026-cf-deploy-config.md)). `astro build` piše sve za deploy u `.cloudflare/output/v1` (statika u `workers/default/assets`), a `cf deploy --prebuilt` to uploaduje. Adapter: `imageService: 'compile'` (Sharp pri buildu, Worker ne transformiše slike, nema Images bindinga) i `session: false` (bez toga adapter dodaje i na deployu kreira `SESSION` KV). `compatibilityDate` ne smije biti noviji od workerd-a u `@cloudflare/vitest-plugin`, jer ga `vitest.config.ts` čita za projekat `api`. Cloudflare odbija `runWorkerFirst` bez Worker skripte, a adapter je pravi tek kad postoji ruta s `prerender = false`; zato `GET /api/health` (§9.6) postoji od P1.ENV.13. `version` je git SHA (`GITHUB_SHA` u CI-u, inače `git rev-parse`) preko `vite.define` (`__APP_VERSION__`).
- Redirecti su u `public/_redirects` (npr. `www` rješava Cloudflare Redirect Rule, a ne Worker). Trailing slash (P1.SEO.06): assets handler za `/x/` sam daje samo privremeni 307, pa pravilo `/*/ /:splat 301` u `_redirects` to pretvara u trajni 301 (query ostaje). `/index.html` i `/x.html` i dalje dobijaju 307 od assets handlera; canonical ih ionako normalizuje (§12.1). Provjera: `tests/e2e/trailing-slash.spec.ts` (samo nad buildom, ne `astro dev`).
- `PUBLIC_DEPLOY_ENV = production | preview | development`. Kad nije `production`: `<meta name="robots" content="noindex,nofollow">` na svim stranicama, `robots.txt` → `Disallow: /`, a analitika je isključena.
- Build koraci (`pnpm build`): `content-guard` (samo prod) → `astro check` → `astro build` → generisanje OG slika (integracija) → PDF resume → `dist-leaks` provjera. PDF vodiča **nije** build korak (§9.5).
- **Content guard (P1.ENV.18):** `pnpm build:prod` = `scripts/checks/content-guard.ts` → `astro build`. Guard skenira `src/` i `public/` (tekstualni fajlovi; bez `src/pages/_dev/`) i ruši build (exit 1, lista `fajl:linija:kolona`) ako nađe `TODO(content)`, `lorem` (bilo koja veličina slova) ili `PLACEHOLDER` (samo velikim slovima, da HTML atribut `placeholder` i imena poput `facePlaceholder` prođu). Samostalno: `pnpm check:content`. `pnpm build` i CI (preview) ga ne pokreću, da content-pending taskovi mogu na preview; produkcijski deploy (P1.ENV.14) mora koristiti `build:prod`.

---

## 5. Content model

> Implementacija je u `src/content.config.ts`. Ovdje su obavezna polja; sve sheme su `.strict()`.

### 5.1 `projects`
```ts
{
  title: string;                    // "Avicena — Polyclinic Management System"
  slug: string;                     // kebab-case, nepromjenjiv nakon lansiranja
  client: { name: string; country: string; industry: string; logo?: reference('clients') };
  type: 'app' | 'website' | 'video';
  format: 'full' | 'short';
  featured: boolean;                // u "Selected work"
  order: number;
  year: number;
  duration?: string;                // "4 months"
  role: string;                     // "Solo full-stack developer"
  services: Array<'web-app-development'|'website-development'|'promo-videos'|'educational-videos'|'seo'|'ai-integration'>;
  stack: string[];                  // ["Laravel","Vue","PostgreSQL"]
  heading: string;                  // ≤ 60 znakova, H1 case studyja: naziv i šta je napravljeno
  cardDescription: string;          // ≤ 80 znakova, kratka poslovna namjena za listing
  summary: string;                  // ≤ 160 znakova, koristi se i za meta description
  problem?: string;                 // ≤ 200 znakova, obavezan za format: full; "Problem" u sažetku na vrhu (P5.UP.11)
  outcome: string;                  // jednorečenični rezultat
  callQuestion: string;             // pitanje iznad dugmeta "Book a free intro call", između izjave i "Next project" (P5.UP.06)
  metrics?: Array<{ label: string; value: string; approximate: boolean; source: string }>; // source je obavezan (interno, ne prikazuje se)
  liveUrl?: string (url);
  preview?: boolean;                // liveUrl je preview: kartica piše "In preview", ne "Live" (P5.UP.14)
  cover: image();  coverAlt: string;
  thumb: image();  thumbAlt: string;
  hoverVideo?: string;              // putanja do mp4/webm
  youtubeId?: string;               // walkthrough ili glavni video
  videos?: Array<{                  // videi na samom sajtu (ADR-029)
    file: string;                   // ime fajla u public/video/, npr. "kp-bau.mp4"
    title: string; description: string;
    poster: image(); aspect: 'portrait' | 'landscape';
    durationSeconds: number;
    subtitles?: string;             // engleski .vtt u public/video/; obavezan kad neko govori
    addedAt: date;                  // uploadDate u JSON-LD
  }>;
  testimonial?: reference('testimonials');
  seo: { title: string (≤ 60); description: string (140–160); keywords: string[] };
  publishedAt: date; updatedAt?: date;
  draft: boolean;                   // draft se ne builda u produkciji
}
```

**Implementacija (P1.CNT.01):** shema je u `src/content/schemas/projects.ts` kao fabrika `projectSchema({ image, clientRef, testimonialRef })`, da je unit testovi (`tests/unit/content/projects-schema.test.ts`) mogu provjeriti bez Astro content layera; `src/content.config.ts` joj daje `image()` i `reference()`. Loader je `glob('*/index.mdx')` (zato `@astrojs/mdx`), a `projectIdFromEntry()` ruši build ako se `slug` i ime foldera razlikuju. Objekti su `z.strictObject` (zod 4 ekvivalent `.strict()`); nepoznato polje daje poruku s imenom polja. Dodatna pravila uz tabelu: kebab-case `slug`; `liveUrl` samo `https://`; `hoverVideo` je putanja iz `public/` (`/….mp4|webm`); `youtubeId` 11 znakova i obavezan za `type: video`; `services`, `stack` i `seo.keywords` neprazni i bez duplikata; `year` ≥ 2000 i ne poslije godine `publishedAt`; `updatedAt` ne prije `publishedAt`. `draft` se filtrira pri čitanju kolekcije (P1.WORK.01), ne u shemi. Reference na `clients` i `testimonials` rade od P1.CNT.02.

### 5.2 Ostale kolekcije
- **testimonials:** `{ id, quote (≤ 400), lang?: 'en'|'bs' (default 'en'), quoteEn? (≤ 500), author, role, company, photo?: image, linkedin?: url, projectRef?, videoYoutubeId?, rating?: 1..5, source: 'direct'|'clutch'|'google', date, consent: true }`. Build pada ako je `consent !== true`.
- **clients:** `{ id, name, logo: image | svg, url?, consent: true }`
- **videos:** `{ id, client, file, title, description, poster: image, aspect, durationSeconds, subtitles?, addedAt }`: videi klijenata bez projekta (P2.WORK.05); polja videa su ista kao u `projects.videos` (`videoShape`)
- **services:** `{ slug, title, h1, summary, deliverables[], audience[], process[], tech[], fromPrice?: number, relatedProjects: reference('projects')[], videos?: string[], faq: {q,a}[], seo }`
- **posts:** `{ title, slug, description, publishedAt, updatedAt?, tags[], cover, coverAlt, draft, seo, relatedProjects? }`
- **faq:** `{ group, items: {q, a, id}[] }`
- **lab:** `{ slug, title, description, tech[], component: string, cover, coverAlt, publishedAt }`

**Implementacija (P1.CNT.02):** svaka shema je fabrika u `src/content/schemas/<kolekcija>.ts` (kao `projects`), a zajednički dijelovi (`strictObject`, `uniqueList`, `seoSchema`, datumi, `idFromEntry`) su u `shared.ts`; testovi su u `tests/unit/content/`. Loaderi: `testimonials`, `clients`, `videos` i `faq` su `*.json`, `services` i `lab` su `*.mdx`, `posts` je `*/index.mdx`. ID unosa je ime fajla (ili foldera), a `id`/`slug` u sadržaju mora biti isti, inače build pada s oba imena; `faq` nema svoje ID polje (ime fajla je ID grupe, `group` je naslov). Dodatna pravila uz listu:
- `testimonials`: citat je doslovno na jeziku klijenta (`lang`); kad `lang` nije `en`, `quoteEn` (engleski prijevod) je obavezan, a kad jeste `en`, zabranjen. Karta i `Quote` prikazuju "English translation" prvo, a doslovni original (`lang` atribut) u nativnom zatvorenom `details` s "Read original (Bosnian)" (P4.REF.15). JSON-LD `Review.reviewBody` ostaje original uz `inLanguage`.
- `testimonials` i `clients`: `consent` mora biti doslovno `true`; `linkedin` je `https://…linkedin.com/in/…`; `rating` cijeli broj 1–5; `url` samo `https://`.
- `services`: `slug` je jedan od 6 slugova usluga; `process` su koraci `{ title, description }`; `faq` ima 4–6 pitanja i `relatedProjects` 1–3 različita projekta (prd.md §7.4); `fromPrice` je cijeli broj eura > 0; `videos` (video usluge) su 1–4 imena fajlova videa koji već postoje na sajtu (`videos` projekta ili kolekcija `videos`), a nepoznato ime ruši build; `seo` ima ista ograničenja kao `projects`.
- `posts`: slug bez datuma (`YYYY-MM`, prd.md §5; sama godina je dozvoljena); `description` ≤ 160 (kartica), meta je `seo.description`; tagovi kebab-case bez duplikata; `updatedAt` ne prije `publishedAt`.
- `faq`: `items[].id` je kebab-case anchor, jedinstven u grupi.
- `lab`: `component` je PascalCase ime komponente koja pokreće eksperiment (Astro komponenta s vanilla TS ili, kasnije, Svelte island); ruta je mapira preko `EXPERIMENTS` (§5.6). `coverAlt` je dodan jer svaka slika mora imati `alt` (AGENTS.md §6.2).
- **Nevažeće reference (P1.CNT.05):** Astro (7.4.13) referencu na nepostojeći unos (npr. `relatedProjects: [ghost]`) samo loguje kao `[ERROR] [content] Invalid content reference: …` i ne nudi opciju da to bude greška. Zato integracija `contentReferences()` (`scripts/checks/content-references.ts`, uključena u `astro.config.ts`) tokom sinhronizacije sadržaja bilježi te poruke sa dijeljenog loggera i u `astro:build:start` ruši build (`pnpm build`, `build:prod`, CI) sa spiskom svih nevažećih referenci, prije renderovanja stranica. `astro dev` i `astro sync` samo loguju, da nedovršen unos ne ruši dev server. Test `tests/unit/content-references.test.ts` radi pravi `astro build` nad `tests/fixtures/content-references/`, pa nadogradnja Astra koja promijeni oblik poruke ruši `pnpm check`.

### 5.3 `src/data/site.ts`
```ts
export const site: Site = {
  name: 'Zijad Lejlić',
  url: 'https://lejliczijad.com',
  email: 'support@lejliczijad.com',
  jobTitle: 'Full-Stack Developer',
  timezone: 'Europe/Sarajevo',
  availability: { status: 'available' | 'limited' | 'booked', from?: 'YYYY-MM' }, // labelu gradi availabilityLabel()
  cal: { intro: 'https://cal.com/<user>/intro-15', consultation: 'https://cal.com/<user>/consultation-45' },
  social: { linkedin, github, youtube, clutch, google },
  introVideoYoutubeId?: string,   // ako nedostaje, "Meet me" se ne prikazuje
  facePlaceholder: boolean,       // true dok ne stigne sken
};
```

**Implementacija (P1.CNT.03):** tip `Site` i `site` su u `src/data/site.ts`; tu su i `MAIL_FROM` (`Ime <email>`) i čista funkcija `availabilityLabel()` (`Available for new projects — January 2027`, `Limited availability`, `Fully booked until …`), pa se tekst badgea ne piše ručno. Profili koji još ne postoje se izostavljaju iz `social`, a komponente prikazuju samo postojeće. `astro.config.ts` (`site`) i `playwright.config.ts` (`timezoneId`) importuju vrijednosti iz `site.ts`. Fajlovi koji ne mogu importovati TS (`cloudflare.config.ts` vars, `.dev.vars.example`, `.env.example`) ponavljaju email, `MAIL_FROM` i URL, a `tests/unit/data/site.test.ts` ruši `pnpm check` ako se razilaze.

### 5.4 MDX komponente za case study (P1.CNT.04)
U `src/components/case-study/`; čisti helperi su u `case-study.ts`, testovi u `tests/unit/components/case-study.test.ts`, a primjer MDX-a sa svih 8 komponenti (demo slike, bez stvarnih podataka) u `tests/fixtures/case-study/example.mdx`.

| Komponenta | Props | Napomena |
|---|---|---|
| `Summary` | `client`, `industry`, `services[]`, `timeline`, `stack[]`, `role`, `result`, `liveUrl?` | `<dl>`; live link samo `https://`, prikazuje se host |
| `Feature` | `title`, `image?: { src, alt }`, `level?: 3 \| 4`, `reverse?`; slot = opis | dvije kolone od 48rem širine bloka (container query) |
| `ArchitectureDiagram` | `caption`; slot = SVG | SVG se **importuje** kao Astro komponenta (`import D from './arch.svg'`); SVG upisan u MDX se lomi, jer MDX tekst u njemu parsira kao Markdown |

**Šablon dijagrama arhitekture (P1.WORK.07)**, `src/components/case-study/architecture-template.svg` (primjer koji se kopira) + `diagram.ts` (`checkDiagramSvg()`, `ARCH_CLASSES`) + stilovi u `ArchitectureDiagram.astro`; testovi u `tests/unit/components/diagram.test.ts`; vodič u [docs/design/architecture-diagrams.md](docs/design/architecture-diagrams.md).
- SVG nosi samo strukturu: boje, debljine linija i veličine slova dolaze iz klasa `arch-*` (`group`, `node`, `node--accent`, `node--external`, `label`, `sublabel`, `edge`, `edge--dashed`, `edge-label`, `arrowhead`), koje `ArchitectureDiagram` stilizuje tokenima. Dijagram zato prati tamnu paletu i ne može imati hardkodiranu boju (`fill`, `stroke`, `style`, `font-size` su zabranjeni).
- Pristupačnost: korijen ima `role="img"`, `aria-labelledby` na `<title>` i `<desc>` (opis toka, najmanje 60 znakova), bez `width` i `height` (kutija ga skalira). Značenje nikad nije samo boja: akcentni čvor (dio koji je Zijad napravio) i isprekidani rub (vanjski servis) razlikuju se i debljinom i uzorkom, a asinhrona veza je isprekidana linija.
- Telefon: canvas je `tabindex="0"` skrolabilna regija i dijagram ima `min-width: 36rem`, pa se na uskom ekranu skrola umjesto da se tekst smanji (labele su 18 i 15 jedinica na viewBox širini 640).
- `checkDiagramSvg()` ruši test za svaki `.svg` pod `src/content/projects` i `src/content/lab` koji ne prati pravila (CSP: bez `<style>`, `<script>`, `<foreignObject>`, `<image>`, `<a>`, `<use>`, vanjskih URL-ova i event handlera; jedinstveni ID-jevi, postojeće reference, poznate klase).

| `Details` | slot `heading` (`## …`); slot = sadržaj | sekcija koja se otvara na klik, bez JS-a (P5.UP.11) |
| `Gallery` | `label`, `images[]: { src, alt, caption? }` | `<ul>` figura; prazna lista ruši build |
| `Metric` | `value`, `label`, `approximate`, `source` | `source` je obavezan i ne prikazuje se; `approximate` uvijek daje "~" (čitač ekrana čuje "about") |
| `Quote` | `quote`, `author`, `role`, `company`, `photo?` | tekst dolazi doslovno iz kolekcije `testimonials`; layout (P1.WORK.03) prosljeđuje polja unosa |
| `BeforeAfter` | `before`, `after` (`{ src, alt }`), `caption`, `beforeLabel?`, `afterLabel?` | bez JS-a i u printu dvije kolone; s JS-om slider (P1.DS.24, ispod) |
| `VideoWalkthrough` | `youtubeId`, `title`, `duration?`, `poster?`; slot = transkript | bazna verzija: link na YouTube, lokalni poster, 0 zahtjeva prema YouTubeu prije klika; lite embed dodaje P1.DS.20; neispravan ID ruši build |

Sve slike idu kroz zajednički `Picture` wrapper (`src/components/media/Picture.astro`, P1.DS.23).

### 5.5 Šablon punog case studyja (P1.WORK.03)
`src/pages/work/[slug].astro` + `src/layouts/CaseStudyLayout.astro` + `src/layouts/case-study.ts` (čista pravila) + `src/components/case-study/mdx-components.ts`; testovi u `tests/unit/layouts/case-study.test.ts` i `tests/e2e/case-study.spec.ts`.
- **Ruta** pravi stranicu za svaki objavljen projekat, pun i kratki (layout čita `format`); `draft: true` se builda za dev i preview, nikad za produkciju (`isPublished()`). Ruta rješava referencu na testimonijal i layoutu daje obične podatke. "Next project" je kružan (P1.WORK.05): `nextProject()` iz `src/layouts/work.ts` uzima sljedeći objavljen projekat u redoslijedu listinga `/work` (`sortProjects`), a zadnji vodi na prvi. Ruta ga računa u `getStaticPaths` i šalje layoutu kao `next`; projekat bez drugog objavljenog projekta ne dobija `next` (nikad link na sebe), pa layout prikazuje "More work".
- **Ko pravi koju sekciju (prd.md §7.3, P4.REF.11):** layout pravi 1 (hero: breadcrumbs Home › Work › naziv klijenta, eyebrow = `cardDescription`, H1 = `heading` (naziv i šta je napravljeno, ≤ 60 znakova), sažetak `Brief` = `problem` · `summary` · `outcome` kao Problem / Solution / Result i dugme za poziv (P5.UP.11; kratki case study umjesto toga ima `outcome` i `summary` kao pasuse), cover 16:9 s `priority`), 2 (kompaktni `Summary` iz frontmattera; servisi kao labele, timeline = `duration` ili godina, stack u sekundarnom redu; `result` je opcionalan za samostalnu upotrebu komponente), 11 (`Quote` iz kolekcije `testimonials`, doslovno), poziv na razgovor (`callQuestion` i dugme koje otvara kalendar, P5.UP.06) i 12 ("Next project": široki nativni link sa thumbnailom, kratkim nazivom, namjenom i rezultatom; inače "More work", plus "All projects"). Završni CTA je CTA footera odmah ispod, pa se ne ponavlja. Sekcije 3–10 su MDX tijelo. Naslov i putanja u SEO grafu ostaju iz punog `title` i `slug`; breadcrumb koristi isti kratki naziv kao vidljiva staza. `Feature` daje dvije trećine prostora screenshotu na širokom ekranu, a H2 sekcije su odvojene tankom linijom.
- **MDX tijelo:** `##` naslovi su fiksni i idu ovim redom: `The challenge`, `Who uses it and how`, `The solution`, `Architecture`, `Process`, `Before and after` (opciono), `Results`, `Video walkthrough` (opciono). `assertCaseStudySections()` nad `render(entry).headings` ruši build na nepoznat, ponovljen, izostavljen obavezni ili ispremetan naslov; `###` i dublje su slobodni. `Architecture` i `Process` su u `<Details>` (nativni `<details>`, naslov ide kroz `<Fragment slot="heading">`), zatvoreni dok se ne kliknu; tekst je uvijek u HTML-u, a unit test pada ako ih novi pun case study ne umota. Na telefonu (< 41em) `Gallery` u punom case studyju je jedan red koji se pomjera u stranu (P5.UP.11).
- **Elementi tijela** idu kroz `CASE_STUDY_MDX_COMPONENTS`: `h2`/`h3` → `Heading` (štit `large`), `p` → `Text` (68ch, štit `accent`), `ul`/`ol` sa štitom `accent`, `a` → `Link` (prepoznaje spoljne linkove). Tijelo nije u `Prose`, jer bi `Prose` (68ch) suzio `Feature`, `Gallery` i dijagram; tekst drži mjeru, komponente idu punom širinom.
- **SEO:** title i description iz `seo`, `og:type` `article` s `publishedAt`/`updatedAt`. JSON-LD (P1.WORK.06) gradi `caseStudyGraph()` u `case-study.ts`, jedan `@graph`: `WebSite`, `Person`, `BreadcrumbList`, `WebPage` (`mainEntity` → projekat), projekat (`SoftwareApplication` za `type: app`, inače `CreativeWork`; `creator → #person`, `url` je live link ako postoji, `image` je cover bez dev query stringa), `VideoObject` kad projekat ima `youtubeId` (uključujući walkthrough na app i website projektima) i `Review` kad ima testimonijal (tekst doslovno, ocjena i datum iz kolekcije ako postoje). Ništa se ne izmišlja: `duration` se izostavlja (nepoznat), a `uploadDate` videa je `publishedAt` case studyja (Zijad može dodati pravi datum uploada kad polje postoji u shemi); `applicationCategory` se ne postavlja. Zvjezdice u pretrazi se ne obećavaju (§12.2).
- **Videi (P2.WORK.07):** projekat s poljem `videos` dobija sekciju "Project video" (ili "Project videos") poslije MDX tijela, prije testimonijala, da priča ide prije videa (P4.REF.12). `ProjectVideos` prikazuje postojeći `VideoPlayer` u kartici s naslovom, trajanjem i opisom; od 48em tekst i plejer su poredani horizontalno, a od 75em dvije kartice mogu biti jedna pored druge. `Screenshot` u Feature i Gallery komponentama zadržava lijeni `Picture` i link na uvećani WebP (do 2000 px, bez prefetchinga) s ikonom u uglu slike. Klik otvara `Lightbox.astro` (jedan `<dialog>` po stranici, `lightbox-controller.ts` preko `modal-controller.ts`: Esc, klik na pozadinu, vraćanje fokusa); bez JS-a i uz Ctrl/Cmd+klik ostaje običan link. Na telefonu se široka slika pomjera prstom, a na širokom ekranu se skoro kvadratna slika prikazuje punom širinom i skrola (`lightboxFit()`). Svaki video ima svoj `VideoObject` s `contentUrl`, trajanjem i `addedAt` kao `uploadDate`.
- **Dev harness:** `/_dev/case-study` renderuje isti layout iz demo fixturea (`tests/fixtures/case-study/full/`), `noindex`, samo dev i preview.

**BeforeAfter slider (P1.DS.24)**, `src/components/case-study/BeforeAfter.astro` + `before-after.ts` (čista pravila) + `before-after-controller.ts`; testovi u `tests/unit/components/before-after.test.ts`, `case-study.test.ts` i `tests/e2e/before-after.spec.ts`; primjer na `/_dev/ui#before-after`.
- Stranica nosi dvije označene kolone (`data-before-after-state="static"`), pa radi bez JS-a i u printu. Kontroler na svaki `astro:page-load` (`onPage()`) prebacuje u `interactive` (samo `@media screen`): slike stoje jedna preko druge u istoj grid ćeliji, "before" je gore i odsječena `clip-path: inset(...)` na poziciji pregrade, a pregrada je sloj pune širine pomjeren `translateX(pozicija %)`. Pozicija (0–100, početno 50) je custom property `--before-after-position` na korijenu, upisan kroz CSSOM (`style.setProperty`), što CSP ne blokira (§13.3). Ništa se ne animira; pomjera se samo uz unos.
- **Ručka** je `<span role="slider" tabindex="0">` (`aria-valuemin` 0, `aria-valuemax` 100, `aria-valuenow` cijeli broj, `aria-valuetext` "Before 60%, After 40%", ime "Before and After divider", `aria-describedby` na figcaption). Do pokretanja kontrolera ima `hidden`. Tasteri (`keyPosition()`): strelice ±1 (desno i gore pokazuju više "before" strane), Shift + strelica i Page Up/Down ±10, Home/End na krajeve; ostali tasteri (Tab) se ne diraju. Cilj dodira je 48 px (`--control-height-md`).
- **Pokazivač:** prevlačenje kreće bilo gdje na slici (miš lijevim dugmetom, olovka, prst), uz pointer capture, pa prati i izvan slike. `touch-action: pan-y`: horizontalno prevlačenje pomjera pregradu, a vertikalni swipe i dalje skroluje (i prekida prevlačenje kroz `pointercancel`). Mišu se gasi selekcija teksta i povlačenje slike; pritisak fokusira ručku (`preventScroll`), pa se može nastaviti strelicama. Kursor je `data-cursor="drag"` (P1.FX.17); labele na slici nemaju `pointer-events` i nisu selektabilne.
- Zašto ne `<input type="range">`: na iOS Safariju se nativni range pomjera samo kad se uhvati sam thumb, a pregrada mora pratiti prevlačenje s bilo kojeg mjesta na slici (AGENTS.md §6.2 dozvoljava ARIA kad nativno ne može).
- Listeneri su delegirani na `document` jednom po posjeti; prevlačenje koje traje u trenutku navigacije se prekida na `astro:before-swap`.
- Obje slike treba da imaju isti omjer; drugačiji omjer se u slider modu reže (`object-fit: cover`) na višu sliku. `sizes` je puna širina, jer slika u slider modu zauzima cijeli stage.
- E2E napomena: uz reduced motion (stable fixture) reset daje svakom elementu tranziciju od 0,01 ms, pa WebKit vraća stari pravougaonik pregrade do sljedećeg framea; test mjeri poziciju nakon dva frame-a.

---

**Kratki case study (P1.WORK.04, prd.md §7.3):** isti `CaseStudyLayout` i ista ruta, za projekte s `format: 'short'`; testovi u `tests/unit/layouts/case-study.test.ts` i `tests/e2e/case-study.spec.ts`.
- **Struktura:** hero (kratki breadcrumbs, namjena, H1, rezultat, kontekst), summary kartica (sadrži live link, samo `https://`, prikazuje se host), slobodno MDX tijelo od jednog ili dva pasusa plus `Gallery`, pa "Next project". Testimonijal se prikazuje samo ako ga projekat ima. Nema fiksnih `##` sekcija: `assertShortCaseStudyBody()` ruši build ako tijelo ima `##` naslov (znak da je pun case study upisan kao kratki), a `###` i dublje su slobodni.
- **Video projekti** (`type: video`): umjesto covera u heroju stoji `LiteYouTube` s `youtubeId` i coverom kao posterom (`heroVideoId()`), pa se video vidi odmah, a prije klika nema nijednog zahtjeva prema YouTubeu. Player je landscape (16:9); vertikalni reelovi (`portrait`) traže zasebno polje u shemi, pa nisu dio ovog taska. App i website projekti mogu imati `youtubeId` za walkthrough u tijelu, ali hero im ostaje cover. Projekat s `type: video` koji ima samo `videos` za sada u heroju ima cover, a video je u sekciji ispod; plejer u heroju je P2.WORK.04.
- **Dev harness:** `/_dev/case-study-short/site` (website s galerijom i live linkom) i `/_dev/case-study-short/video` iz demo fixturea (`tests/fixtures/case-study/short/`), `noindex`, samo dev i preview.

### 5.7 Work listing (P1.WORK.01)
`src/pages/work/index.astro` + `src/layouts/WorkIndexLayout.astro` + `src/layouts/work.ts` (copy, meta, sortiranje, JSON-LD); testovi u `tests/unit/layouts/work.test.ts` i `tests/e2e/work.spec.ts`.
- **Sadržaj:** breadcrumbs, eyebrow, H1 "Work", lead i oblik od čestica pored njih (`windows`, §7.7), pa jedna mreža (`Grid as="ul" min="lg"`, reveal `stagger`) s `ProjectCard` za svaki objavljen projekat, i pune i kratke (`draft` isto pravilo kao ruta case studyja, `isPublished()`). Svaka kartica je `small` (naslov `h2`, `cardDescription`, do 3 taga stacka, thumbnail); pun case study je istaknut akcentnom oznakom "Full case study" iz `ProjectCard`a. Kartica vodi na `/work/<slug>`; kratki case study dobija rutu u P1.WORK.04.
- **Redoslijed** (`sortProjects()`): istaknuti (`featured`) prvi, zatim novija godina; izjednačeno ide po `order` (manji prvi), pa po naslovu, da redoslijed ne zavisi od čitanja fajlova.
- **Bez JS-a** su sve kartice u HTML-u i vidljive (reveal skriva samo ono ispod prvog ekrana i samo s JS-om, §8). `li` nosi `data-work-item` (slug), `data-project-type` (primarni tip). Filter koristi `data-work-types` (kategorije odvojene razmakom) izvedene iz primarnog tipa i usluga `web-app-development` i `website-development` preko `projectWorkTypes()` (P6.REF.21, ADR-035). Kombinovani projekat pripada objema kategorijama, ali ima samo jednu karticu; primarni tip ostaje za case study i SEO.
- **Filter (P1.WORK.02)**, `src/components/sections/WorkFilter.astro` + `work-filter.ts` (čista pravila) + `work-filter-controller.ts` + `work-filter-flip.ts` (lijeni chunk); testovi u `tests/unit/components/work-filter.test.ts` i `tests/e2e/work.spec.ts`. Tabovi All · Web apps · Websites · Videos su `<button aria-pressed>` u `role="group"` (`aria-controls` = id liste); tab postoji samo za tip koji ima projekat, a s manje od dva tipa nema trake. Traka je nevidljiva dok kontroler ne postavi `data-work-filter-ready`, ali zauzima svoje mjesto, da kartice ne skoče (CLS); bez JS-a je nema (`scripting: none`), jer nema filtriranja i sve kartice su vidljive. Filter je u URL-u kao `?type=app|website|video` (All bez parametra; nepoznata vrijednost znači All), pa se link može dijeliti; canonical ostaje `/work`. URL se mijenja s `history.replaceState` (uz postojeći state routera), a ne `pushState`: ClientRouter bi Nazad između dva unosa iste stranice s drugim upitom obradio kao novu stranicu (fetch, swap i prelaz stranice), a njegov popstate listener u Chromiumu ide prije svakog našeg (redoslijed registracije, i za capture listenere na `window`). Zato Nazad vodi na prethodnu stranicu, a Nazad s case studyja ili bilo koje druge stranice vraća `/work` s istim filterom (E2E). Sakrivena kartica dobija `data-work-hidden` (`display: none`, ne `hidden`, čiji `!important` ne bi pustio FLIP da je izblijedi). Promjena se najavljuje u stalno prisutnom `role="status"` ("Showing 2 web apps."), osim pri prvom učitavanju. Preraspoređivanje je GSAP Flip (0,45 s, `absolute`, kartice koje odlaze i dolaze blijede i skaliraju se), samo na klik i bez reduced motion; prije toga se završi reveal koji još čeka, a na kraju se pozove `ScrollTrigger.refresh()`.
- **Videi (P2.WORK.08)**, `src/components/sections/WorkVideos.astro`: ispod projekata je sekcija `h2` "Videos" s uspravnim karticama (`VideoPlayer`, klijent, naslov `h3`, link na projekat). `listVideos()` daje prvo videe iz polja `videos` objavljenih projekata, u redoslijedu listinga, pa kolekciju `videos` (bez projekta, pa i bez linka). Filter cijelu sekciju tretira kao jednu stavku tipa `video` (`data-project-type="video"`, `data-work-types="video"`, `data-work-video-count` za najavu), a `aria-controls` navodi obje liste. Tab Videos postoji i kad nijedan projekat nije `type: video`. Svaka promjena filtera poziva `pauseVideoPlayers()`.
- **Prazna kolekcija:** umjesto mreže `h2` "Case studies are on their way", kratak tekst i dugme "Book a call" (`data-work-empty`), da stranica ne bude prazna dok nema projekata.
- **SEO:** title i description iz `WORK_META` (provjera dužine pri buildu), JSON-LD `WebSite` + `Person` + `BreadcrumbList` + `CollectionPage`.
- **Dev harness:** `/_dev/work` renderuje isti layout iz demo fixturea (`tests/fixtures/work/projects.ts`, namjerno izmiješan redoslijed), `noindex`, samo dev i preview.

**Selected work na Home (P1.HOME.05, P4.REF.10)**, `src/components/sections/SelectedWork.astro` + `selected-work.ts`: do pet objavljenih projekata. Home daje prednost istaknutim projektima Avicena i Karamujić Petrol, ostali prate `sortProjects()`. Prva dva istaknuta projekta imaju veliki cover, detalj i prvu metriku s oznakom približne vrijednosti ili `outcome`. Ostali imaju sličicu. Svaka kartica je jedan link s nazivom i opisom iz `cardDescription`. Bez JS-a slike i linkovi ostaju u HTML-u. Bez objavljenih projekata sekcija se ne renderuje. Testovi: `tests/unit/components/selected-work.test.ts` i `tests/e2e/selected-work.spec.ts`.

### 5.6 Lab stranice (P2.PAGES.09)
`src/pages/lab/index.astro` (listing) + `src/pages/lab/[slug].astro` (jedan eksperiment) + `src/layouts/lab.ts` (čista pravila: putanje, breadcrumbs, meta, JSON-LD); testovi u `tests/unit/layouts/lab.test.ts` i `tests/e2e/lab.spec.ts`.
- **Listing** je minimalan dok ga P2.PAGES.06 ne proširi: H1, uvod, `Grid` kartica (`LabCard`: cover, naslov kao jedini link rastegnut preko kartice, opis, tech tagovi), najnoviji prvi. JSON-LD `CollectionPage`.
- **Stranica eksperimenta:** breadcrumbs Lab › naslov, eyebrow, H1 (`title`), lead (`description`), tech tagovi; zatim komponenta iz `component` i MDX tijelo (isti element map kao case study). `component` mora biti ključ u `EXPERIMENTS` u ruti, inače build pada. `<title>` je `{title} — Zijad Lejlić`, a `description` je meta description; `labEntryMeta()` ruši build ako nije 140–160 znakova. JSON-LD: `WebSite`, `Person`, `BreadcrumbList`, `CreativeWork` (`creator → #person`, `image` = generisana OG kartica, jer URL covera u devu ima query) i `WebPage` (`mainEntity` → CreativeWork).
- **Face scan explained** (`src/components/lab/FaceScanExplained.astro` + `face-scan.ts` copy i pravila + `face-scan-render.ts` 2D renderer + `face-scan-controller.ts`): pet koraka (Scan, Prepare, Sample, Pack, Draw). Bez JS-a svaki korak je obična sekcija (h3, tekst, `<dl>` činjenica, raspored bajtova `face.bin` kao SVG traka s atributima, bez inline stilova); izbornik koraka, viewer i kontrole imaju `hidden` dok ih kontroler ne otkrije. S JS-om: nativni radio izbornik koraka (strelice), jedan korak vidljiv, `face.bin` se učitava pravim loaderom (`quality: 'high'`, bez mobilnog limita) tek kad je sekcija 400 px od viewporta, slider okreće glavu ±180°. Viewer je `role="img"` s opisom koji prati korak; canvas je `aria-hidden`.
- **Renderer** ne učitava three.js (početni JS stranice 22,4 KB gzip): ortografska projekcija (yaw, a u koraku Scan i blagi pitch), mekane tačke veličine ~1,4 razmaka između tačaka, aditivno u float bafer pa jedan `putImageData`. Pravila prate shader heroa u pojednostavljenom obliku: svjetlina iz skena (percentili 5/90), fade po dubini, fiksno bočno svjetlo i rub (`LIGHT`, mekše nego u heroju od P1.FACE.16; test čuva istu stranu), grubi depth bafer umjesto okludera. Boje se čitaju iz tokena u runtimeu. Overlayi: prstenovi kamera iz vodiča za skeniranje (Scan), linije tjeme/vrat/rez, oznaka 1.0 i ishodište na vrhu nosa (Prepare), izbor broja tačaka 10k/12k/20k/35k (Sample), dekodiranje po slice-ovima od 8.192 tačke u dvije boje uz dugme za ponavljanje, uz reduced motion odmah cijelo (Pack), prekidači za svjetlinu, svjetlo, rub i skrivanje zadnje strane (Draw).
- **Privatnost:** prikazuje se samo javni `face.bin` (isti kao u heru); sken, tekstura i fotografije se nigdje ne prikazuju (docs/face-scan-guide.md §10). Brojke u copyju (veličina fajla sirovo i pod Brotlijem, tierovi, slice) unit test provjerava nad pravim fajlom.
- **Cover** (`src/content/lab/images/face-scan-explained.png`, 1600 × 1000) pravi `node scripts/lab/face-scan-cover.ts` istim rendererom; deterministički, pa se ponovo pokreće kad se `face.bin` promijeni.

## 6. Dizajn tokeni

> Vrijednosti su početne. P1.DS.01 (mockupi) može ih korigovati, a konačne se upisuju ovdje.

### 6.1 Boje
| Token | Vrijednost | Upotreba | Kontrast na `--color-bg` |
|---|---|---|---|
| `--color-bg` | `#050507` | Pozadina | – |
| `--color-surface-1` | `#0B0B0F` | Kartice | – |
| `--color-surface-2` | `#13131A` | Hover, modal | – |
| `--color-border` | `rgb(255 255 255 / 8%)` | Linije (dekorativno) | 1,16:1 |
| `--color-border-strong` | `rgb(255 255 255 / 16%)` | Jače linije (dekorativno; nije dovoljno kao jedina granica inputa) | 1,48:1 |
| `--color-text` | `#F4F4F6` | Primarni tekst | 18,54:1 |
| `--color-text-muted` | `#A1A1AA` | Sekundarni tekst | 7,95:1 |
| `--color-text-subtle` | `#7C7C86` | Meta, labele (ne na `surface-2`: 4,48:1; ne iznad canvasa) | 4,93:1 |
| `--color-accent` | `#4D7CFF` | Linkovi, fokus, akcenti | 5,47:1 |
| `--color-accent-hover` | `#6B93FF` | Hover | 7,02:1 |
| `--color-accent-pressed` | `#4570F5` | Active (P1.DS.02, Zijadova odluka 2026-11-26; `#3A66E6` je imao 4,10:1 s tamnim tekstom) | 4,74:1 |
| `--color-on-accent` | `#050507` | **Tekst na akcentnom dugmetu** | 5,47:1 na accent · 7,02:1 na hover · 4,74:1 na pressed |
| `--color-success` | `#22C55E` | Tačka dostupnosti | 8,94:1 |
| `--color-danger` | `#F87171` | Greške u formi | 7,36:1 |
| `--color-focus` | `#4D7CFF` | Fokus prsten (2 px + 2 px offset) | 5,47:1 |

> **Važno:** bijeli tekst na `#4D7CFF` ima kontrast samo 3,72:1 i **ne prolazi AA** za normalan tekst. Primarno dugme zato koristi tamni tekst (`--color-on-accent`).
> Kontrast se mjeri i na **najsvjetlijem dijelu vortexa** iza teksta (P1.FX.12).
> Konačne vrijednosti (P1.DS.02) su u `src/styles/tokens.css`. Svi parovi na sve tri površine i pravila upotrebe su u [docs/design/contrast.md](docs/design/contrast.md); test `tests/unit/styles/tokens-contrast.test.ts` ruši `pnpm check` ako dozvoljeni par padne ispod praga.

### 6.2 Tipografija
| Token | Font | Veličina (clamp) | Line-height | Tracking |
|---|---|---|---|---|
| `--text-display` | Clash Display 600 | `clamp(2.5rem, 0.6rem + 8.4vw, 10rem)` (P1.DS.04; bilo `clamp(3rem, 1.2rem + 7.5vw, 10rem)`, duge riječi nisu stajale na 320 px) | 1 | -0.02em |
| `--text-h1` | Clash Display 600 | `clamp(2.5rem, 1.4rem + 4.6vw, 6rem)` | 1.05 | -0.015em |
| `--text-h2` | Clash Display 500 | `clamp(2rem, 1.3rem + 2.8vw, 4rem)` | 1.1 | -0.01em |
| `--text-h3` | Clash Display 500 | `clamp(1.5rem, 1.2rem + 1.2vw, 2.25rem)` | 1.15 | -0.01em |
| `--text-lead` | Satoshi 400 | `clamp(1.125rem, 1rem + 0.5vw, 1.5rem)` | 1.5 | 0 |
| `--text-body` | Satoshi 400 | `clamp(1rem, 0.96rem + 0.2vw, 1.125rem)` | 1.65 | 0 |
| `--text-small` | Satoshi 500 | `0.875rem` | 1.5 | 0 |
| `--text-mono` | JetBrains Mono 500 | `clamp(0.75rem, 0.71rem + 0.2vw, 0.875rem)` | 1.4 | 0.08em, uppercase |

Tokeni (P1.DS.04): `--text-*`, `--leading-*`, `--tracking-*` (po koraku iz tabele), `--weight-regular|medium|semibold`, `--measure-prose: 46.444em` (= 68ch Satoshija 400; u `em`, ne `ch`, P3.PERF.02). Vrijednosti po širini i provjera najduže riječi su u [docs/design/typography.md](docs/design/typography.md).

- Minimalna veličina tekstnog sadržaja je 16 px. Dužina linije 60–75 znakova (`--measure-prose`, 68ch Satoshija izraženo u `em`).
- Clash Display i Satoshi se self-hostuju kao **originalni WOFF2 fajlovi, bez subsettinga** (ITF FFL v2.0 zabranjuje subsetting; [ADR-013](docs/adr/013-fonts-no-subset.md)). JetBrains Mono (OFL) se smije subsetovati na `latin` + `latin-ext`. Clash i Satoshi nisu u gitu: `pnpm install` ih preuzima i provjerava hash ([ADR-017](docs/adr/017-fonts-fetched-not-committed.md)). Svi fontovi moraju imati č, ć, š, ž, đ. Preload: **Clash Display 600** (font svih H1, uključujući hero H1, LCP) + Satoshi 400 ([ADR-015](docs/adr/015-preload-clash-600.md), zamjenjuje ADR-014), kroz `src/components/layout/FontPreload.astro`.
- Fallback stack s `size-adjust`/`ascent-override` da CLS pri zamjeni fonta bude 0. Implementacija: `src/styles/fonts.css`; tokeni `--font-display`, `--font-body`, `--font-mono` u `tokens.css`; vrijednosti i metoda u [docs/licenses.md](docs/licenses.md#fallback-metrike).
- **Komponente (P1.DS.09)**, `src/components/ui/`: `Heading` (`level` 1–6 je obavezan i određuje outline; `size: display | h1 | h2 | h3 | body` mijenja samo izgled, default prati nivo, 4–6 → body), `Eyebrow` (mono labela, `tone: muted | accent`; tekst se piše normalno, CSS ga pretvara u velika slova), `Text` (`size: lead | body | small`, `tone: default | muted | subtle`, `measure` = 68ch) i `Prose` (omotač za MDX). Stilovi za `Prose` su globalni u `src/styles/prose.css`, jer scoped stilovi ne dosežu slotovani MDX; svako pravilo počinje sa `.prose` (čuva test). U prozi je h2 na `--text-h3`, a h3 na `--text-lead` (Satoshi 600), jer bi puni `--text-h2` (64 px) u članku bio prevelik.

### 6.3 Prostor, oblici, slojevi
- Spacing skala (4 px baza): `--space-1` 4 · 2: 8 · 3: 12 · 4: 16 · 5: 24 · 6: 32 · 7: 48 · 8: 64 · 9: 96 · 10: 128 · 11: 192
- Sekcije: `padding-block: clamp(3.5rem, 2rem + 6vw, 8rem)`. Kontejner: `max-width: 1440px`, gutter `clamp(1rem, 0.5rem + 2.5vw, 3rem)`.
- Radius: `--radius-sm` 6 px · `--radius-md` 12 px · `--radius-lg` 20 px · `--radius-pill` 999 px
- Z-index: `fx -1` · `base 0` · `header 50` · `menu 60` · `cursor 70` · `modal 80` · `toast 90` · `skip-link 100`

**Implementacija (P1.DS.05)**, sve u `src/styles/tokens.css`:
- Razmaci i forme: `--space-1` … `--space-11` (rem); `--section-padding-block`; `--container-max: 90rem` (= 1440 px pri 16 px, ali raste s korisnikovom veličinom fonta); `--gutter`; `--radius-sm|md|lg|pill`; `--border-width` 1 px i `--border-width-strong` 2 px; `--focus-ring-width` i `--focus-ring-offset` (2 px + 2 px).
- Sjene: `--shadow-1` (dropdown, kartica u hoveru) i `--shadow-2` (meni, modal, toast). Na skoro crnoj pozadini elevaciju nose prvenstveno `surface-1/2`, a sjena samo odvaja plutajuće slojeve od canvasa.
- Slojevi: `--z-*`. Sirovi broj za `z-index` se ne koristi. Redoslijed čuva test `tests/unit/styles/scales.test.ts`.

**Layout primitivi (P1.DS.08)**, `src/components/ui/`: `Container` (`width: default | prose`), `Section` (`spacing: default | compact | none`, Container unutra osim uz `contained={false}`), `Grid` (auto-fill kolone, `min: sm | md | lg` = tokeni `--grid-min-sm|md|lg` 14/18/24 rem, uvijek ograničeno na 100 %), `Stack` (vertikalno) i `Cluster` (red koji se prelama). Svi imaju `as` (dozvoljeni tagovi u `layout.ts`) i prosljeđuju ostale atribute.
- Razmak je korak skale (`gap={1…11}` → `--space-N`). Komponenta renderuje `data-layout-gap`, a `src/styles/layout.css` ga mapira na `--layout-gap`. Inline `style` se ne koristi jer ga CSP blokira (§13.3); atribut se uvijek renderuje, pa ugniježđeni primitiv ne nasljeđuje roditeljev razmak.
- `as="ul" | "ol"` automatski dodaje `role="list"` (Safari briše semantiku liste uz `list-style: none`; `reset.css` resetuje samo takve liste).
- Djeca u flex i grid primitivima imaju `min-width: 0` (AGENTS.md §6.3). Primjeri i props su na `/_dev/ui`.

**Button (P1.DS.10)**, `src/components/ui/Button.astro`: `variant: primary | secondary | ghost`, `size: sm | md | lg` (tokeni `--control-height-sm|md|lg` 40/48/56 px, koje koriste i inputi u P1.DS.21), `block`, `disabled`, `loading` + `loadingLabel`; sa `href` renderuje `<a>`, inače `<button type="button">`. Ikone idu u slotove `icon-start` / `icon-end` (uvijek `aria-hidden`). Link s `target="_blank"` automatski dobija `rel="noopener noreferrer"`.
- Stilovi su globalni u `src/styles/button.css` (svako pravilo počinje sa `.button`, čuva test), a klase daje `buttonClasses()` iz `button.ts`, da ih Svelte forme (P1.CONT.03) mogu koristiti bez Astro komponente.
- `disabled`: dugme dobija nativni `disabled`, a link gubi `href` i dobija `role="link"` + `aria-disabled`; oba izlaze iz tab redoslijeda i blijede na `--opacity-disabled`.
- `loading`: `aria-disabled="true"` + `data-loading`, bez nativnog `disabled`, da fokus ostane na dugmetu dok forma šalje. Labela je nevidljiva (`opacity: 0`, ostaje u accessibility tree-ju i drži širinu), spinner je `aria-hidden`, a `loadingLabel` se čita iza labele. `button-guard.ts` jednim capture listenerom na `document` poništava klik na takvo dugme, uključujući Enter, Space i implicitni submit forme. JS koji kasnije mijenja stanje postavlja ista dva atributa.
- Unutrašnji `.button__inner` nosi labelu i ikone; magnetni efekat (P1.FX.18) pomjera njega, nikad samo dugme.

**Link (P1.DS.11)**, `src/components/ui/Link.astro`: `href` (obavezan), `variant: inline | quiet`, `external?`, `newTab?`, `newTabLabel` (default `(opens in a new tab)`).
- Vrsta linka se određuje iz `href` (`classifyHref()` u `link.ts`, protiv `site.url`): relativni, root-relativni i apsolutni URL na `lejliczijad.com` (i `www.`) su interni; http(s) na drugom hostu je spoljni; `mailto:` i `tel:` su kontakt. Svaka druga šema (`javascript:`, `data:`, `file:` …) ruši build.
- Spoljni link automatski dobija ikonu (Lucide `arrow-up-right`, `aria-hidden`), `rel="noopener noreferrer"` (`mergeRel()` čuva i tokene pozivaoca), `data-cursor="open"` (P1.FX.17) i po defaultu otvara novi tab, uz skrivenu najavu `(opens in a new tab)` (vizuelna oznaka iz §13.4 je ikona). `newTab={false}` ga drži u istom tabu.
- Podvlaka su dvije pozadinske linije na `.link__label` (ne `text-decoration`), da se iscrta s lijeva na hover i `:focus-visible` i prati labelu u više redova (`box-decoration-break: clone`). `inline` (akcent) ima stalnu liniju na 50 %, pa link u tekstu ne zavisi samo od boje (WCAG 1.4.1); `quiet` nasljeđuje boju i liniju dobija samo na hover/fokus (nav, footer). Mijenjaju se samo `background-size` i boja; u forced colors i printu se vraća `text-decoration`.
- Interni link (isti tab) dobija `data-astro-prefetch` (`prefetch` prop, default `hover`; `false` ga gasi), spoljni, kontakt i linkovi u novom tabu nikad (`linkPrefetch()`, P1.LAY.07).
- Labela se trimuje (`Astro.slots.render`), jer bi razmak iz labele u više redova bio podvučen. `set:html` vraća samo već escapovan izlaz slota (izuzetak od `astro/no-set-html-directive`, komentar u komponenti).
- Stilovi su globalni u `src/styles/link.css` (svako pravilo počinje sa `.link`, čuva test). MDX linkovi u `Prose` za sada ostaju obični `<a>`; šabloni mapiraju `a` na `Link` kroz `components` (case study: `CASE_STUDY_MDX_COMPONENTS`, članak: `POST_MDX_COMPONENTS`).
- Listing (P2.BLOG.01): `src/pages/blog/[...page].astro` pokriva `/blog` (stranica 1) i `/blog/page/<n>` (zasebnog `index.astro` nema, jer bi se sudario sa stranicom 1); tagovi su `/blog/tag/<tag>[/page/<n>]`. Čista pravila (poredak, 12 po stranici, putanje, tagovi, meta, JSON-LD) u `src/layouts/blog.ts`, markup u `BlogListing.astro` i `PostCard.astro`, harness `/_dev/blog/[view]` (`index`, `page-2`, `tag-booking`, `empty`). Taskovi koji dodaju članke ne diraju listing.
- Članak (P2.BLOG.02): `PostLayout.astro` + `src/layouts/post.ts` (čista pravila: vrijeme čitanja 220 riječi/min bez koda, TOC od `##`/`###` s najmanje 3 stavke, povezani članci po zajedničkim tagovima, JSON-LD graf), ruta `src/pages/blog/[slug].astro`, harness `/_dev/post`. Kod boji Shiki u buildu s temom `css-variables` (`markdown.shikiConfig` u `astro.config.ts`), a `prose.css` mapira `--astro-code-*` na tokene. Lead magnet blok (`GuideTeaser.astro`, samo link; forma ostaje na stranici vodiča, P2.LEAD.07) se prikazuje tek kad postoji `/guide/web-app-cost` (P2.LEAD).

**Tag, Badge, AvailabilityBadge (P1.DS.12)**, `src/components/ui/`; tipovi i mapiranje su u `badge.ts`, testovi u `tests/unit/components/badge.test.ts` i `tests/e2e/badge.spec.ts`.
- `Tag` (`as: span | li`, `tone: default | accent`): neinteraktivna labela za stack ili temu; više tagova ide u `<Cluster as="ul">` sa `as="li"`. Filteri na Work (P1.WORK.02) su dugmad s `aria-pressed`, ne tagovi, pa zaseban `Chip` ne postoji.
- `Badge` (`as: span | p | div`, `tone: neutral | accent | success`, `dot`, `pulse`): tekst je uvijek `--color-text`, a tačka (`aria-hidden`) samo ponavlja značenje bojom (WCAG 1.4.1). Puls je prsten iz `::after` (samo `transform` i `opacity`, token `--dur-pulse` 2 s) koji uz reduced motion dobija `animation: none`.
- `AvailabilityBadge` čita `site.availability` i tekst gradi sa `availabilityLabel()`; stranice ne prosljeđuju propse (prop `availability` je samo za `/_dev/ui` i testove). Izgled po statusu (`availabilityBadgeLook()`): `available` → zelena tačka koja pulsira, `limited` → akcentna, `booked` → muted, bez pulsa.

**Icon (P1.DS.13)**, `src/components/ui/Icon.astro` + `icons.ts`; testovi u `tests/unit/components/icon.test.ts` i `tests/e2e/icon.spec.ts`.
- Ikone su **inline SVG** (bez spritea i bez fajla), pa nema mrežnog zahtjeva. Oblici su kopirani iz Lucidea (`lucide-static` 1.83.0, ISC; [docs/licenses.md](docs/licenses.md#ikone)), bez npm paketa (Zijadova odluka 2026-11-28). U `icons.ts` su kao tipizirani podaci (`path`, `circle`, `rect`), ne kao SVG stringovi, pa komponenta renderuje prave elemente i ne treba `set:html`.
- Props: `name` (tip `IconName`, samo ikone iz seta; nepoznato ime ruši build), `size: inherit | sm | md | lg` (`inherit` = 1em i default; ostalo tokeni `--icon-size-sm|md|lg` 16/20/24 px) i `label`. Bez `label` ikona je `aria-hidden="true"`; s njim dobija `role="img"` i `aria-label`. Uvijek `stroke="currentColor"`, `focusable="false"` i `data-icon`.
- Default veličina je `:global(:where(.icon))`, sa specifičnošću 0, pa je kontejner mijenja jednom klasom (Button 1.25em, `.link__icon` 0.8em). Astro scope atribut stavlja van `:where`, zato `:global`.
- `Link` koristi `<Icon name="arrow-up-right" class="link__icon" />`, a Button prima `<Icon slot="icon-start|icon-end" … />`. Nova ikona: djeca SVG-a s lucide.dev bez izmjena, abecedni red u `ICONS`, red u `docs/licenses.md`.

**Modal (P1.DS.19)**, `src/components/ui/Modal.astro` + `modal.ts` (tipovi, imena atributa, čisti helperi) + `modal-controller.ts` (ponašanje); stilovi u `src/styles/modal.css` (globalni, da Svelte islands mogu renderovati isti markup); testovi u `tests/unit/components/modal.test.ts` i `tests/e2e/modal.spec.ts`.
- Props: `id` i `title` (obavezni; naslov je accessible name preko `aria-labelledby`), `description` (`aria-describedby`), `titleLevel: 2 | 3`, `size: sm | md | lg` (tokeni `--dialog-width-sm|md|lg` 28/40/60 rem, uvijek ograničeno na viewport minus gutter), `closeOnBackdrop` (default `true`), `closeLabel` (default `Close dialog`); slotovi `default` (tijelo, jedino ono skroluje) i `footer`.
- Otvara ga bilo koje dugme s `modalTriggerAttributes(id)` (`data-modal-open`, `aria-haspopup="dialog"`, `aria-controls`), npr. `<Button {...modalTriggerAttributes('meet-me')}>`, ili `openModal(dialog)` iz Svelte islanda. Jedan delegirani listener na `document` (`installModalTriggers`, jednom po dokumentu) radi i nakon Astro navigacije; na `astro:before-swap` se zatvaraju svi otvoreni modali.
- `showModal()` daje top layer, inertnu stranicu i `Esc`. Kontroler dodaje: strogi fokus trap (Tab sa zadnjeg elementa ide na prvi i obrnuto, nikad u UI browsera; `trapFocusIndex()`), vraćanje fokusa na dugme koje je otvorilo modal (na svaki način zatvaranja), zatvaranje na `[data-modal-close]` i na klik na backdrop (samo kad i pritisak i klik padnu na backdrop, da selekcija teksta ne zatvori modal). Formama se `closeOnBackdrop` isključuje, da slučajan klik ne obriše unos; `Esc` uvijek zatvara. Početni fokus je prvi fokusabilni element (X dugme) ili element s `data-modal-autofocus`.
- Zaključan skrol: `data-scroll-lock` na `<html>` (`overflow: hidden`); `gutter` (+ `scrollbar-gutter: stable`) samo kad je stranica imala klasični scrollbar, inače `plain`, pa nema bočnog pomaka. Brojač dozvoljava ugniježđene modale. Čišćenje (`teardown`) je sinhrono i idempotentno; zakašnjeli `close` događaj ne dira modal koji je u međuvremenu ponovo otvoren.
- Animacija: panel i backdrop fade + panel se podigne `--space-4` (`opacity` i `transform`, `@starting-style`; izlaz preko `transition-behavior: allow-discrete` gdje je podržano). Dialog ima `data-motion="fade"`, pa uz reduced motion ostaje samo fade ulaza, a zatvaranje je trenutno.

**VideoPlayer (P2.WORK.07, [ADR-029](docs/adr/029-self-hosted-video.md))**, `src/components/media/VideoPlayer.astro` + `video-player.ts` (konstante, tipovi) + `video-player-controller.ts`; stilovi u `src/styles/video-player.css`, putanje u `src/lib/video.ts`; testovi u `tests/e2e/video-player.spec.ts` i `tests/unit/content/project-videos.test.ts`.
- Props: `file`, `title` (ime plejera i dugmeta), `poster` (lokalna slika, dekorativna), `aspect: portrait | landscape`, `subtitles?`.
- Prije klika se učitava samo poster. `<video>` tada nema `src` (adresa je u `data-video-player-src`), jer WebKit na Linuxu traži fajl i uz `preload="none"`. Poster je lijeni `Picture` ispod videa, a ne atribut `poster`, da bude AVIF i da se ne učita prije vremena.
- Bez JS-a isti video s kontrolama browsera stoji u `<noscript>`. Uz JS stoji veliko dugme; klik ili Enter pušta video, prikazuje kontrole i prebacuje fokus na video.
- Puštanje jednog videa pauzira ostale, a navigacija ga zaustavlja. Prvo puštanje šalje `video_play` s imenom videa.
- `playsinline`: iPhone pušta video u stranici, bez automatskog prelaska na cijeli ekran.
- Novi video: `scripts/video/compress.sh` ([vodič](docs/how-to-add-project.md)).

**LiteYouTube (P1.DS.20)**, `src/components/media/LiteYouTube.astro` + `lite-youtube.ts` (konstante, čisti helperi) + `lite-youtube-controller.ts` (ponašanje); stilovi u `src/styles/lite-youtube.css` (globalni, svako pravilo počinje sa `.lite-youtube`); testovi u `tests/unit/components/lite-youtube.test.ts` i `tests/e2e/lite-youtube.spec.ts`.
- Props: `youtubeId` (11 znakova; neispravan ID ruši build) i `title` (obavezni; imenuju link i iframe), `poster?: ImageMetadata` (lokalna slika, dekorativna), `aspect: landscape | portrait` (16:9 ili 9:16 za reelove; fiksan `aspect-ratio`, pa zamjena postera iframeom ne pomjera layout).
- Prije klika stranica sadrži samo poster i `<a href="https://www.youtube.com/watch?v=…">`: **0 zahtjeva prema YouTubeu**. Poster je uvijek lokalan (`astro:assets`), nikad `i.ytimg.com`, jer bi i slika s Googleovog hosta prije klika kršila NFR-08. Bez JS-a link otvara video na YouTubeu.
- Klik (jedan delegirani listener, jednom po dokumentu, radi i nakon view transitiona; ctrl/cmd/shift/srednji klik ostaju običan link) zamjenjuje link iframeom `https://www.youtube-nocookie.com/embed/<id>?autoplay=1&rel=0&playsinline=1` s `title`, `referrerpolicy="strict-origin-when-cross-origin"` (YouTube bez referrera odbija reprodukciju) i `allow="autoplay; encrypted-media; picture-in-picture; fullscreen"` (bez `accelerometer` i `gyroscope`, jer ih Permissions-Policy iz §13.2 dozvoljava samo sajtu). Fokus ide u iframe. Root dobija `data-state="idle|playing"` i emituje `lite-youtube:play` (`detail: { id }`), kuku za događaj `video_play` (P1.ANL.03).
- Unutar `Modal`a (`<dialog>`) se video zaustavlja pri zatvaranju: iframe se uklanja, a poster i link se vraćaju. **Ograničenje:** dok je fokus u cross-origin iframeu, `Esc` ide iframeu, pa dijalog zatvara dugme X ili Tab izlaz iz playera.
- CSP: `frame-src https://www.youtube-nocookie.com` (već u §13.3); `img-src` za `i.ytimg.com` više nije potreban za ovu komponentu (P3.SEC.02).

**Form polja (P1.DS.21)**, `src/components/forms/` (Astro) + `form.ts` (čista pravila) + `textarea-counter.ts` (ponašanje brojača) + `src/styles/form.css` (globalni, svako pravilo počinje sa `.field`, `.checkbox`, `.radio-card` ili `.form-status`, čuva test); testovi u `tests/unit/components/form.test.ts` i `tests/e2e/form.spec.ts`; primjeri na `/_dev/ui#input` … `#form-status`.
- Astro, a ne Svelte: `@astrojs/svelte` još nije podešen, a polja bez stanja se renderuju na serveru. Kao i Button, klase i helperi su zajednički (`form.ts`, `form.css`), pa ih Svelte forme (P1.CONT.03) koriste bez Astro komponente; stanje (`error`, `value`) forma prosljeđuje kao propse ili ga postavlja na isti markup.
- **Ugovor pristupačnosti (build pada ako se prekrši):** `id` mora početi slovom (`fieldIds()`); `label` je obavezan i neprazan (`requireLabel()`); `Checkbox` bez sadržaja u slotu pada. Svako polje ima pravi `<label for>`. `aria-describedby` navodi samo ono što postoji, redom: hint (`<id>-hint`), pa greška (`<id>-error`); `aria-invalid="true"` stoji samo uz stvarnu poruku (nikad `"false"`). Ove atribute postavlja komponenta posljednji, pa ih `...rest` ne može prepisati.
- `Input` (`type`: text, email, tel, url, search, number; `password` namjerno nije), `Textarea` (`maxlength`, `rows`, `value`), `Select` (nativni `<select>`, `options`, `placeholder` = prazna prva opcija da `required` radi) dijele `FieldShell` (label, hint, slot za kontrolu, greška). Visina kontrole je `--control-height-md` (48 px); veličina fonta nije ispod 16 px (iOS Safari inače zumira); granica je `--color-text-subtle` (≥ 3:1, WCAG 1.4.11), jer `--color-border-strong` (1,48:1) nije dovoljan.
- `FieldError`: tekst + ikona `circle-alert` (greška nikad samo bojom), nije live region; pri slanju fokus ide na prvo nevažeće polje i njegov `aria-describedby` čita grešku. Bez poruke ne renderuje ništa.
- **Brojač** (`Textarea` s `maxlength`): skriven (`hidden`) dok `textarea-counter.ts` ne radi (build-time broj bi bio pogrešan nakon prvog tastera). Broj je `aria-hidden` i **nije** u `aria-describedby` (zastario bi), a poseban `role="status"` govori samo pri promjeni nivoa: `near` (≥ 90 % limita, "N characters left.") i `limit` ("Character limit reached (N)."), pa kucanje ostaje tiho. Prvi sync nakon učitavanja ne govori. Dužina je UTF-16 kao `maxlength` i zod `.max()`. Jedan delegirani `input` listener po dokumentu + `onPage()` sync.
- `Checkbox`: labela je slot (može sadržavati link, npr. Privacy Policy), cijeli red je cilj klika (≥ 48 px); pravi `<input>` leži preko kvadrata (nevidljiv, ali fokusabilan), prsten fokusa crta kvadrat. `RadioCard`: pravi radio pokriva cijelu karticu (Tab ulazi u grupu, strelice biraju); ime je naslov (`aria-labelledby`), opis je `aria-describedby`; izabrano stanje je kvačica, ne samo boja. `FieldGroup` je `<fieldset>` + `<legend>` s hintom i greškom (`aria-describedby` na fieldsetu); s `radios` postaje `role="radiogroup"` i greška se izlaže kao `aria-invalid` na grupi, jer `aria-invalid` nije podržan na samom radiju (`jsx-a11y`). `layout="grid"` daje auto-fit mrežu kartica.
- `FormStatus`: uvijek prisutan `role="status"` + `aria-live="polite"` (region ubačen zajedno s tekstom se često ne najavi); stanja `idle` (prazno), `sending` (spinner), `success`, `error`. Poruka servera ("Please email me directly") ide ovdje, poruke po polju u `FieldError`.
- WebKit ne uparuje `:focus-visible` za radio fokusiran iz skripte, a Safari preskače radio dugmad s Tab dok Full Keyboard Access nije uključen; E2E prsten kartice provjerava samo u Chromiumu i Firefoxu. VoiceOver nije testiran (P1.QA.05). Fokus na prvo nevažeće polje i povezivanje s Turnstileom dolaze s formom (P1.CONT.03–04).

**Accordion (P1.DS.18)**, `src/components/ui/Accordion.astro` (wrapper) + `AccordionItem.astro` + `accordion.ts` (pure checks) + `src/styles/accordion.css` (global, every rule starts with `.accordion`); tests in `tests/unit/components/accordion.test.ts` and `tests/e2e/accordion.spec.ts`.
- Native `<details>`/`<summary>`, no JavaScript at all: Tab, Enter and Space come from the browser, and the page works without JS (prd.md FAQ). `AccordionItem` props: `summary` (required; empty fails the build), `open`, `name` (same name on several items = exclusive group, native `details[name]`), `id` (anchor, must start with a letter). The summary text is plain text (escaped), the chevron is a decorative `Icon`.
- Height animation is progressive enhancement: `::details-content` with `block-size` 0 → `auto` (`interpolate-size: allow-keywords`) plus an opacity fade, with `content-visibility` as a discrete transition. Chromium animates it; elsewhere the panel just toggles. This animates `block-size` (prd.md asks for "animirana visina"), an exception to AGENTS.md §6.3 that applies only to this panel. With reduced motion the duration tokens are 0.01 ms, so it toggles instantly. Print shows every panel open.
- FX: the summary is shielded as `text` and the panel body as `accent` (it may hold links), P1.FX.12.
- Opening an item from a `#id` in the URL (the id sits on `<details>` itself, which browsers do not reveal on their own) is done by the FAQ page (P2.PAGES.02): `src/layouts/faq-hash.ts` opens the matching item on load and on `hashchange`, and never closes one. Not done: VoiceOver (P1.QA.05).

**LogoMarquee (P1.DS.16)**, `src/components/ui/LogoMarquee.astro` + `logo-marquee.ts` (pravila, `LOGO_HEIGHT_PX`) + `src/styles/logo-marquee.css` (global, svako pravilo počinje sa `.logo-marquee`); testovi u `tests/unit/components/logo-marquee.test.ts` i `tests/e2e/logo-marquee.spec.ts`; fixture logotipi (generički, ničiji) u `tests/fixtures/logos/`.
- Props: `logos: { name, src: ImageMetadata, href? }[]` (`name` je `alt`; prazan ili ponovljen naziv, prazna lista i `href` koji nije `https://` ruše build), `label` (obavezan, ime liste) i `newTabLabel`. Čist CSS, bez JS-a i bez skripte u bundleu.
- **Petlja bez skoka:** track ima dvije identične grupe, svaka najmanje širine strip-a (`min-inline-size: 100cqw`, strip je `container-type: inline-size`, pa i dva logotipa popune red), a animacija pomjera track za tačno `-50%` (jedna grupa). Razmak je `padding-inline` na svakoj stavci, pa je šav između grupa isti kao svaki drugi razmak. E2E provjerava da kopija počinje tačno jednu širinu grupe poslije originala. Trajanje kruga je `--dur-marquee` (40 s); brzina zavisi od širine grupe (više logotipa = brže), jer inline `style` blokira CSP (§13.3).
- **A11y:** prava lista je prva grupa (`role="list"` + `aria-label`, `alt` = naziv klijenta). Druga grupa je vizuelna kopija: `aria-hidden="true"`, `inert`, `alt=""` i **bez linkova**, pa nije u tab redoslijedu. Logotip s `href` je običan `<a>` (`target="_blank"`, `rel="noopener noreferrer"`, `data-cursor="open"`, skriveni "(opens in a new tab)"). Kretanje staje na hover (samo uz `(hover: hover)`, da dodir ne ostavi traku zaglavljenom) i na `:focus-within`.
- **Uz reduced motion i u printu** traka je statična: bez animacije, kopije i fade-a na rubovima, logotipi se prelamaju u jedan centriran red (`@media (prefers-reduced-motion: reduce), print`). Rubovi se inače gase maskom (`--marquee-fade` 8 %).
- Slike idu kroz `Picture` (fiksna veličina: visina `LOGO_HEIGHT_PX` 40, širina iz omjera izvora, `placeholder={false}`), pa SVG i raster rade isto. Logotipi su prigušeni (`opacity` 0,7) i na hover ili fokus linka idu na 1; ostaju u svojim bojama. Tamni logotipi na crnoj pozadini nestaju, pa se uz logotipe klijenata (P1.HOME.04) pregleda svaki, a po potrebi se koristi svijetla varijanta.
- Nije mjereno: kontrast logotipa iznad vortexa (nisu tekst, pa nemaju štit iz P1.FX.12), VoiceOver (P1.QA.05).

**StatCounter (P1.DS.17)**, `src/components/ui/StatCounter.astro` + `stat-counter.ts` (čista pravila, konstante atributa) + `stat-counter-controller.ts` (ponašanje); testovi u `tests/unit/components/stat-counter.test.ts` i `tests/e2e/stat-counter.spec.ts`; primjeri na `/_dev/ui#stat-counter`.
- Props: `value` (broj ≥ 0, konačna vrijednost), `label`, `source` (obavezan, ne prikazuje se, AGENTS.md §7; prazan ruši build), `decimals` (0–3), `prefix` i `suffix` (kratki simboli do 6 znakova: `€`, `%`, `+`, `k`; ne broje se) i `approximate` (dodaje `~`). Nevažeći `value` (NaN, beskonačan, negativan), `decimals` ili predug simbol ruše build (`validateStat()`).
- **Stranica nosi konačnu brojku.** Server renderuje konačni broj (`1,250`, US format preko `Intl`), pa je tačno bez JS-a, uz reduced motion, u printu i prije nego skripta krene. Nema `opacity: 0` ni skrivanja: brojanje samo prepisuje tekst jednog `<span data-stat-number>`.
- **Brojanje:** `IntersectionObserver` (prag 50 % vidljivosti), jednom po brojaču. Dok ne uđe u viewport, broj stoji na `0` (`data-stat-state="waiting"`), pa `counting` i `done`. Jedan rAF po brojaču, ease-out quart, `STAT_COUNT_DURATION_MS` 1400 ms; zadnji korak upisuje tačno konačni tekst. Nema skoka layouta: nevidljiva kopija konačne brojke (`::before` s `attr(data-final)`, visina 0) drži širinu, a `tabular-nums` drži cifre iste širine. Uz reduced motion (i ako se uključi usred brojanja), u printu (`beforeprint`) i bez `IntersectionObserver`-a odmah se vraća konačni broj; cleanup na `astro:before-swap` ga također vraća, da stranica iz history cachea ne dobije nule (`onPage()`, §8).
- **Čitač ekrana:** nacrtana brojka je `aria-hidden`, a pored nje je vizuelno skriven tekst s konačnom vrijednošću (`about 40%`, kao `Metric`). Čitač tako nikad ne najavljuje brojanje cifru po cifru i uvijek čita konačnu brojku. Obični `aria-label` na `div` ili `span` se ne čita pouzdano, zato je blizanac običan tekst (odstupanje od formulacije "`aria-label`" u prd.md P1.DS.17).
- Tekst je pod štitom iznad vortexa (P1.FX.12): vrijednost `large` (veliki tekst, 3:1), labela `muted`.
- Nije provjereno: VoiceOver i NVDA (P1.QA.05; provjereno je samo šta je u DOM-u), kontrast iznad vortexa (mjeri P1.FX.12 uz pravu sekciju, P1.HOME.07), pravi iOS i Android uređaj (P1.QA.08; E2E prolazi u chromium, webkit, Pixel 7 i iPhone 15 emulaciji). Pravi brojevi i grupisanje u sekciju Stats (`<dl>`) su P1.HOME.07.

**TestimonialCard and TestimonialSlider (P1.DS.15)**, `src/components/ui/TestimonialCard.astro`, `TestimonialSlider.astro`, `testimonial.ts` (pure rules) and `testimonial-slider-controller.ts`; tests in `tests/unit/components/testimonial.test.ts` and `tests/e2e/testimonial.spec.ts`; examples on `/_dev/ui#testimonial-card` and `#testimonial-slider`.
- **Card** props: `quote`, `author`, `position` (job title), `company`, `photo?`, `rating?` (1–5) and `source?` (`direct` | `clutch` | `google`). It is named `position`, not `role`, because lint reads `role=` on a component as an ARIA attribute. The quote is shown verbatim and never cut: empty text, a quote over `QUOTE_MAX` (400, the same constant as the `testimonials` schema) and a rating that is not a whole number 1–5 fail the build (`validateTestimonial()`). Rating and platform are plain text above the quote ("Rated 5 out of 5 · Clutch review"; `direct` says nothing), not stars: the platform and the number are the claim, a drawing of stars would add none. The photo is decorative (`alt=""`, the name sits beside it). The card is an opaque `surface-1` block, so its text needs no FX shield (P1.FX.12). P4.REF.15: the English translation comes first with its label; the exact original remains inside a native, closed `details` with language markup and a "Read original" summary. The optional `logo` is decorative beside the author and the optional `projectHref` points to a published case study only. These native controls participate in the tab order and work without JS. Card padding and gaps are smaller; the home section uses compact spacing.
- **Slider** props: `label` (name of the carousel, required), `items` (`SliderTestimonial[]`, schema-shaped: `quote, author, role, company, photo?, rating?, source?, lang?, quoteEn?, logo?, projectHref?`; empty fails the build) and `id`. Markup follows the APG carousel pattern: `role="region" aria-roledescription="carousel"`, and each slide is `role="group" aria-roledescription="slide" aria-label="2 of 5"`. A list (`ul`) is not used, because a `role="group"` child would break its list semantics.
- **Works without JavaScript:** the row is plain `overflow-x: auto` with `scroll-snap-type: x mandatory`, so swiping, trackpads and the arrow keys work natively. The row is `tabindex="0"` (a keyboard cannot scroll an area it cannot focus; WCAG 2.1.1) with a justified lint exception. Cards are `min(85%, 26rem)` wide, so the next one peeks in and shows that the row scrolls. In print the row wraps and the bar is hidden.
- **With JavaScript** (`installTestimonialSliders()`, delegated click listener once per visit; scroll and resize listeners per page through `onPage()`): the bar (Previous and Next buttons plus a live position text, "Testimonials 1–2 of 5") is shown only when the cards do not all fit (`overflows()`; a single card has no bar). A press scrolls one slide (`targetSlide()`), smoothly unless reduced motion. At either end the button gets `aria-disabled="true"` and stays focusable, so focus is never lost under the user's hands (the same choice as a loading Button). The position text is rewritten only when it changes, so the live region does not repeat itself. The buttons are 48 × 48 px icon buttons that share `button.css`.
- **No autoplay:** nothing moves unless the visitor asks, so no pause control is needed (WCAG 2.2.2). That is the "bez auto-playa" choice in prd.md P1.DS.15.
- **Not covered:** dragging with the mouse (desktop uses the buttons or the trackpad; unlike the BeforeAfter divider, a card row does not need a drag), pagination dots, and the contrast of the position text and buttons over the vortex (they carry FX shields, but the measurement belongs to P1.HOME.08 with the real section). VoiceOver (P1.QA.05) and a real iOS and Android swipe (P1.QA.08) are not tested.

**Picture (P1.DS.23)**, `src/components/media/Picture.astro` + `picture.ts` (čista pravila); testovi u `tests/unit/components/picture.test.ts` i `tests/e2e/picture.spec.ts`.
- Jedini način da se na stranicu stavi rasterska slika (AGENTS.md §6.2). Omotava `astro:assets` `<Picture>`: AVIF + WebP uz originalni format kao fallback, `width`/`height` iz izvora (nema layout shifta), `max-width: 100%; height: auto`. Prima samo uvezen `ImageMetadata` (nema spoljnih URL-ova slika, §15). Svi potrošači (`Gallery`, `Feature`, `BeforeAfter`, `Quote`, `VideoWalkthrough`, `LiteYouTube`) ga koriste; `IMAGE_FORMATS` je uklonjen.
- **SVG (P1.DS.16):** izvor s `format === 'svg'` (logotipi klijenata) se propušta nepromijenjen kao običan `<img>` (`<Image format="svg">`): bez AVIF/WebP izvora i bez promjene veličine, jer je SVG već nezavisan od rezolucije; zadaje se samo prikazana veličina. Bez toga produkcijski build odbija SVG (dev ga ne odbija, pa se SVG provjerava i pravim `pnpm build`).
- **`alt` je obavezan i provjerava se pri renderu (build pada):** prazan, prazan-nakon-trima ili nedefinisan `alt` ruši build; `alt=""` je dozvoljen samo uz `decorative` (tip je unija `{ alt: string } | { alt: ''; decorative: true }`, a `decorative` s nepraznim `alt`om također ruši build). Odbija se `alt` koji počinje s "image of" / "picture of" (§12.3) i `alt` koji izgleda kao ime fajla (`.png`, `.webp`…). Astro serijalizuje prazan `alt` kao goli atribut `alt`, što HTML čita kao `alt=""`.
- **Veličine:** fluidna slika (default) mora imati `sizes`, inače build pada (bez njega browser pretpostavlja 100vw i skida najveći kandidat); `widths` default 480, 800, 1200 (Astro preskače šire od izvora). Slika fiksne veličine (avatar) prosljeđuje `width` + `height` zajedno i dobija `densities` 1× i 2×; miješanje načina (`width` sa `sizes`/`widths`, `densities` bez veličine) ruši build.
- **Učitavanje:** default `loading="lazy" decoding="async"`; `priority` (LCP ili ostalo iznad prvog ekrana) daje `loading="eager" decoding="sync" fetchpriority="high"`.
- **Preload LCP slike (P3.PERF.07):** `PicturePreload.astro` u `head` slotu `BaseLayout`a, s istim `src`, `sizes` i `widths` kao `Picture` (inače se skidaju dva fajla). Slot je namjerno ispred fontova i skripti: slika tada uglavnom stigne prije CSS-a i nacrta se u prvom frejmu (u CI-u ne uvijek). Ako zakasni i jedan frejm, Lighthouse u LCP uračuna i fontove i poster vortexa (razlika ~600 ms). Koriste ga `/lab` i `CaseStudyLayout` (cover ili poster videa, P3.PERF.12).
- **Pregled slika (P3.PERF.03):** `sizes` prati stvarnu širinu na izgrađenim stranicama: `FULL_WIDTH_SIZES` (+ `FULL_WIDTH_WIDTHS` do 2000 px) za covere, video postere i BeforeAfter, `CARD_GRID_SIZES` za `<Grid min="lg">` kartice; kad se layout promijeni, mijenjaju se i ove vrijednosti. `priority` imaju cover case studyja i posta, poster videa koji zamjenjuje cover, te prva kartica na `/work`, `/lab` i blogu. Fallback za WebP izvor ostaje WebP (`resolveFallbackFormat`), jer Astro inače pravi PNG i do ~10× veći. AVIF kvalitet je Sharp default (50): na screenshotu kataloga se ne razlikuje od izvora, a hero varijante su ispod 60 KB (§14). Ograničenje: thumbnaili su 800 px, pa su na tabletu s 2× ekranom mekši (kartica ~712 px).
- **Placeholder:** `<img>` ima `--color-surface-1` blok pravog omjera dok se fajl ne učita (`data-placeholder`, isključuje se `placeholder={false}` za slike s providnošću). Pravi blur-up (npr. 24 px WebP kao data URI) traži build-time biblioteku za slike (`sharp` kao direktnu zavisnost); izabran je običan blok (Zijadova odluka 2026-11-29), pa se blur može dodati kasnije bez promjene API-ja. Inline `style` se ne koristi zbog CSP-a (§13.3).
- Stil je `<style is:global>` sa `.picture`, pa potrošači dodaju vlastitu klasu (`class`), a oblik rješavaju iz roditelja (`.parent :global(.x)`), kao i do sada.

**ProjectCard (P1.DS.14)**, `src/components/ui/ProjectCard.astro` + `project-card.ts` (tipovi, atributi, helperi) + `project-card-controller.ts` (hover preview); stilovi u `src/styles/project-card.css` (globalni, svako pravilo počinje sa `.project-card`); testovi u `tests/unit/components/project-card.test.ts` i `tests/e2e/project-card.spec.ts`.
- Props: `href` (root-relativna putanja case studyja; `https://` i `//` ruše build), `title`, `description` (iz `cardDescription`), `type` (`app | website | video`), `stack` (prikazuju se prva 3), `image` + `imageAlt` (`thumb` i `thumbAlt` iz kolekcije), `headingLevel` (2–6, obavezan: kartica ne zna gdje stoji u outlineu), `size: large | small` (16:10 s `outcome` tekstom, odnosno 4:3), `format: full | short` (`full` dobija akcentnu oznaku "Full case study", prd.md §7.2), `outcome?` (samo large), `hoverVideo?`.
- Jedan link po kartici: link u naslovu se rasteže preko cijele kartice (`::after`), pa je to jedan tab stop, a čitač ekrana čuje projekat jednom. Sličica je izvan linka, pa se njen `alt` ne lijepi na ime linka. Fokus prsten crta kartica (`:has(.project-card__link:focus-visible)`), jer sam link nema outline.
- Kursor (P1.FX.17): kartica je `data-cursor="view"`, a poster video projekta `data-cursor="play"` (samo medijski dio, nikad dio s tekstom).
- Hover preview: `<video muted loop playsinline preload="none">` nema `src` dok kontroler ne dozvoli preview; `data-src` se kopira u `src` tek kad je `(hover: hover) and (pointer: fine)` i nema reduced motiona (`previewAllowed()`), pa touch uređaji ne skidaju video. Pokreće ga miš (`pointerover`, ne dodir) ili tastaturni fokus (`:focus-visible`); pri odlasku se video pauzira i vraća na početak. Kartica dobija `data-preview="playing"` tek kad video zaista svira (događaj `playing`), pa nema crnog kadra dok se učitava. Putanja videa mora biti root-relativna `.mp4` ili `.webm`. Jedan delegirani set listenera po dokumentu, radi i nakon view transitiona.
- Hover efekti (zumiranje slike, strelica, okvir) su unutar `@media (hover: hover)`; animiraju se samo `transform` i `opacity` (okvir je `::before` sloj koji se pretapa). Provjereno na 375, 768, 1280 i 1920 px: 0 horizontalnog skrola.
- Ne pokriva: sam asset hover videa (MP4/WebM ≤ 600 KB) i njegovo snimanje, to ostaje P1.WORK.24; zamjena `<Picture>` zajedničkim wrapperom ide u P1.DS.23.

**Breadcrumbs (P1.DS.22)**, `src/components/layout/Breadcrumbs.astro` + `breadcrumbs.ts`; testovi u `tests/unit/components/breadcrumbs.test.ts` i `tests/e2e/breadcrumbs.spec.ts`.
- Svaka stranica osim Home ima stazu iznad H1 (prd.md §7). `items` (`{ name, path }`) počinju **poslije** Home, isto kao `breadcrumbList()` (§12.2); Home se dodaje u oba slučaja. Stranica definiše listu jednom i prosljeđuje je komponenti i JSON-LD grafu, pa se vidljiva staza i strukturirani podaci ne mogu razići (test to provjerava).
- Markup: `<nav aria-label="Breadcrumb"><ol role="list">`; pretci su `Link` (quiet), zadnja stavka je tekst s `aria-current="page"`, a separator (`chevron-right`) je `aria-hidden`. Prazna lista, prazan naziv i putanja koja nije root-relativna ruše build. Dugačak naziv se prelama, a staza ima `muted` štit iznad canvasa (P1.FX.12). Skriva se u printu.
- Komponenta sama ne ispisuje JSON-LD (jedan `@graph` po stranici, ne više skripti).

**SkipLink (P1.DS.25)**, `src/components/layout/SkipLink.astro` + `skip-link.ts`; testovi u `tests/unit/components/skip-link.test.ts` i `tests/e2e/skip-link.spec.ts`.
- Prvi fokusabilni element svake stranice (WCAG 2.4.1). Props: `target` (id cilja, default `main-content`) i default slot za tekst (`Skip to main content`).
- Parkiran je iznad viewporta preko `transform` (ne `display: none` ni `visibility`, jer bi ga to izbacilo iz tab redoslijeda); na `:focus` (ne samo `:focus-visible`, da fokusiran link nikad nije nevidljiv) klizi unutra. Pozicija je `fixed` s `--z-skip-link`; akcentna pozadina s tamnim tekstom (5,47:1), visina `--control-height-md`. Uz reduced motion klizanje je trenutno (`motion.css`).
- **Ugovor s layoutom:** `<main>` mora dobiti `mainContentAttributes` iz `skip-link.ts` (`id="main-content"`, `tabindex="-1"`). `tabindex="-1"` je potreban da fokus stvarno ode u `<main>`, pa sljedeći Tab počinje unutar sadržaja (Safari i stariji browseri samo skroluju na fragment). BaseLayout (P1.LAY.01) renderuje `SkipLink` prvi u `<body>`; do tada to radi `/_dev/ui`.

**BaseLayout (P1.LAY.01)**, `src/layouts/BaseLayout.astro`; test u `tests/unit/layouts/base-layout.test.ts`.
- Jedini omotač dokumenta: `<html lang="en">`, charset i viewport, `robots` iz `ROBOTS_META` (§4; prop `noindex` ga forsira za dev stranice i 404), `<title>`, opcioni `description`, `FontPreload`, a zatim `SkipLink` prvi u `<body>`, `<main {...mainContentAttributes}>` i slotovi.
- Globalni stilovi se uvoze samo ovdje, redom `tokens` → `fonts` → `reset` → `base` → `motion`; stranice ne uvoze globalni CSS.
- Slotovi za naredne taskove, da se stranice ne diraju: `head` (SEO.astro, P1.LAY.02), `header` (Header.astro, P1.LAY.03), `footer` (P1.LAY.06). Do tada `title` je cijeli naslov kako ga stranica formatira (pravilo iz §12.1 preuzima SEO.astro).
- Props: `title` (obavezan), `description?`, `noindex?`. Pozicija canvasa vortexa (P1.FX.02) nije ovdje; `FxCanvas` ulazi kroz layout u tom tasku.

**Header (P1.LAY.03)**, `src/components/layout/Header.astro` + `header.ts` (čista pravila) + `src/data/nav.ts` (linkovi, CTA); testovi u `tests/unit/components/header.test.ts` i `tests/e2e/header.spec.ts`.
- BaseLayout ga renderuje kao zadani sadržaj slota `header` (`<Header path={path} />`), pa ga svaka stranica dobija bez izmjena; stranica može proslijediti vlastiti `header` sadržaj da ga zamijeni.
- Sadržaj: wordmark (`site.name`, link na `/`, `aria-label` "Zijad Lejlić, home" koji sadrži vidljivi tekst, WCAG 2.5.3), `<nav aria-label="Primary">` s listom iz `PRIMARY_NAV` (Work, Services, About, Process, Estimate; Blog je privremeno samo u footeru (P4.REF.05); `Link` varijanta `quiet`), `AvailabilityBadge` (čita `site.ts`) i CTA `Button` "Book a call" (`size="sm"`, `magnetic`) koji vodi na `/contact`. Svi interni linkovi prefetchuju na hover (`data-astro-prefetch`).
- `aria-current`: `navCurrent(path, href)` vraća `page` za tačno poklapanje (putanja se normalizuje: bez upita, `.html`, `index.html` i završnog slasha, jer `build.format: 'file'` daje `/about.html`), `true` za stranicu unutar sekcije (`/work/avicena` → Work) i ništa inače; `/` se poklapa samo sa Home. Aktivan link zadržava nacrtanu podvlaku.
- Prelomne tačke: do 64em (1024 px) lista linkova je skrivena (`display: none`), a nosi je mobilni meni (P1.LAY.05); badge se prikazuje od 80em (1280 px), jer se na 1024 px sudara s listom. Provjereno: nijedan element headera ne prelazi viewport na 375, 768, 1024, 1280 i 1920 px.
- **Ponašanje pri skrolu (P1.LAY.04)**, `header-scroll.ts` + pravila u `header.ts` (`nextHeaderState`, `revealHeader`, `clampScroll`; testovi u `tests/unit/components/header-scroll.test.ts` i `tests/e2e/header.spec.ts`). Header je `position: sticky` (zadržava mjesto u toku dokumenta, pa skrivanje ne pomjera layout), a `data-header-state` ima tri vrijednosti: `top` (do 8 px od vrha, pozadina providna), `shown` (preko sadržaja, pozadina `--color-bg` 88 % + donja linija) i `hidden` (`translateY(-100%)`). Server renderuje `top`, a skripta ispravlja stanje za stranicu vraćenu usred skrola. Pravila: header se ne krije dok stranica nije prošla njegovu visinu (96 px); skrol dolje za 12 px od zadnje tačke obrata ga krije, skrol gore za 6 px ga vraća (tačka obrata prati najdalju poziciju u smjeru kretanja). **iOS bounce:** pozicija se stegne na `[0, scrollHeight − clientHeight]`, pa odbijanje iznad vrha ili ispod kraja izgleda kao mirovanje i ne može sakriti ni pokazati header. Čita se jednom po frameu (rAF, pasivni `scroll`). Fokus unutar skrivenog headera ga vraća (`focusin`), pa tastaturni korisnik nikad ne ostane izvan ekrana. Animiraju se samo `transform` (header) i `opacity` (pozadina je zaseban `::before` sloj); uz reduced motion tranzicije traju 0,01 ms (`motion.css`). Bez JS-a (`scripting: none`) header je `position: relative` i odskroluje s stranicom, da providan header ne pluta preko teksta. Mobilni meni je `<dialog>` u top layeru, pa ga transform headera ne dira. Kontrast teksta headera iznad najsvjetlijeg dijela vortexa mjeri P1.FX.12. U printu je skriven.
- Kontrast teksta headera iznad najsvjetlijeg dijela vortexa se mjeri u P1.FX.12; axe za cijeli sajt je P1.QA.03 (zahtijeva `@axe-core/playwright`).
- **Bez duplikata uz hero (P1.LAY.12)**, `header.ts` (`HEADER_HERO_ATTR`, `HEADER_HERO_ATTRIBUTES`, `HEADER_HERO_PASSED_ATTR`, `heroRootMargin()`) + `header-scroll.ts` (`watchHero()`); testovi u `tests/unit/components/header.test.ts` i `tests/e2e/header.spec.ts` ("next to the hero"). Hero na Home nosi `data-header-hero` (`HEADER_HERO_ATTRIBUTES`), jer i sam prikazuje "Book a call" i badge. Badge i CTA u headeru su u omotačima `.site-header__echo--badge` i `--cta`; dok stranica ima hero (`html:has([data-header-hero])`), a header nema `data-hero-passed`, omotači su `visibility: hidden` + `opacity: 0`: zadržavaju mjesto (toggle menija se ne pomjera), nisu u tab redoslijedu ni u accessibility stablu. Skript posmatra hero `IntersectionObserver`-om s gornjom marginom jednakom visini headera (traka ispod headera se ne računa) i postavlja `data-hero-passed` dok je hero van ekrana; tada se elementi pojave fadeom (`opacity`, `--dur-fast`; `visibility` se pali odmah, a pri skrivanju gasi tek nakon fadea). Uz reduced motion trajanja padaju na 0,01 ms (`motion.css`), pa je promjena trenutna. Fokusiran CTA ostaje vidljiv kad se hero vrati (`:not(:focus-within)`). Pravilo je u CSS-u, pa nema treptaja duplikata prije skripte, a bez JS-a (header tada postoji samo na vrhu stranice) Home pokazuje svaki element jednom. Stranice bez heroa se ne mijenjaju. Bez `IntersectionObserver`-a header pokazuje sve (bolje duplikat nego CTA koji nedostaje). Usput popravljeno: pravilo ispod 23em je sakrivalo svaki `.button` u redu akcija headera, pa i CTA u mobilnom meniju (dijalog je potomak headera); sad krije samo `.site-header__echo--cta`.

**Mobile menu (P1.LAY.05)**, `src/components/layout/MobileMenu.astro` + `mobile-menu.ts` (konstante, `closesMenu()`) + `mobile-menu-controller.ts`; testovi u `tests/unit/components/mobile-menu.test.ts` i `tests/e2e/mobile-menu.spec.ts`.
- Header ga renderuje u `.site-header__actions`: dugme `aria-label="Open menu"` (`aria-haspopup="dialog"`, `aria-controls="mobile-menu"`, `aria-expanded`) i `<dialog id="mobile-menu" aria-label="Menu">` preko cijelog ekrana (wordmark, X, `PRIMARY_NAV` kao veliki linkovi, CTA i badge). Dugme se krije od 64em (tada header prikazuje listu linkova).
- Otvara ga isti delegirani listener kao Modal (`data-modal-open`); kontroler zove `installModalTriggers()` jer stranica bez `Modal.astro` ga ne učitava. Fokus trap, `Esc`, povratak fokusa na dugme i zaključan skrol dolaze iz `modal-controller.ts`. `aria-expanded` prati atribut `open` na dijalogu (MutationObserver), pa je tačan za svaki put zatvaranja. Klik na link zatvara meni osim uz ctrl/cmd/shift/alt ili srednji klik (`closesMenu()`); prelaz na desktop širinu (`matchMedia('(min-width: 64em)')`) ga zatvara. Header se renderuje ponovo pri svakoj navigaciji, pa sve ide kroz `onPage()`.
- Pozadina overlaya je puna `--color-bg`, ne providna: tekst se ne mjeri nad vortexom. Ulaz: dijalog fade, linkovi se redom podižu (`@starting-style`, samo `opacity` i `transform`, kašnjenje `--menu-index`); izlaz je fade dijaloga uz `allow-discrete`, gdje je podržan. Uz reduced motion ostaje samo fade dijaloga (`data-motion="fade"`).
- Ispod 23em (360 px) CTA se krije u headeru i ostaje u meniju. Bez JavaScripta (`@media (scripting: none)`) toggle je skriven, a lista linkova se prikazuje u drugom redu headera.

**Route focus (P1.LAY.09)**, `src/components/layout/RouteFocus.astro` + `route-focus.ts`; testovi u `tests/unit/components/route-focus.test.ts` i `tests/e2e/route-focus.spec.ts`.
- Nakon client-side navigacije fokus ostaje na `<body>` jer je stari element nestao, pa čitač ekrana nastavlja od vrha headera. `initRouteFocus()` (jednom po posjeti, listeneri na `document`) bilježi `astro:after-swap`, a na sljedeći `astro:page-load` fokusira `<h1>` unutar `<main>` (zatim bilo koji `<h1>`, zatim `<main>`). Prvo puno učitavanje se ne dira.
- `tabindex="-1"` se dodaje u runtimeu (h1 nije fokusabilan, a bez JS-a nema navigacije); `focus({ preventScroll: true })`, pa Back/Forward zadržavaju poziciju skrola koju je router vratio. Ako URL ima hash čiji element postoji na novoj stranici, fokus se ne dira (anchor pobjeđuje). Prsten se ne crta za fokus iz skripte (`base.css`).
- **Najava:** `<ClientRouter />` sam ubacuje `aria-live="assertive"` region (`.astro-route-announcer`) s `document.title` nakon svake navigacije; drugi region se namjerno ne dodaje (dupla najava). Zato je `title` svake stranice ono što se čuje (§12.1).

**Hero (P1.HOME.02)**, `src/components/sections/Hero.astro` + `hero.ts` (odobren copy, `HERO_COPY`, `HOME_META`); testovi u `tests/unit/components/hero.test.ts` i `tests/e2e/hero.spec.ts`.
- Smjer C · Off-axis (P1.DS.01), copy iz P5.UP.01 doslovno. `<section aria-labelledby="hero-title">`: mono labele gore (`site.jobTitle` i živi sat `Local time HH:MM CET`, isti `local-clock.ts` kao footer, skriven bez JS-a), dolje lijevo H1 (`Heading` nivo 1, veličina `h1`, štit `large`), podnaslov (`Text` lead, muted), glavni CTA `View work` (`#selected-work`: skok na listu projekata iza tunela, `SELECTED_WORK_ID`) i sekundarni `Book a call` (`HEADER_CTA`, `/contact`), oba `magnetic`, pa `AvailabilityBadge` i dekorativna labela `Scroll` (od 64em).
- Visina je `100svh` minus sticky header (`--control-height-sm` + 2 × `--space-4`). CTA-ovi su na svim širinama ispod podnaslova (P1.FACE.16).
- **Sidro za lice:** prazan `<div data-fx-face aria-hidden="true">` (`FACE_ANCHOR_ATTRIBUTE` iz `src/fx/face/hero-anchor.ts`). Kutija po breakpointu je u CSS-u heroja; FX je samo čita (§7.4). Od P1.FACE.16 ([ADR-024](docs/adr/024-hero-portrait.md)) glava je veliki portret:
  - **Desktop** (od 64em): desno od H1, visina kutije `min(74svh, 48vw)`. H1 je `min(--text-h1, 5.8vw, 5rem)` da prvi red ne pređe preko glave (P5.UP.01). Dugmad su ispod podnaslova, a badge dolje desno u visini dugmadi.
  - **Tablet** (od 48em): isto, `min(44svh, 46vw)`, badge ispod dugmadi.
  - **Telefon:** sidro je u toku dokumenta, u srednjem redu mreže (`min-block-size: 24svh`, P5.UP.01: oba dugmeta stanu na prvi ekran na 390 × 664 i 375 × 667; na višem ekranu raste), između headera i H1, pa glava po konstrukciji ne može preklopiti ni logo ni H1. Mono labele su sakrivene. Na kratkom telefonu (360 × 640) hero raste preko prvog ekrana, a H1 ostaje vidljiv.
  - **Kratki ekrani (P6.REF.24):** na telefonima visine do 700 px uklonjen je prazan red labela iz hero mreže. Manji razmaci, lokalno fluidan H1, lead veličine body tokena i uži horizontalni padding dugmadi čuvaju prostor za oba CTA-a bez skraćivanja copyja. Do 600 px sidro ima minimum `max(--space-9, 18svh)`. U landscape prikazu ispod 64em i do 32em visine tekst i portret su u dva stupca u toku dokumenta (portret desno, kao na tabletu), pa se sadržaj po potrebi može prirodno skrolati. `100svh` ostaje radi stabilnosti pri povlačenju Safari trake; mobilni padding uzima u obzir izložene `safe-area-inset-*` vrijednosti bez promjene globalnog viewport meta taga. Desktop i uobičajeni tablet/viši telefon ostaju po postojećem rasporedu.
  - Glava nigdje nije zatamnjena (`--fx-face-dim` 0), a vrat izblijedi (`--fx-face-fade` 0,2). Snimke: [docs/design/p1-face-16/](docs/design/p1-face-16/README.md). Raniji rasporedi: `docs/design/p1-face-10/` i `p1-face-13/`.
- "Meet me" nije u ovom tasku: dolazi u P1.HOME.03 iza `site.introVideoYoutubeId`, zajedno s modalom. JSON-LD Home stranice je P1.HOME.12.
- **Mirni portret (P5.UP.18, [ADR-032](docs/adr/032-hero-still-portrait.md)):** sidro lica od prvog prikaza ima sliku glave (`head-poster.avif`, ~20 KB), pa desna strana heroja nikad nije prazna. `src/pages/index.astro` je preloaduje ispred fontova. Kad živa glava može da se nacrta, `initFx` stavi `data-fx-head` na canvas, a CSS u `Hero.astro` uz `running` ugasi sliku za 400 ms. Slika leži preko canvasa, pa je to pravo pretapanje. Atribut je na canvasu jer on preživi navigaciju: na povratku na Home slika ne bljesne. Bez WebGL-a, uz reduced motion, `?fx=off`, bez JS-a i nakon izgubljenog konteksta slika ostaje ili se vrati. Živa glava kreće iz iste poze (`REST_YAW_DEG`) i bez intra (§7.4). Kad se promijeni izgled ili poza glave, slika se snima ponovo: `node scripts/fx/capture-shape.ts head <out-dir>`, pa AVIF 640 × 640 (quality 24, effort 9, 4:2:0). Istu sliku koristi oblik `head` na About. LCP je H1 ili ova slika, zavisno od toga šta je veće; s preloadom je uz reduced motion ranije izmjereno 1,73 s (P3.PERF.10, Lighthouse mobile).

**MeetMe (P1.HOME.03)**, `src/components/sections/MeetMe.astro` + `meet-me.ts` (copy, `meetMeEnabled()`); testovi u `tests/unit/components/meet-me.test.ts` i `tests/e2e/meet-me.spec.ts`.
- Hero ga renderuje u redu CTA-ova (ghost dugme "Meet me", `magnetic`). Prop `youtubeId` default je `site.introVideoYoutubeId`; **bez važećeg 11-znakovnog ID-a komponenta ne renderuje ništa** (nema mrtvog dugmeta dok video nije snimljen, P1.ABOUT.04–05). Uključivanje je izmjena jednog polja u `site.ts`.
- Dugme otvara `Modal` (`id="meet-me"`, `size="lg"`, naslov je ime dialoga) s `LiteYouTube` (0 zahtjeva prema YouTubeu prije klika na poster; zatvaranje modala zaustavlja video) i CTA `Book a call` u footeru modala (flow F5). Dok nema asseta, video nema poster (tamna površina s Play dugmetom); poster dolazi uz montažu (P1.ABOUT.05).
- Galerija `/_dev/ui#hero-meet-me` prosljeđuje demo ID, pa se uključeno stanje može provjeriti bez izmjene `site.ts`. Događaj `meet_me_open` (prd.md §6.10) dolazi s P1.ANL.03.

**Contact (P1.CONT.01)**, `src/pages/contact.astro` + `src/components/sections/CallTypeCard.astro` + `contact.ts` (copy, `CALL_TYPES`, `CONTACT_META`, `CONTACT_BREADCRUMBS`) + `src/lib/seo/contact-graph.ts`; testovi u `tests/unit/components/contact.test.ts`, `tests/unit/lib/seo/contact-graph.test.ts` i `tests/e2e/contact.spec.ts`.
- Redom: breadcrumbs, H1 i lead, `h2` "Book a call" s dvije kartice (`<article aria-labelledby>`, fiksne 2 kolone od 48em), zatim forma i `h2` "Contact details" s `<dl>`: email (`mailto:`), lokalno vrijeme (isti `local-clock.ts` kao footer i hero; cijeli red je skriven bez JS-a) i `AvailabilityBadge`. P4.REF.07 ističe vrijeme odgovora odmah ispod uvoda; dvije kartice razlikuju prvi razgovor od detaljne konsultacije, s punom širinom CTA-a na telefonu.
- Kartica linkuje direktno na Cal.com event type iz `site.cal` (`target="_blank"`, `rel` preko Buttona, skriveni " (opens in a new tab)", `data-cursor="open"`), pa se s Cal.com ništa ne učitava prije klika. Facade s embedom (P1.CONT.02) i forma (P1.CONT.03) dolaze bez promjene `CALL_TYPES`.
- Kartica je neprozirna (`surface-1`), pa tekst u njoj nema FX štit (`shield={false}`): ploča štita na posteru bi na kartici nacrtala tamni pravougaonik.
- JSON-LD: `WebSite`, `Person`, `BreadcrumbList` i `ContactPage` (`mainEntity → #person`).

**Cal.com facade (P1.CONT.02)**, `src/components/sections/CalEmbed.astro` + `cal-embed.ts` (konstante, `calEmbedUrl()`) + `cal-embed-controller.ts`; testovi u `tests/unit/components/cal-embed.test.ts` i `tests/e2e/contact.spec.ts`.
- Kartice poziva na `/contact` su facade: dugme je link na Cal.com event type (`target="_blank"`), a atribut `data-cal-embed` (+ `data-cal-embed-title`) ga uz JS pretvara u otvaranje dijaloga. Jedan delegirani `click` listener po dokumentu; ctrl/cmd/shift/alt i srednji klik prate link. `CalEmbed` je jedan `Modal` (`id="cal-booking"`) bez iframea, pa prije klika stranica ne traži ništa od Cal.com (NFR-08).
- Klik pravi `<iframe>` u `[data-cal-embed-slot]` (`src` = event type + `theme=dark`, `title` = tip poziva, `referrerpolicy=strict-origin-when-cross-origin`), postavlja `href` fallback linka u footeru dijaloga ("Open on Cal.com instead") i otvara `Modal`; zatvaranje (X, backdrop, `Esc` iz dokumenta, navigacija) uklanja iframe. `calEmbedUrl()` vraća `null` za sve što nije `https://cal.com`, pa pogrešan link ostaje običan link, nikad iframe. CSP `frame-src` već dozvoljava `https://cal.com` (§13.3).
- **P5.UP.03:** `CalEmbed` renderuje `BaseLayout` na svakoj stranici. Svako "Book a call" dugme nosi `BOOK_CALL_ATTRS` (`data-cal-embed` = intro 15 min), a `href` ostaje `/contact` za rad bez JS-a. Listener je u capture fazi (prije `ClientRouter`-a); dugme iz mobilnog menija ili "Meet me" prvo zatvara taj dijalog. Panel ima fiksnu visinu, pa skrola samo iframe (`tests/e2e/book-call.spec.ts`).
- **Put do poziva (P5.UP.21):** `cal_booking_opened` (`call`) šalje `cal-embed-controller.ts` sa svakog dugmeta i kartice koja otvori kalendar, pa se broji klik, ne učitavanje iframea. `project_open` (`slug`) se prepoznaje po adresi linka `/work/<slug>` (`analytics-controller.ts`), a `testimonial_view` (`page`) se šalje jednom po pregledu kad element s `data-track-view` pređe donju četvrtinu ekrana. U Umamiju se put čita kao funnel `project_open` → `cal_booking_opened`. Ograničenje: dok je fokus u cross-origin iframeu `Esc` ide Cal.com stranici, pa dijalog zatvara X (isto kao LiteYouTube).

**ContactForm (P1.CONT.03)**, `src/components/sections/ContactForm.astro` + `contact-form.ts` (copy, id-jevi polja, payload, validacija, tumačenje odgovora; čisto) + `contact-form-controller.ts` (ponašanje); testovi u `tests/unit/components/contact-form.test.ts` i `tests/e2e/contact-form.spec.ts`.
- **Astro + vanilla TS, ne Svelte** (Zijadova odluka 2026-12-09): polja su postojeće Astro komponente iz P1.DS.21 (renderuju se na serveru, bez hidracije), a kontroler od ~250 linija radi validaciju, slanje i stanja. I kalkulator je Astro + vanilla TS (ADR-027).
- Polja i redoslijed (prd.md §7.10, shema §9.2): Name*, Email*, Project type* (select), Budget* (select), Message* (20–5000, brojač), Company (optional), Timeline (optional), Privacy checkbox* (link na `/privacy`), honeypot `website` (van ekrana, `aria-hidden`, `tabindex="-1"`) i mjesto `[data-turnstile-slot]` za Turnstile widget (P1.CONT.04, ispod). Opcije selecta i labele dolaze iz `src/server/schemas/contact.ts`, pa forma i email koriste iste nazive. P4.REF.07 naglašava postojeće opcije Other i Not sure yet, stavlja opcionalna polja na kraj i dodaje mailto alternativu uz submit. Obavezna polja, payload i serverska shema ostaju isti.
- **Bez JS-a:** forma ima `hidden` dok je kontroler ne otkrije (Turnstile traži JS, pa se bez njega ne može poslati), a `<noscript>` nudi `mailto:` link. `method="post"` i `novalidate` (poruke su iz sheme, ne browserove).
- **Validacija:** na submit kontroler gradi payload (`buildPayload()`: sirove vrijednosti, prazan timeline se izostavlja, `elapsedMs` od otkrivanja forme) i provjerava ga **istom** `contactSchema` kao server. Greška vidljivog polja ide na polje (isti markup kao `FieldError`, kloniran iz `<template>`, tekst kroz `textContent`; `aria-invalid` i id greške u `aria-describedby`), fokus ide na prvo nevažeće polje po redu u DOM-u, a status kaže "Please check the highlighted fields.". Greške skrivenih polja (token, honeypot, timer) idu u status tek kad su vidljiva polja ispravna. Poslije prvog submita greška polja prati unos (`input`/`change`).
- **Token:** čita se iz `cf-turnstile-response`, inputa koji Turnstile widget sam doda u svoj kontejner unutar forme. Bez tokena forma ne šalje ništa i traži "Complete the security check." (ili, kad se provjera ne može učitati, nudi email; ispod).
- **Slanje:** `fetch` POST JSON na `/api/contact` (`same-origin`, timeout 30 s preko `AbortController`, jer server u najgorem slučaju čeka Turnstile 2 × 5 s i Resend 2 × 8 s). Dugme dobija isti ugovor kao `Button` `loading` (`data-loading`, `aria-disabled`, spinner, "Sending"), forma `aria-busy`. `interpretResponse()`: `{ ok: true }` + 2xx → uspjeh (forma se prazni, status "Thanks, your message is on its way…" dobija fokus, forma emituje `contact-form:success` za P1.ANL.03); 422 s `fields` → greške po polju; ostale greške → poruka servera (do 200 znakova, kao tekst); bilo šta drugo (HTML stranica proxyja, prazno tijelo) i mrežna greška → generička poruka s email adresom. Kod greške unos ostaje.
- **Status** je stalno prisutan `role="status"` + `aria-live="polite"` s istim klasama kao `FormStatus`, ali poruka i ikone uvijek postoje u DOM-u, pa kontroler samo mijenja tekst i `hidden`.
- Kontroler je jedan po dokumentu (`onPage()`); navigacija usred slanja prekida zahtjev.

**Turnstile widget (P1.CONT.04)**, `src/components/sections/turnstile.ts` (čista pravila: URL skripte, provjera site keya, opcije widgeta) + `turnstile-loader.ts` (jedno učitavanje skripte po prozoru) + `turnstile-widget.ts` (životni ciklus u formi); testovi u `tests/unit/components/turnstile.test.ts` i `tests/e2e/contact-form.spec.ts` (blok "Turnstile"). Klijentski API provjeren u Cloudflare dokumentaciji 2026-12-12.
- **Explicit rendering:** `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad`, ubačen kao `async` skripta tek kad treba (URL se ne proxyja ni ne kešira, Cloudflare to zabranjuje). Loader rješava na `onload` callback; greška skripte ili 15 s bez odgovora (`TURNSTILE_LOAD_TIMEOUT_MS`) odbija i zaboravlja pokušaj.
- **Lijeno:** skripta se učitava kad forma dođe na 200 px od viewporta (`IntersectionObserver`, `TURNSTILE_PRELOAD_MARGIN`) ili kad bilo šta u formi dobije fokus, šta god je prije. Na `/contact` pri 1280 × 800 forma počinje na ~1290 px, pa posjeta koja ne skroluje do forme ne kontaktira Cloudflare. Bez `IntersectionObserver`-a učitava se odmah.
- **Opcije** (`widgetOptions()`): `action` je `CONTACT_TURNSTILE_ACTION` iz `src/server/schemas/contact.ts` (isti koji server provjerava), `theme: 'dark'`, `size: 'flexible'` (puna širina kolone, 65 px visine; slot rezerviše tu visinu, pa dugme ne skače), `response-field-name: 'cf-turnstile-response'`, `refresh-expired: 'auto'` (token traje 300 s, widget ga sam obnavlja). Managed mod je podešavanje widgeta u Cloudflare dashboardu, ne opcija. Jezik widgeta je Turnstileov `auto`.
- **Token je jednokratan:** poslije svakog odgovora osim 422 (validacija je prije koraka 9, pa token nije potrošen) kontroler zove `turnstile.reset()` i widget izdaje novi token. Na navigaciji (`onPage()` cleanup) widget se uklanja (`remove`).
- **Kad provjera ne može raditi:** skripta blokirana (ad blocker, mreža) → slot dobija `data-turnstile-state="failed"` i nestaje, a status odmah kaže "The security check could not load. Reload the page, or email me at …". Isto se kaže na submit bez tokena dok widget prijavljuje grešku (`error-callback`; Turnstile sam pokušava ponovo). Stanja slota: `idle`, `loading`, `ready`, `failed`.
- **Site key:** `PUBLIC_TURNSTILE_SITE_KEY` je obavezan (§9.7) i ide na slot kao `data-sitekey`. `checkSiteKey()` u `ContactForm.astro` ruši build ako ključ fali ili nema oblik site keya, i u produkciji ako je Cloudflareov testni ključ (`1x…AA`, `2x…AB`, `3x…FF`): testni ključ uvijek prolazi u widgetu, a pravi secret odbija svaki njegov token. Lokalno, u CI-u i na PR previewu koristi se javni testni ključ `1x00000000000000000000AA` (preview hostovi `pr-<n>-…workers.dev` se mijenjaju); preview Worker zato treba i testni secret. Produkcija čita repo varijablu `TURNSTILE_SITE_KEY` (`deploy.yml`).
- **Testovi:** zajednički Playwright fixture (`tests/fixtures/stable.ts`) servira lokalni stub (`tests/fixtures/turnstile.ts`) za svaki zahtjev prema `challenges.cloudflare.com`, pa nijedan test ne ide na Cloudflare; stub izdaje `test-token-1`, `test-token-2`… i bilježi opcije rendera i resetove. Pravi widget s testnim ključem i pravi siteverify s testnim secretom su provjereni ručno.
- CSP (§13.3) već dozvoljava `https://challenges.cloudflare.com` u `script-src` i `frame-src`; CSP header dolazi s P3.SEC.02.

**Services (P1.HOME.06)**, `src/components/sections/Services.astro` + `services.ts` (copy, `HOME_SERVICES`, `serviceHref()`); testovi u `tests/unit/components/services.test.ts` i `tests/e2e/services.spec.ts`.
- Home sekcija: `h2` i `ul` sa 6 accordion redova (`h3` = naziv usluge), 2 glavne (web aplikacije i websites) i 4 dodatne (promo i educational videos, SEO, AI integration), prema P4.REF.03. Redoslijed ikona za FX ostaje isti. Nazivi su isti kao `KNOWS_ABOUT` (test). Home prikazuje kratke opise, a `/services` zasebne konkretne opise i primjere iz `SERVICE_OVERVIEWS` (`services-index.ts`); linkovi prema case studyjima filtriraju se istim pravilom objave kao Work.
- **Linkovi:** karticu prati link "Learn more" na `/services#<slug>` samo kad postoji fajl stranice `/services` (`servicesPageExists()` nad `import.meta.glob`, isti pristup kao `llms.txt`). Do P2.SRV.01 kartice nemaju linkove, pa nema mrtvih; P2.SRV.10 prebacuje linkove na `/services/<slug>`.

**Estimate teaser i završni CTA (P4.REF.08)** — `EstimateTeaser.astro` na Homeu odmah poslije Services: jedna kompaktna kartica s linkom na `/estimate` i jasnom napomenom da email nije potreban za rezultat. Završni Home CTA ima samo postojeći, praćeni Book a call; Services pregled koristi kontekstualne tekstualne linkove umjesto ponovljenog Estimate dugmeta na kraju. `estimate-promotion.ts` mapira web apps, websites, promo i educational videos na postojeće `#type=…` stanje kalkulatora (§11.4); tip se može promijeniti prije nastavka. Na detaljima usluga postojeće Estimate dugme koristi istu mapu gdje postoji tip, a inače zadržava obični link. Link checker provjerava postojanje stranice i razlikuje samo poznate Estimate type fragmente od DOM sidara; ostali fragmenti se i dalje provjeravaju.

**Process teaser (P1.HOME.09)**, `src/components/sections/ProcessTeaser.astro` + `process-teaser.ts` (copy, `PROCESS_STEPS`, `processPageExists()`); testovi u `tests/unit/components/process-teaser.test.ts` i `tests/e2e/process-teaser.spec.ts`. Ispod 1024 px koraci su accordion (`aria-expanded`, opis ispod koraka, bez praćenja skrola); od 1024 px aktivni korak prati skrol i opis je u `.step-summary` (P5.UP.04, skripta u `index.astro`, granica u `process-columns.ts`). Korak se bira po položaju cijele liste (`processStepAtScroll()`), a na brzom skrolu ide jedan po jedan, svakih 200 ms (`PROCESS_STEP_MS`), u oba smjera; van ekrana i uz reduced motion se postavi odmah (P6.REF.26).
- Home sekcija: `h2`, lead i `ol` od 5 neprozirnih kartica (`h3` = korak). Koraci prate faze iz prd.md §7.6, uz Launch i Support spojene u jedan korak. Bez trajanja i cijena.
- **Link:** "See the full process" vodi na `/process` samo kad postoji fajl stranice (isti pristup kao Services). U v1 sekcija stoji samostalno; link se sam pojavi s P2.PAGES.01.

**Process stranica (P2.PAGES.01)**, `src/pages/process.astro` + `src/layouts/process.ts` (6 faza, uslovi, meta, JSON-LD `WebSite`, `Person`, `BreadcrumbList`, `WebPage`); testovi u `tests/unit/layouts/process.test.ts` i `tests/e2e/process.spec.ts`. Bez JavaScripta: timeline je `<nav>` s linkovima na `#<id faze>` (ID-evi su javni linkovi, ne mijenjaju se), vertikalan ispod 64rem. Plaćanje, podrška, vlasništvo koda i kanali ponavljaju `/faq`, pa se mijenjaju zajedno.

**Footer (P1.LAY.06)**, `src/components/layout/Footer.astro` + `footer.ts` (čista pravila) + `local-clock.ts` (klijentska skripta, dijeli je i Hero); linkovi u `src/data/nav.ts` (`FOOTER_NAV`, `LEGAL_NAV`); testovi u `tests/unit/components/footer.test.ts` i `tests/e2e/footer.spec.ts`.
- BaseLayout ga renderuje kao zadani sadržaj slota `footer` (`<Footer path={seo.path} />`); stranica može proslijediti vlastiti sadržaj da ga zamijeni.
- Sadržaj (prd.md §6.8): završni CTA (`h2` "Have a project in mind?", dugme "Book a call" i `mailto:` link; na `/` se ne renderuje jer početna ima svoj, P1.HOME.15), navigacija (`FOOTER_NAV`, postojeći redoslijed primarnih i sekundarnih linkova nezavisno od headera, `aria-label="Footer"`), email adresa uz status dostupnosti na stranicama bez CTA-a, Blog tek kad postoji objavljen članak (P5.UP.14), društveni profili iz `site.social` (samo oni koji postoje), `AvailabilityBadge`, lokalni sat, pravni linkovi (`aria-label="Legal"`) i © s imenom iz `site.ts`. `aria-current` prati ista pravila kao header (`navCurrent`).
- **Sat:** `readClock(date, site.timezone)` koristi `Intl.DateTimeFormat` (`en-GB`, `hourCycle: h23`, `timeZoneName: longOffset`), pa računanje ljetnog vremena radi samo od sebe; naziv zone se izvodi iz pomaka (+1 → `CET`, +2 → `CEST`, inače `UTC±H`), jer `en-US` Intl daje "GMT+1". Server ga ne renderuje (vrijeme bi ostalo zamrznuto na vrijeme builda): `<p data-local-clock hidden>` ostaje skriven dok `local-clock.ts` ne upiše vrijeme, pa bez JS-a (ili u browseru bez `longOffset`) nema pogrešnog sata. Jedan `setTimeout` ciljan na sljedeći puni minut (+50 ms), pauziran dok je tab skriven i osvježen na `visibilitychange` i `astro:page-load` (footer se mijenja pri svakoj navigaciji, pa se elementi traže pri svakom tiku). Sat nije `aria-live` (minutna najava bi smetala), vrijeme je `<time datetime="HH:MM">`.
- Godina u © je godina builda dok skripta ne upiše trenutnu.
- Raspored: telefon jedna kolona (nav u 2 kolone), od 48em tri kolone (nav preko dvije, social, meta). U printu je skriven. Linkovi na stranice koje još ne postoje (Lab, Estimate, Resume, FAQ, Guide, pravne) vode na 404 dok ti taskovi ne stignu, kao i u headeru.

| Sloj | Token | Vrijednost | Ko ga koristi |
|---|---|---|---|
| FX canvas | `--z-fx` | −1 | `FxCanvas` i poster vortexa (iza sadržaja) |
| Sadržaj | `--z-base` | 0 | `main`, sekcije |
| Header | `--z-header` | 50 | sticky header |
| Mobilni meni | `--z-menu` | 60 | fullscreen overlay (iznad headera) |
| Kursor | `--z-cursor` | 70 | `.cursor-dot`, `.cursor-ring` (iznad menija, ispod modala) |
| Modal | `--z-modal` | 80 | `<dialog>` i njegov backdrop (top layer ga ionako podiže) |
| Toast | `--z-toast` | 90 | statusne poruke forme |
| Skip link | `--z-skip-link` | 100 | uvijek na vrhu kad je fokusiran |

### 6.4 Breakpointi (u `em` u media queryjima)
`xs 360` · `sm 480` · `md 768` · `lg 1024` · `xl 1280` · `2xl 1536` · `3xl 1920`. Mobile-first. Container queries za komponente gdje ima smisla (kartice).

### 6.5 Motion
| Token | Vrijednost |
|---|---|
| `--dur-instant` | 100 ms |
| `--dur-fast` | 200 ms |
| `--dur-base` | 400 ms |
| `--dur-slow` | 700 ms |
| `--dur-fade` | 150 ms (jedina animacija dozvoljena uz reduced motion) |
| `--dur-pulse` | 2000 ms (jedan ciklus pulsa tačke dostupnosti, P1.DS.12) |
| `--dur-marquee` | 40 s (jedan krug trake s logotipima, P1.DS.16; uz reduced motion traka je statična) |
| `--dur-orbit` | 64 s (jedan krug logotipa klijenata po prstenu, P1.HOME.04; uz reduced motion stoje) |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` |
| `--ease-spring` | GSAP `elastic.out(1, 0.5)` samo za magnetni povratak (konstanta u JS-u, nije CSS token) |

`@media (prefers-reduced-motion: reduce)`: sve tranzicije ≤ 0,01 ms osim opacity (≤ 150 ms), bez parallaxa, bez marqueeja, bez smooth scrolla, FX je `static`.

**Implementacija (P1.DS.06):**
- `tokens.css` uz reduced motion spušta `--dur-instant|fast|base|slow` na 0,01 ms, pa se automatski skraćuje sve što se tajmira tokenima (i CSS i JS koji ih čita).
- `src/styles/motion.css` je globalni reset. Za `*`, `::before` i `::after` postavlja `transition-duration` i `animation-duration` na 0,01 ms, `animation-iteration-count: 1`, delay 0 i `scroll-behavior: auto`, sve uz `!important`.
- Element bez vlastite tranzicije dobija `transition-property: none` (bez `!important`, pa tranzicija komponente pobjeđuje). Inače bi važio zadani `all`, i forma koja postaje vidljiva otkrivala bi se nivo po nivo, po jedan frejm za svaki.
- `transitionend` i `animationend` se i dalje okidaju, pa JS ne visi.
- Izuzetak je samo element s `data-motion="fade"`: on smije animirati **samo** `opacity`, najviše `--dur-fade`.
- Reset ne pokriva inline `style` s `!important`, kao ni JS animacije (rAF, GSAP, Lenis, FX). One same provjeravaju `matchMedia('(prefers-reduced-motion: reduce)')`.

---

## 7. WebGL / FX arhitektura

### 7.1 Životni ciklus
1. HTML se renderuje s `<div class="fx-poster">` (AVIF + CSS gradijent, P1.FX.03). To je odmah vidljivo i ne utiče na LCP.
2. Nakon `load` i `requestIdleCallback` (timeout 2 s): `import('@/fx')` → `capabilities()` → `quality`.
3. Ako je `quality === 'static'`, ostaje poster i FX se ne učitava.
4. Inače se pravi `renderer` na canvasu `#fx` (`transition:persist`), pokreće simulacija, a poster se ukloni cross-fadeom (400 ms).
5. Lice (`face.bin`) se učitava samo na Home, nakon što je vortex aktivan.
6. Navigacija: `astro:before-preparation` → `fx.setState('transition-out')`; `astro:after-swap` → `fx.setState('transition-in')` → stanje stranice (`data-fx-state` na `<main>`).
7. `visibilitychange` (hidden) zaustavlja petlju; `webglcontextlost` → poster, a `restored` → ponovna inicijalizacija resursa.

**FxCanvas (P1.FX.02):** `src/components/layout/FxCanvas.astro` + `fx-canvas.ts`; BaseLayout ga renderuje jednom po stranici, odmah iza skip linka (nije fokusabilan, pa skip link ostaje prvi Tab). `<canvas id="fx">` s `aria-hidden="true"` i `transition:persist={FX_CANVAS_PERSIST}`; FX kod ga nalazi preko `getFxCanvas()` i nikad ne pravi svoj canvas (dev stranice `/_dev/fx` i `/_dev/transitions` koriste isti). CSS: `position: fixed`, `z-index: var(--z-fx)` (−1), `pointer-events: none` (miš FX čita na `window`, §7.3), širina 100 % i visina `100lvh` (na ekranu osjetljivom na dodir 150lvh, §7.6), pa sklapanje traka mobilnog browsera ne mijenja veličinu canvasa ni bafera; uz print i `forced-colors` je sakriven. Negativan z-index radi samo zato što `body` nema vlastitu pozadinu: boju stranice nosi `html` (`base.css`). Sam canvas ništa ne crta; poster je P1.FX.03 (ispod), a lijeno pokretanje P1.FX.04 (ispod). Test: `tests/e2e/fx-canvas.spec.ts` (computed stil, klik prolazi kroz canvas do sadržaja, canvas se vidi kroz pozadinu stranice, pokriva viewport na 375/768/1280/1920 bez horizontalnog skrola).

**FxPoster (P1.FX.03):** `src/components/layout/FxPoster.astro` + `fx-poster.ts`; BaseLayout ga renderuje odmah ispred canvasa (isti sloj `--z-fx`, canvas je kasnije u DOM-u pa se crta preko postera). Postavlja se kao `div` s `aria-hidden="true"`, `data-fx-poster`, `data-state="visible"` i `transition:persist` pod imenom `FX_POSTER_PERSIST` (`'fx-poster'`, `src/lib/view-transitions.ts`), pa stanje preživi navigaciju: kad živi canvas sakrije poster, zamjena stranice ga ne vraća.
- **Izgled:** isti okvir kao canvas (`fixed`, 100 % širine, `100lvh`, `pointer-events: none`), pa zamjena ne mijenja layout (CLS 0). Slojevi: boja `--color-bg` → radijalni gradijent (`--color-surface-1` → `--color-bg`, tokeni, bez hardkodiranih boja) → AVIF still prave vortex scene (`background-size: cover`, centrirano). Gradijent se crta prvi i sam nosi stranicu ako slika kasni ili ne uspije, pa ekran nikad nije prazan. Slika je CSS pozadina preko cijelog viewporta, pa nije kandidat za LCP (provjereno PerformanceObserverom u `tests/e2e/fx-poster.spec.ts`).
- **Dvije slike:** `vortex-poster-landscape.avif` (1920×1080, ~39 KB) i `vortex-poster-portrait.avif` (1080×1920, ~35 KB), obje ispod budžeta od 60 KB (§14). `@media (orientation: portrait)` bira portretnu, a browser skida samo onu koja se primjenjuje. AVIF bez WebP fallbacka: iOS 16+ i zadnje 2 verzije browsera (NFR-06) ga podržavaju, a stariji dobijaju gradijent. Hash u imenu daje `Cache-Control: immutable` kroz `/_astro/*`.
- **Slika vortexa je samo na dev stranici `/_dev/shield`** (P5.UP.18), gdje se mjeri kontrast teksta. Home ima mirni portret (§6.3), stranica s oblikom svoju mirnu sliku (§7.7), a ostale samo gradijent.
- **Kad je vidljiv:** `static` tier (reduced motion, nema WebGL-a, save-data, `?fx=off`), bez JS-a, i dok FX bundle ne nacrta prvi frame. Print i `forced-colors` ga sakrivaju (`display: none`), kao i canvas.
- **Ugovor za FX kod (P1.FX.04):** `setFxPosterVisible(false)` kad canvas nacrta prvi frame (CSS radi fade 400 ms `--dur-base`, pa `visibility: hidden`, da skriven poster ne troši crtanje; na kraju fadea, ili najkasnije nakon 1 s, poster dobija `data-fx-poster-faded`, što skida ploče iza teksta iz P1.FX.12, a `setFxPosterVisible(true)` ga odmah briše); `setFxPosterVisible(true)` na `lost`/`failed` renderera, `false` na `restored`. `getFxPoster()` nalazi element; FX kod nikad ne pravi svoj poster. Do P1.FX.04 to radi samo `/_dev/fx`.
- **Kako se pravi:** `scripts/fx/capture-poster.ts` snima stvarni vortex iz `/_dev/fx?scene=vortex` u headed Chromiumu (headless nema pravi GPU), pa se PNG kodira u AVIF; koraci i parametri su u [docs/design/p1-fx-03/README.md](docs/design/p1-fx-03/README.md). Poster se ponovo snima kad se izgled vortexa promijeni (P1.FX.12, P1.FACE.10).

**Lijeno pokretanje (P1.FX.04):** `src/fx/boot.ts` + `src/fx/index.ts` + `src/fx/vortex/view.ts`; testovi u `tests/unit/fx/boot.test.ts`, `tests/unit/initial-js.test.ts` i `tests/e2e/fx-boot.spec.ts`.
- **Boot** je jedini FX kod u početnom bundleu (~1,4 KB + `fx-canvas.ts` i `capabilities.ts` u dijeljenom chunku). FxCanvas ga poziva iz svoje module skripte (`bootFx()`, jednom po dokumentu): čeka `load` (ili odmah ako je `readyState` `complete`), pa `requestIdleCallback` s timeoutom `FX_IDLE_TIMEOUT_MS` (2 s; Safari bez rIC-a dobija `setTimeout` od 200 ms), pa tek onda `import('./index')`. Prije importa postavlja `performance.mark('fx:import')`. Prije importa (poslije provjera `?fx=off`, reduced motion i save-data) pravi jedan privremeni `webgl2` kontekst s `failIfMajorPerformanceCaveat: true` (isti poziv kao `probeGpu`); ako vrati `null` (nema WebGL2 ili softverski rasterizer kao SwiftShader), canvas ide na `static` i chunk (three.js, ~600 KB) se ne traži. `?fx=debug` uvijek učitava. Time Lighthouse mobile na headless Chromeu ne plaća ~1,3 s TBT (P1.QA.06).
- **Bez preuzimanja:** `?fx=off|static`, reduced motion i save-data (bez forsiranog tiera) ne preuzimaju FX chunk uopšte. Pravilo je `earlyStaticReason()` iz `capabilities.ts`, isto koje koristi `detectCapabilities()`; `?fx=debug` uvijek učitava, da panel pokaže razlog.
- **`data-fx-status`** na canvasu: `loading` (chunk se učitava ili čeka prvi frame), `running` (prvi frame s česticama nacrtan, poster sakriven), `static` (tier static, adaptivni kvalitet pao na static, `dispose()`), `failed` (chunk ili WebGL pali). Bez atributa FX još nije krenuo. Uz `static` i `failed` CSS sakriva canvas (`visibility: hidden`), da zadnji frame ne prekrije poster.
- **`initFx({ canvas })`** je idempotentan (isti Promise do `dispose()`). Redom: `detectCapabilities()` → za `static` ostaje poster; inače renderer, petlja, FX state (`update` na `order` −200), simulacija, čestice, polje miša, skrol, crtanje (order 0), adaptivni kvalitet (forsiran tier mjeri, ne mijenja) i debug panel uz `?fx=debug`. Poster se sakriva tek kad su čestice zaista na ekranu. `lost` → poster i pauza petlje; `restored` → nastavak, poster se sakriva s prvim nacrtanim frameom; `failed`, odbijen `simulation.ready`, greška pri kreiranju ili pad na `static` → sve se oslobađa (`disposeLoop()`, `disposeRenderer()`), poster se vraća. Greške idu u konzolu samo u devu (§7.6). `fx.setState()` prosljeđuje kontroleru stanja (bez WebGL-a vraća `completed`); stanja na navigaciji postavlja P1.FX.14.
- **Kamera i poza diska** su u `vortex/view.ts` (vrijednosti odobrene na `/_dev/fx`, iz kojih je snimljen i poster); konačno pozicioniranje po breakpointu je P1.FX.12 i P1.FACE.10. `/_dev/fx` koristi isti modul.
- **Dev stranice** koje same vode renderer (`/_dev/fx`, `/_dev/transitions`) šalju `fx="manual"` u BaseLayout, pa FxCanvas dobija `data-fx-manual` i boot preskače stranicu. Ostale dev stranice dobijaju pravi FX.
- **Provjera bundlea:** `pnpm check:bundle` (`scripts/checks/initial-js.ts`, CI nakon `pnpm build`) za svaku stranicu u build izlazu (bez `_dev/`) prati module skripte, inline module, `modulepreload` linkove i njihove statičke importe (dinamički `import()` ne), i pada ako je three.js (`__THREE__`, `THREE.WebGLRenderer`) među njima ili ako početni JS pređe 90 KB gzip (NFR-01). Danas: Home 11,1 KB gzip, bez three.js.
- **Sonda za mogućnosti** više ne gasi privremeni kontekst kroz `WEBGL_lose_context`, nego samo pušta referencu (canvas nije u DOM-u, browser ga skuplja): Firefox je za svaki namjerni gubitak ispisivao upozorenje "WebGL context was lost" na svakoj stranici s FX-om.

**Prelaz stranica (P1.FX.14):** `src/fx/transitions/controller.ts` (`attachPageTransitions()` bez WebGL-a i DOM-a, `createContentAnimator()`, `browserPageTransitions()`); `initFx` ga pokreće uz vortex i gasi u `stop()`. Testovi: `tests/unit/fx/page-transitions.test.ts` i `tests/e2e/fx-transition.spec.ts` (dio s pravim GPU-om se u CI-u preskače). Snimak i vrijednosti: [docs/design/p1-fx-14/](docs/design/p1-fx-14/README.md).
- **Tok:** `astro:before-preparation` → `fx.setState('transition-out')` i sadržaj (`#main-content` i `.site-footer`; header ostaje) ide na opacity 0,6 (`CONTENT_SWAP_OPACITY`, da na sporoj vezi stranica ostane vidljiva do swapa) i `scale(0.94)` prema centru viewporta, 300 ms. Astroov `event.loader` se omota (`withOutWait()`): novu stranicu i dalje učitava Astro, paralelno s animacijom, a navigacija čeka kraj out tweena najviše `OUT_WAIT_MAX_MS` (350 ms). `astro:before-swap` → `viewTransition.skipTransition()` (nativni View Transition bi prikazao zamrznut snimak canvasa; `ready` se prije toga utiša, kao u Astrou). `astro:after-swap` → `transition-in` (350 ms) i nova stranica raste iz `scale(1.03)` i opacity 0,6; kad tween završi, FX ide u stanje stranice iz `data-fx-state` na `<main>` (`readPageState()`, nepoznato ili prazno → `idle`). Ukupno 650 ms (≤ 700 ms, prd.md §6.4); trajanja sadržaja su ista kao `TRANSITION_TWEENS`.
- **Čestice (P6.REF.27):** `orbit.ts` množi svjetlinu s `1 - uAttract`, pa se stari oblik ili orbita ugase na mjestu, a novi se pojave. `uOrbit` ostaje 1: stari vortex se ne vidi ni na jednoj stranici, samo na `/_dev/*`.
- **Kad radi:** samo dok FX crta (`running`) na `high` ili `medium` tieru i bez reduced motion (provjerava se na početku svake navigacije). Inače se ništa ne dira i ostaje Astroov prelaz: `low`, `static`, `?fx=off`, bez JS-a (CSS fallback je P1.FX.15). Pri prvom pokretanju FX-a stanje stranice se primijeni odmah (`immediate`).
- **Sadržaj:** Web Animations API, samo `transform` i `opacity`, `transform-origin` je centar viewporta u koordinatama elementa. Out animacija drži kraj (`fill: forwards`; stari `<main>` swap ionako ukloni) i nova kreće od trenutnog izgleda, pa druga navigacija usred prve ne skače. Ako se navigacija prekine ili učitavanje padne prije swapa, stara stranica se odmah vrati (P6.REF.26); prekid zbog novog klika nije takav slučaj, pa se čeka jedan microtask. In animacija ne ostavlja ništa: `<main>` poslije prelaza nema transform (koji bi zarobio `fixed` potomke).
- **Faza** je `data-fx-transition="out|in"` na `<html>` od početka out do kraja in tweena (za testove i za lice). Glava od tačaka (§7.4) dok faza postoji čita animiranu providnost `<main>` oko sidra i za toliko se zatamni, pa se utapa i izranja zajedno sa stranicom umjesto da nestane na swapu; van prelaza se ne čita ništa.
- **Fallback (P1.FX.15):** `src/styles/page-transition.css` (globalni, uvozi ga BaseLayout). Kad čestični prelaz ne radi (`low`, `static`, `?fx=off`, greška WebGL-a), browser s View Transitions API-jem istovremeno gasi stari i pali novi snimak korijena (`::view-transition-old|new(root)`, `page-fade-out`/`page-fade-in`, `--dur-fast` 200 ms, `--ease-in-out`); UA zadržava `plus-lighter`, pa dijelovi koji se ne mijenjaju (header, vortex, poster) ne trepnu, a novi snimak je živ, pa `low` vortex ne staje. Bez API-ja Astroov `animate` fallback (`data-astro-transition-fallback` `old`/`new`) gasi i pali samo `<main>` i footer; pravilo ne važi dok postoji `data-fx-transition`. Sve je unutar `prefers-reduced-motion: no-preference`, a Astro uz reduced motion i sam stavlja `animation: none` na pseudo-elemente, pa uz reduced motion nema animacije. Test: `tests/e2e/page-transition.spec.ts` (`?fx=off` i `?fx=low` s pokretom: cross-fade od 200 ms, bez faze `data-fx-transition`, isti canvas, fokus na H1; reduced motion: nijedna animacija ≥ 1 ms); čestični mod pokriva `fx-transition.spec.ts`.
- Zastarjeli lanac (nova navigacija usred in tweena) se prepoznaje po brojaču generacija; ako in tween prekine neko drugo stanje (`fx.setState()` sa stranice), stanje stranice se ne postavlja. Safari swipe nazad (`hasUAVisualTransition`) nije posebno obrađen: out animacija se i tad pokrene.

### 7.2 Nivoi kvaliteta
| Tier | Uslov (okvirno) | Čestice vortexa | Tačke lica | DPR cap | Post efekti |
|---|---|---|---|---|---|
| `high` | detect-gpu tier ≥ 3, desktop | 512×256 = 131.072 | 35.000 | 2.0 | soft glow (opciono) |
| `medium` | tier 2 ili jak mobilni | 256×256 = 65.536 | 20.000 | 1.5 | ne |
| `low` | tier 1, `deviceMemory ≤ 4` | 128×128 = 16.384 | 10.000 | 1.0 | ne |
| `static` | nema WebGL2/float tekstura, reduced motion, `saveData`, tier 0 | 0 | 0 | – | – |

**Telefoni i tableti (P1.FACE.16):** DPR cap iz tabele bi na telefonu značio pola oštrine ekrana, a samo djelić piksela laptopa. Zato na ekranu osjetljivom na dodir (`(pointer: coarse)`) `touchPixelRatio()` u `renderer.ts` daje DPR ekrana dok cijelo platno staje u budžet piksela (`TOUCH_PIXELS`: high i medium 5,8 M, low 1,2 M, zajedno s rezervom platna iz §7.6), najviše DPR 3 i nikad manje od capa iz tabele. iPhone 17 Pro Max tako crta u punoj oštrini ekrana (3 umjesto 1,5); vrijednost između, npr. 2,5, telefon razvlači i slika je mutna. Ako prosjek padne ispod 50 FPS nakon prve 4 s rada (`SHARP_FPS`, `SHARP_AFTER_S`), `soften()` trajno vraća cap iz tabele, prije nego što se dira tier. Tačaka lica telefon dobija 35.000 na high i medium tieru, 10.000 na low. S 35.000 su tačke na telefonu i sitnije, uz više svjetla (`FACE_FINE`).

**Adaptacija:** FPS se mjeri kao EMA u prozoru od 2 s. Ako je < 50 (desktop) ili < 28 (mobilni), tier pada za jedan nivo. Vraćanje je dozvoljeno najviše jednom, i to nakon 10 s stabilnih > 58 FPS. Override za testiranje: `?fx=high|medium|low|static|off|debug`.

**Implementacija (P1.FX.01):** `src/fx/core/capabilities.ts` (čista odluka, unit testovi u `tests/unit/fx/capabilities.test.ts`) + `src/fx/core/browser-env.ts` (sonde u browseru). Redoslijed odluke:
1. `?fx=off|static` → `static` bez ijednog WebGL konteksta.
2. Nema WebGL2, WebGL2 samo uz *major performance caveat* (softverski rendering) ili nema `EXT_color_buffer_float` ni `EXT_color_buffer_half_float` → `static`. Ovo pobjeđuje i forsirani `?fx=high|medium|low`.
3. Forsirani `?fx=high|medium|low` → taj tier (preskače reduced motion, save-data i detect-gpu).
4. Reduced motion, pa `navigator.connection.saveData` → `static`, bez sonde GPU-a.
5. detect-gpu tier 0 (uključujući `BLOCKLISTED` i SwiftShader) → `static`; tier 3/2/1 → `high`/`medium`/`low`; nepoznat GPU (`FALLBACK`, `BENCHMARK_FETCH_FAILED`, greška pri učitavanju) → `medium`.
6. Mobilni (detect-gpu `isMobile`, inače `(pointer: coarse)`) spušta za jedan nivo, ali ne ispod `low` (tier 3 telefon = `medium`).
7. `deviceMemory ≤ 4` → najviše `low`; `hardwareConcurrency ≤ 2` → najviše `low`, `≤ 4` → najviše `medium`. Nepoznata vrijednost (Safari, Firefox) ne ograničava.

`?fx=debug` zadržava automatski tier i samo postavlja `debug: true`. Rezultat sadrži i `floatRenderTarget: 'float' | 'half'`, koji simulacija (P1.FX.08) koristi za tip render targeta. Boot prosljeđuje privremeni kontekst kao `probeContext` u `initFx` (P6.REF.22). Ako ga nema, sonda ga pravi sama. Po provjeri se referenca otpušta bez prisilnog gubitka konteksta (§7.1).

**Lice pri promjeni tiera (P6.REF.22)** koristi prefiks iz zaglavlja modela. `heroFace.setQuality()` mijenja `drawRange` zajedničke geometrije tačaka i occludera te gustinu, svjetlo i veličinu tačaka. Početni dekodirani podaci ostaju dostupni za oporavak bez ponovnog preuzimanja.

**Implementacija (P1.FX.07):** `src/fx/core/quality.ts`. `createQualityGovernor({ initial, isMobile, adaptive? })` je čista logika bez vlastitog sata: dobija `delta` iz render petlje (`sample(delta)`) i vraća promjenu tiera ili `null`. Pravila:
- FPS je prosjek trajanja frameova: prvi prozor (2 s) nakon starta ili promjene tiera je običan prosjek, a zatim EMA po vremenu (težina `1 − e^(−delta/2 s)`), pa je prozor 2 s pri svakom FPS-u. Prosjek se računa iz trajanja frameova, ne iz FPS-a, da jedan dug frame ne nestane u prosjeku.
- Odluka traži pun prozor svježih frameova: nakon svake promjene mjerenje kreće ispočetka, pa se novi tier ne sudi po frameovima starog. Spuštanje: `high → medium → low → static`. `static` znači da vlasnik (FxCanvas, P1.FX.02–04) zaustavlja efekte i vraća poster; tada se više ništa ne mjeri.
- Oporavak je jedan nivo naviše, najviše jednom (`MAX_RECOVERIES`), nakon 10 s neprekidno > 58 FPS, i nikad iznad početnog (detektovanog) tiera.
- Frameovi s `delta` 0 (prvi nakon starta ili pauze) se ne broje, a pauze (`hidden`, `offscreen`, `context`) ionako ne daju frameove. Petlja ograničava `delta` na 0,05 s, pa izmjereni FPS ne pada ispod 20; pragovi (50 i 28) su iznad toga.
- Forsirani `?fx=high|medium|low` isključuje adaptaciju (`adaptive: false`): FPS se mjeri (za debug panel, P1.FX.19), ali se tier ne mijenja. `?fx=debug` zadržava adaptaciju.

`attachAdaptiveQuality({ loop, renderer, … , onChange })` se prijavljuje na petlju (zadnji u frameu), novi tier šalje rendereru (`setQuality`, DPR cap), a svaku promjenu javlja vlasniku; na `static` se sam odjavljuje. Testovi: `tests/unit/fx/quality.test.ts` i `tests/e2e/fx-quality.spec.ts` (samo Chromium: CDP `Emulation.setCPUThrottlingRate` 6× na `/_dev/fx?work=4`, gdje `work` dodaje kalibrisan CPU posao po frameu kao zamjenu za simulaciju; bez throttlea ista stranica drži 60 FPS i `high`).

### 7.3 Vortex simulacija
- `GPUComputationRenderer`: dvije teksture (pozicija `RGBA32F`, brzina `RGBA32F`), ping-pong.
- Sila = vrtložno polje oko Y ose (tangencijalna komponenta ∝ 1/r, ograničena) + **curl noise** (3D simplex, 2–3 oktave) + slabo privlačenje prema torusu radijusa `R` + polje miša (odbijanje, radijus `uMouseRadius`) + modulacija skrolom (`uScrollVel` → ugaona brzina).
- "Životni vijek" čestice je u `w` kanalu. Kad istekne, čestica se respawnuje na rubu (izbjegava nakupljanje).
- Render: `THREE.Points`, `gl_PointSize` ∝ 1/dubina × `uSize` × DPR, mekani krug u fragment shaderu, additive blending, `depthWrite: false`. Boja: bijela ili siva po šumu; ~3 % čestica akcentne boje (hash po indeksu).
- Uniformi koje kontroliše stanje: `uSpeed`, `uSwirl`, `uNoiseAmp`, `uDim`, `uAttract` (za prelaz), `uMouse`, `uMouseStrength`, `uScrollVel`, `uTime`.

**Implementacija (P1.FX.08):** `src/fx/vortex/simulation.ts` + shaderi `src/fx/shaders/vortex-common.glsl`, `curl-noise.glsl`, `vortex-velocity.glsl`, `vortex-position.glsl` (importovani `?raw`, zajednički dijelovi se lijepe ispred pass shadera). Crtanje je `src/fx/vortex/particles.ts` + `vortex-points.vert|frag.glsl` (izgled iz P1.FX.09, ispod).
- `createVortexSimulation({ renderer, loop, quality, floatRenderTarget, state? })`: `GPUComputationRenderer` (three/addons, 0.187) s dvije varijable, `textureVelocity` pa `texturePosition`, svaka zavisi od obje. Veličina po tieru je `SIMULATION_SIZE` (§7.2). Render targeti su `FloatType` ili `HalfFloatType` po `capabilities().floatRenderTarget`; seed teksture su uvijek Float32. Prijavljuje se na petlju s `order` −100 (`VORTEX_SIMULATION_ORDER`, prije crtanja); frame s `delta` 0 i frame dok kontekst nije `ready` se preskaču.
- Teksel: pozicija `xyz` + `w` život (1 → 0); brzina `xyz` drift + `w` brzina starenja (1 / životni vijek, 6–20 s). Život teče u realnom vremenu (`uDelta`), a kretanje u skaliranom (`uDelta × uSpeed`), pa brz prelaz ne troši živote.
- **Vrtlog je rotacija, ne sila.** Pozicija se svaki korak tačno rotira oko Y za `ω(r) × dt` (tangencijalna brzina `SWIRL_SPEED / r`, max `SWIRL_MAX`; skrol ga pojačava kroz `uSwirl × (1 + uScrollVel)`). Tekstura brzine nosi samo drift: dotok prema osi (`INFLOW`), slabo privlačenje prema prstenu radijusa `RING_RADIUS` i ravni diska, curl noise (simplex s analitičkim gradijentom, 2 oktave, 3 potencijala) i `uAttract` prema centru; brzina prati željeni drift eksponencijalno (`RESPONSE`), a polje miša je impuls na vrhu. Razlog: vrtlog kroz silu kasni za tangentom koja se okreće i izbacuje čestice prema van, pa jezgro ostane prazno (provjereno na prvoj verziji).
- Respawn: kad život istekne ili čestica pređe `ESCAPE_RADIUS`, oba passa nezavisno računaju isti odgovor (`needsRespawn`, `spawnPosition` su determinističke u teksel + `uTime`), pa se čestica pojavi na rubu diska (`SPAWN_INNER`–`OUTER_RADIUS`) s nultim driftom. Crtanje je meko gasi na početku i kraju života.
- Sve konstante oblika i sila su u `VORTEX` (TS), a shaderi ih dobijaju kao `defines`, pa seed i respawn koriste iste brojeve; test provjerava da je svaki define iz zaglavlja shadera definisan.
- **Main thread:** build je asinhron (`ready` Promise): seed u komadima od 32.768 čestica (`SEED_CHUNK`, `MessageChannel` između), pa kreiranje passova i `init()` u jednom tasku. Mjereno na M4 (headed Chromium, minificiran build): seed ~5 ms po komadu, `init()` ~21 ms, prvi korak (kompajliranje dva pass shadera) ~9 ms; nijedan task simulacije ne prelazi 50 ms.
- Životni ciklus: `setQuality()` (adaptivni kvalitet) gradi ponovo u novoj veličini sa svježim seedom; renderer `lost` odmah oslobađa build (dok su GL delete pozivi bezopasni), `restored` gradi ponovo; build koji je pretekao drugi ili `dispose()` se baca prije nego dotakne GPU. `dispose()` odjavljuje petlju i renderer i oslobađa render targete, seed teksture i materijale passova (`GPUComputationRenderer.dispose()`; njegov interni pass-through materijal three ne izlaže, pa ostaje do kraja stranice).
- Ulazi `inputs.uMouse`, `uMouseRadius`, `uScrollVel` su isti objekti kroz svaki rebuild (P1.FX.10, P1.FX.11 ih samo pišu); dok ih niko ne piše, miš je "parkiran" daleko van scene.
- **Izgled čestica (P1.FX.09):** sve vrijednosti su u `PARTICLE_LOOK`, boje u `PARTICLE_COLORS` (`--color-text`, `--color-text-muted`, `--color-accent`; test ih drži jednakim `tokens.css`). Boje idu u shader kao sRGB `Vector3` (ne three `Color`, koji hex pretvara u linearni prostor), jer `ShaderMaterial` bez `colorspace_fragment` piše vrijednosti direktno. Vertex: veličina `POINT_SIZE / dubina` (max `MAX_POINT_SIZE` px prije DPR-a), alpha × `clamp((DEPTH_REF / dubina)², DEPTH_MIN_ALPHA, 1)`, a tačka manja od 1 px se crta kao 1 px s alphom po površini (`size²`), protiv svijetlog, nazubljenog šuma u daljini. Tri nezavisna hasha po čestici biraju sivoću, akcent (`ACCENT_RATIO` 3 %, ×`ACCENT_SCALE` veličina, ×`ACCENT_BOOST` alpha) i "dust mote" (`MOTE_RATIO` 4 %, veće i slabije; akcent nikad nije mote). Bijelo/sivo je mješavina hasha i sporog prostornog uzorka koji čestice nose sa sobom (bez treperenja, AGENTS.md §9). Fragment: Gaussov pad + oštrije jezgro, additive blending, bez depth writea. Glow post efekt (opcionalan za high, §7.2) nije urađen. Screenshotovi: `docs/design/p1-fx-09/`.
- **Polje miša (P1.FX.10):** `src/fx/core/input.ts` (pasivni `pointermove`/`pointerdown`/`pointerout`/`blur` na `window`, jer canvas ima `pointer-events: none`) bilježi poziciju miša ili olovke u NDC-u i pređeni put u CSS px. Touch se namjerno ignoriše (nema hover, a skrol prstom bi vukao polje kroz tekst koji se čita); dodir nakon miša na hibridnom uređaju gasi polje. `src/fx/vortex/mouse.ts` jednom po frameu (`MOUSE_FIELD_ORDER` −150: poslije tweena stanja, prije simulacije) baca zraku iz kamere kroz pokazivač, prebacuje je u lokalni prostor čestica (disk je nagnut, a simulacija radi u lokalnom prostoru) i siječe ravan diska `y = 0`; pogodak dalje od `MAX_REACH` (6) ne računa se. Polje prati tačku s inercijom (`FOLLOW_RATE` 7/s; pri ulasku skoči na pokazivač, ne klizi preko scene). `uMouseAmount` = prisustvo (fade 5/s) × (`IDLE_AMOUNT` 0,25 + 0,75 × pokret), gdje pokret raste odmah do 1 pri 1,5 visine viewporta u sekundi i opada 3/s; ispod 0,001 polje se parkira. Shader odbija čestice unutar `uMouseRadius` (0,6) impulsom `MOUSE_PUSH` (3,5) × `uMouseStrength` (stanje) × `uMouseAmount`, a vraćanje na drift (`RESPONSE`) daje mekani trag. Uz `static`, reduced motion i `?fx=off` FX ne postoji, pa ni polje. Testovi: `tests/unit/fx/input.test.ts`, `vortex-mouse.test.ts`, `tests/e2e/fx-mouse.spec.ts`; snimci u `docs/design/p1-fx-10/`.
- **Skrol (P1.FX.11):** `src/fx/vortex/scroll.ts`. `attachScrollReaction({ loop, target: simulation.inputs.uScrollVel })` čita `window.scrollY` jednom po frameu (`order` −150, između tweena stanja i simulacije) i piše `uScrollVel` u [0, 1). Brzina je u visinama viewporta po sekundi (isto na telefonu i desktopu), smjer se ne gleda. Protiv trzanja: zaglađivanje s odvojenim usponom i padom (`RISE` 0,12 s, `FALL` 0,6 s), meka saturacija `tanh(speed / FULL_SPEED)` (`FULL_SPEED` 4), ograničena promjena po sekundi (`MAX_RISE_RATE` 4, `MAX_FALL_RATE` 2), a frame brži od `JUMP_SPEED` (25) je skok (anchor, Home/End, reset skrola pri navigaciji) i ne računa se. Frame s `delta` 0 (start, nakon pauze) i `astro:after-swap` samo uzimaju novu početnu poziciju. Position pass: `dt × (1 + SCROLL_SPEED_BOOST · v)` i swirl `× (1 + SCROLL_SWIRL_BOOST · v)` (0,5 i 1, defines iz `VORTEX`), pa se pri v = 1 disk okreće 3× brže (`scrollRotationFactor()`); mijenja se samo brzina, nikad pozicija. Testovi: `tests/unit/fx/vortex-scroll.test.ts`, `tests/e2e/fx-scroll.spec.ts` (dev stranica u vortex sceni ima 400vh za skrol i polja `scroll`, `scroll-peak`, `scroll-max-step`).
- **Štitovi iza teksta (P1.FX.12):** `src/lib/fx-shield.ts` (tonovi, plafoni, `fxShieldAttributes()`) + `src/fx/vortex/shields.ts` + `shield.vert|frag.glsl`. Blok teksta nosi `data-fx-shield="text|muted|accent|large"` (najtamnija boja teksta u bloku; prazna ili nepoznata vrijednost je najstroži `accent`). Nakon čestica (`renderOrder` 10) jedan instancirani quad po vidljivom bloku piše sivi plafon s blend jednačinom `MIN`, pa nijedan piksel iza teksta ne može biti svjetliji od plafona, bez obzira koliko se čestica preklapa; plafon važi do 12 px oko kutije sadržaja bloka (`Range` preko teksta i djece, `shieldBox()`; kutija elementa samo kad sadržaj nema površinu, jer bi naslov pune širine presjekao vortex trakom) i gasi se na 48 px (`smoothstep`). Plafon je izveden iz tokena: luminanca pozadine za omjer 4,5 (`large` 3) + 0,1 rezerve, minus boja stranice koju browser dodaje ispod canvasa, zaokruženo na 8-bitni korak. `createShieldTracker()` nalazi blokove ponovo samo kad se DOM promijeni (MutationObserver na `<html>`, jer navigacija mijenja `body`), a kutije čita svaki frame u istom frameu u kojem crta (kutiju sadržaja samo za blokove čija je kutija elementa blizu viewporta). Komponente stavljaju atribut same: `Heading` (`large`, za `body` veličinu `text`), `Text` i `Prose` (`accent`, jer mogu imati inline link; `shield="text"` ga olakšava), `Eyebrow` (svoj ton), `Link` (`inline` → `accent`, `quiet` → `muted`), `Tag` (svoj ton), `Button` secondary i ghost (`text`), korijen polja forme i `FormStatus` (`accent`, jer je `--color-danger` tamniji od muted; `FIELD_SHIELD` u `form.ts` dijele i Svelte forme), `Header` (`muted`) i dijelovi `Footer`a. Dok se vidi poster (P1.FX.03), koji ne može dobiti `MIN` blend, isti blokovi iza sebe stavljaju meku ploču boje stranice (`src/styles/fx-shield.css`, neprozirnost po tonu iz `shieldPlateAlpha()`, računata za čisto bijeli piksel). Ploče rade i bez JS-a, a nestaju tek kad je poster potpuno ugašen (`data-fx-poster-faded`, §7.1). `uDim` po stanju ostaje zatamnjenje cijelog vortexa po sekciji (raspoloženje), a kontrast garantuju štitovi. Mjerenje i tabela: [docs/design/p1-fx-12/README.md](docs/design/p1-fx-12/README.md), test `tests/e2e/fx-shield.spec.ts` (dev stranica `/_dev/shield`).
- **Orbita na početnoj (P1.FX.22, dubina P1.FX.23, [ADR-023](docs/adr/023-home-orbit-depth.md)):** `src/fx/vortex/orbit.ts` čita položaj sekcija (`data-orbit`), a `src/fx/shaders/home-orbit.glsl` računa mjesto svake čestice u CSS px oko sredine ekrana (x desno, y gore, z prema gledaocu, stranica je na z = 0) i projektuje ga FX kamerom.
  - **Mjerenja (P6.REF.22)** prate obje strane aktivnog prelaza. Za izračun napretka ostaju potrebne granice sekcija i položaj znaka usluga. Baferi štitova teksta šalju se GPU-u samo pri promjeni koordinata ili tona. Tekstura logotipa projekta oslobađa se pri zamjeni stranice.
  - **Struja iza glave (P1.FACE.16):** u heroju nema prstena. Četvrtina čestica (`heroStream()`) kreće iza glave i odlazi desno kao plavi prah, zajedno s tačkama koje se odvajaju s potiljka (§7.4). Ostale miruju nevidljive do leta. Početak struje sakriva occluder glave (P1.FACE.07), pa čestice imaju depth test dok je glava na ekranu (`setBehindHead()`).
  - **Prelazi:** uvijek se miješaju samo dvije susjedne sekcije (`orbitLeg()` → `uFrom`, `uTo`, `uMix`). Trake kreću jedna za drugom i sve skreću na istu stranu. Pozicija prati skrol eksponencijalno, pa i skok (End, anchor link) prođe kroz sekcije. Isti račun važi u oba smjera.
  - **Proces:** `uProgress` (0..4) prati aktivni korak i tačno stane na njega. Dok FX radi, oznake koraka su odmaknute od teksta (`ProcessTeaser.astro`), jer bi ih štit teksta zatamnio.
  - **Let do projekata (P1.FX.24):** između heroja i projekata struja iza glave se otvori u tunel (`flightTunnel()` u `home-orbit.glsl`), pa se zatvori u prsten oko pregleda rada.
    - `src/fx/flight/stage.ts` dodaje visinu: `data-flight="on"` na bloku naslova u `SelectedWork.astro` daje 20svh skrola (10svh ispod 48em; do P5.UP.02 90 i 55svh) i `position: sticky` naslov. Uključen je samo dok FX radi na high ili medium tieru i bez reduced motiona, pa inače nema praznog prostora.
    - Visina se mijenja samo gdje se ne vidi: ispod prvog ekrana odmah, a iznad ekrana kad skrol miruje, uz pomak skrola za istu visinu. Zato je CLS 0. Na `astro:before-swap` se upiše i u novu stranicu, da Back vrati tačno mjesto.
    - U `orbit.ts` je tunel još jedna „sekcija“ (indeks 5) između `hero` i `work`; `flightProgress()` računa oba prelaza iz položaja na ekranu (`FLIGHT_LINES`; pragovi su usklađeni s kratkom scenom, da se tunel otvori do kraja prije nego se počne zatvarati), a `uFlight` pomjera tunel sa skrolom, pa skrol nazad leti unazad.
    - Naslov vodi GSAP (§8). Testovi: `tests/unit/fx/flight-stage.test.ts`, `tests/unit/fx/orbit.test.ts`, `tests/e2e/fx-flight.spec.ts`. Izgled i mjerenja: `docs/design/p1-fx-24/`.
  - **Slike projekata (P1.FX.25, P6.REF.23):** high i medium koriste WebGL plohu na prvoj kartici. Low, static, reduced motion i `?fx=off` zadržavaju HTML slike. GSAP animira samo tekst kartica.
    - `work-preview.ts` na fokus, pritisak pokazivača ili klik na View work pokreće učitavanje naslovnih slika istaknutih projekata. `data-ready` označava učitane slike. Dok detalj nije spreman, ostaje cover. Ako detalj stigne prvi, prikazuje se dok cover ne stigne.
    - `src/fx/pictures/pictures.ts` priprema teksture (do 1200 px širine, jednu po frameu) iz postojećih `<img>` elemenata na udaljenosti do jednog ekrana. Tek kad su obje spremne i kartica je u viewportu, `data-picture="webgl"` sakrije HTML sliku. Alt tekst i mjesto ostaju. Položaj orbite određuje oblik prstena, a vidljivost slike prati karticu i pri skoku preko tunela. Tokom prelaza stranica slika se zatamni koliko i `<main>` (`uPictureOpacity`, P6.REF.26).
    - Van viewporta HTML se vraća odmah, a teksture ostaju spremne za povratak. Gašenje FX-a, gubitak konteksta, prelazak na low i promjena stranice vraćaju HTML i oslobađaju teksture. Zakašnjeli rezultat dekodiranja prethodne stranice se odbacuje.
    - Ploha piše dubinu. `panel.ts` je nagne i uklopi u karticu. Slika je neprozirna od prvog framea osim zaglađenog ruba. `pictureGrain()` u `home-orbit.glsl` koristi boje slika uz rubove. Maska u sredini prigušuje i čestice koje dolaze iz tunela.
    - Nagib i čestice se smire za 360 ms. `project-picture.frag.glsl` mijenja dvije cijele slike slijeva nadesno za 300 ms. `morph.ts` obrće započeti prelaz ako se pokazivač vrati. Zadana trajanja za znakove usluga ostaju ista.
    - Fokus ima prednost nad hoverom. `data-active` prati projekat za orbitu i pri skrolu dok canvas crta sliku. `data-detail` bira detalj samo na kartici u fokusu ili pod pokazivačem. Druga kartica i HTML fallback koriste CSS prelaz od 300 ms, bez animacije uz reduced motion. Touch otvara link jednim dodirom.
    - `data-picture-settled` je indeks slike koja stoji cijela (testovi). Testovi: `tests/unit/fx/pictures.test.ts`, `tests/unit/components/work-preview.test.ts`, `tests/e2e/fx-pictures.spec.ts`, `tests/e2e/fx-memory.spec.ts`. Izgled i mjerenja: `docs/design/p1-fx-25/`.
  - **Intenzitet Home orbite (P4.REF.17, varijanta A)** u `vortex/orbit.ts` množi postojeći `uOpacity` u `vortex/particles.ts`. Hero 75 %, Clients 60 %, let 70 %, Work 85 %, Services 65 %, trag od znaka usluga do početka Process (kartice usluga, Estimate, Testimonials, About; P5.UP.17) 30 %, Process 55 %, završni CTA 80 %. Do 375 px faktor je 0,8 i linearno raste do 1 na 768 px. Promjena prati poziciju orbite i vrijeme frejma. Pri skupljanju orbite na prelazu faktor se vraća prema 1. Lice, oštra slika projekta, štitovi teksta, broj tačaka po tieru i statični poster ostaju isti.
  - **Trag između Services i Process (P5.UP.17):** kartice usluga, Estimate, Testimonials i About nemaju svoj oblik, pa pored njih ide tanak trag (`pageTrail()` u `home-orbit.glsl`, u `orbitLeg()` sekcija 7).
    - `trailLane()` ga stavlja u marginu na strani koraka procesa: desno od 64em, lijevo ispod toga. Najviše je 40 px od sadržaja, a u uskoj margini ide njenom sredinom i tanji je. Kreće ispod znaka usluga i savije se do prvog koraka tek ispod vrha sekcije Process, pa ne prelazi preko teksta. Skretanje je pri prelazima manje nego kod ostalih sekcija (`TRAIL_SWING`).
    - Znak se rasipa u trag tek kad njegova donja ivica pređe 42 % visine ekrana. U Processu 35 % čestica ostaje u tragu (`TRAIL_SHARE`), pa se veza s prvim korakom ne prekida.
    - Čestice su vezane za stranicu i polako teku nadolje, ali se crtaju samo oko ekrana. Zato gustina ne zavisi od dužine stranice.
    - Testovi: `tests/unit/fx/orbit.test.ts`, `tests/e2e/fx-trail.spec.ts` (traži GPU, preskočen u CI-u).
  - **Znakovi usluga (P1.FX.26):** svaka usluga ima 3D znak od linija iznad malog prstena: slojevi interfejsa, globus, play, diplomska kapa, lupa s kvačicom i iskra.
    - `signShape()` u `home-orbit.glsl` crta znak u svojim jedinicama i okreće ga, a `serviceSign()` ga stavlja na mjesto `data-orbit="services"`. Redoslijed prati `HOME_SERVICES`, pa nova usluga traži i novi znak.
    - Otvoreni red bira znak. Promjenu vodi `createPictureMorph()` (zadano trajanje za znakove 1,25 s), pa se započeta promjena uvijek završi, a brzo otvaranje više redova ne skače.
    - Miš znak pomjera samo malo, da linije ostanu prave.
  - **Prsten oko zadnjeg dugmeta (P1.FX.26):** kad zadnja sekcija stigne i dugme je na ekranu, 30 % čestica pređe iz velikog prstena i kruži uz ivicu dugmeta (`buttonRing()`, `uGather`, 1,6 s). Kad dugme ode s ekrana, vrate se.
    - `orbit.ts` čita `[data-magnetic]` dok je CTA dio prelaza ili se njegov prsten razilazi. Uzima veličinu s dugmeta, a sredinu s njegovog natpisa, jer se magnetno pomjera samo natpis (§7.5).
    - Uz fokus tastature prsten se odmakne, da okvir fokusa ostane čist. Miš ga ne rastjeruje. Odsjaj prođe istu tačku manje od jednom u sekundi.
  - **Prsten klijenata (P1.HOME.04):** `Clients.astro` + `clients.ts` (između heroja i projekata). Logotipi kruže čistim CSS-om, a čestice crtaju isti prsten (`clientRing()`).
    - Krug su dvije animacije naprijed-nazad pomjerene za četvrt kruga: lijevo-desno na `<li>`, gore-dolje i veličina na sadržaju. Mijenja se samo `transform`, pa radi i bez JS-a i bez FX-a. Jedan krug je `--dur-orbit`.
    - Dok je prsten aktivan ili dio prelaza, `orbit.ts` svaki frame čita mjesto prvog logotipa (`uClients`, `uClientWay`), pa repovi praha prate logotipe i kad stanu. U `orbitLeg()` je to sekcija 6.
    - Mjesta su fiksna (`CLIENT_PLACES`), jer CSP ne dozvoljava inline stilove. Novi klijent traži novo mjesto u `CLIENT_ORDER` i u CSS-u, inače build pada.
    - Kretanje logotipa staje na hover cijelog prstena i fokus bilo kojeg logotipa. P6.REF.25 (odobrena varijanta A): ručna pauza je nativni checkbox koji preko CSS-a radi i bez JS-a; IntersectionObserver i visibilitychange u `client-orbit-controller.ts` dodatno pauziraju prsten izvan viewporta ili u skrivenom tabu, uz cleanup kroz `onPage()`. Razlozi za pauzu su nezavisni i ne resetuju fazu rotacije. Prsten i okolni razmaci su kompaktniji, sa slabijom promjenom veličine i bez zatamnjivanja logotipa; na mobilnom `clientLogoShape()` ograničava širinu logotipa prema obliku (17 ili 21 % širine prstena), pa se susjedi ne preklapaju ni na 320 px; mali neprozirni CSS podložak ispod slike štiti je od čestica bez novih dinamičkih FX shieldova. FX i dalje čita stvarne dimenzije. Uz reduced motion i u printu logotipi stoje u centriranim redovima, a kontrola pauze je skrivena. Logotip vodi na case study ako je objavljen.
    - Testovi: `tests/unit/components/clients.test.ts`, `tests/unit/components/client-orbit-controller.test.ts`, `tests/unit/fx/orbit.test.ts`, `tests/e2e/clients.spec.ts`. Izgled i mjerenja: `docs/design/p1-home-04/`.
  - **Tierovi:** `orbitGain()` pojačava čestice na medium i low tieru, gdje ih je manje.
  - Testovi: `tests/unit/fx/orbit.test.ts`, `tests/unit/fx/vortex-particles.test.ts`, `tests/e2e/home-orbit.spec.ts`. Izgled i mjerenja: `docs/design/p1-fx-23/`.
- Dev: `/_dev/fx?scene=vortex` (mišem se pomjera polje, a polje `Mouse` pokazuje njegovu jačinu i poziciju; `&fx=high|medium|low` forsira tier, `&fx=off` ne pokreće ništa, `&panel=off` za screenshotove). Testovi: `tests/unit/fx/vortex-simulation.test.ts`, `vortex-particles.test.ts` (lažni compute renderer, bez WebGL-a) i `tests/e2e/fx-vortex.spec.ts`.

### 7.4 Lice
- **Pipeline:** `content/intake/_raw/scan.glb` → `scripts/face/prepare.py` (Blender: ukloni podlogu i šum, odsijeci ispod ramena, centriraj na nos, skaliraj visinu glave na 1.0, decimiraj na ~200k trokuta) → `face.clean.glb` → `scripts/face/sample.ts` → `src/assets/fx/face.bin`.
- **Sampling:** `MeshSurfaceSampler` s težinom = `0.6 * luminanca_teksture⁻¹` (tamniji detalji poput obrva i očiju dobijaju više tačaka) + `0.4 * zakrivljenost`. Odbaciti tačke na stražnjoj strani ako kamera nikad ne ide iza (ušteda ~35 %).
- **Format `face.bin`:** header (magic `FACE`, verzija, broj tačaka po tieru) + Int16 `x, y, z` (kvantizovano na [-1, 1]) + Uint8 luminanca + Uint8 normala (od verzije 2, P1.FACE.14). Tierovi su prefiksi niza (prvih N tačaka je dobar uzorak), pa jedan fajl služi za sve tierove.
- **Animacija:** vertex shader pomjera tačke koje su iza ruba raspada (`uStreamEdge`) u struju desno od glave; intro i skrol samo pomjeraju taj rub (P1.FACE.16). Hover: screen-space udaljenost od centra polja → odbijanje uz ograničenje. Rotacija: matrica iz yaw/pitch opruge (k = 120, c = 18).
**Implementacija (P1.FACE.01):** `scripts/face/prepare.py` (Blender, testirano na 5.3.0) + `scripts/face/prepare.ts` (`pnpm face:prepare`). Wrapper nalazi Blender (`$BLENDER`, pa `blender` na PATH-u, pa `/Applications/Blender.app`) i pokreće ga s `--background --factory-startup --python-exit-code 1`. Default ulaz je `content/intake/_raw/scan.glb`, a izlaz `content/intake/_raw/face.clean.glb` + `face.clean.glb.report.json` (brojke iz svakog koraka). Unutar repoa izlaz smije biti samo ispod `content/intake/`, inače wrapper odbija (biometrija, `docs/face-scan-guide.md` §10). Koraci:
1. Import, spajanje svih meshova u jedan objekat, transformacije upečene u vertexe. Opcioni `--yaw-deg`/`--pitch-deg` ispravljaju pogled.
2. Čišćenje: spajanje vertexa na istoj poziciji (UV ostaju po loopu), degenerisana lica, slobodni vertexi i ivice, ostrva s manje od `--min-island` (2 %) lica najvećeg ostrva (šum, odvojeni komadići).
3. Vrat: profil širine (lijevo–desno) u 200 horizontalnih presjeka; od najšireg presjeka glave (gornja polovina skena) ide se naniže do mjesta gdje tijelo postane šire od glave (ramena), a vrat je najuži presjek između. Bez tog zaustavljanja bi otvoreni donji rub skena, koji se sužava, izgledao kao najuži "vrat". `--neck-height` ga zadaje ručno (npr. sken bez ramena).
4. Visina glave = tjeme − vrat. Rez je na `vrat − --cut-below × visina glave` (default 0,35: vrat i vrh ramena ostaju; Zijadova odluka 2026-11-29); rub reza ostaje otvoren.
5. Centriranje: x i visina na vrh nosa (prosjek 8 najisturenijih vertexa između 30 i 75 % visine glave iznad vrata), dubina na sredinu glave, da yaw rotira oko glave, a ne oko nosa (P1.FACE.07). Zatim skala tako da je visina glave 1,0; jedinice skena se ne pretpostavljaju.
6. Decimacija (collapse, `delimit` UV) samo ako ima više od `--max-triangles` (200k); sken 2 (100k) se ne decimira.
7. Materijal se svodi na base color teksturu (original, isti JPEG); normal, occlusion i metallic-roughness mape se ne izvoze, jer sampler (P1.FACE.03) čita samo luminancu, a exporter bi occlusion i metallic-roughness spojio u PNG od ~40 MB. Export: GLB, +Y gore, lice gleda u +Z, s normalama i UV-om.

Na skenu 2: vrat na 0,281 m, visina glave 0,232 m, 29.415 vertexa / 58.291 trokut nakon reza, 11 MB (bilo 18 MB). Test `tests/unit/face-prepare.test.ts` gradi sintetičku glavu poznate geometrije (`tests/fixtures/face/synthetic-head.py`) i provjerava čišćenje, vrat, nos, skalu, decimaciju i zaštitu izlaza; dio s Blenderom se preskače kad Blender nije instaliran (CI).

**Implementacija (P1.FACE.03):** `scripts/face/sample.ts` (`pnpm face:sample`) + `scripts/face/glb.ts` (minimalni GLB čitač) + `scripts/face/texture.py` + format `src/fx/face/format.ts` (čist, bez three.js; enkoder za skriptu, dekoder za loader P1.FACE.04). Default ulaz je `content/intake/_raw/face.clean.glb`, izlaz `src/assets/fx/face.bin`; `--seed` (default 1) daje isti fajl na svakom pokretanju.
- **Čitanje:** three `GLTFLoader` u Nodeu ne može učitati teksturu (traži browser API-je za slike), pa `glb.ts` čita POSITION, TEXCOORD_0 i indekse sam; transformacija na čvoru, sparse/normalized accessori i ne-trokuti se odbijaju. JPEG teksturu dekodira Blender (`texture.py` piše luminancu kao PGM P5, red po red od vrha, pa piksel odgovara glTF UV-u), jer Node to ne može bez nove zavisnosti, a Blender je već dio pipelinea. PGM se piše pored ulaza (u `content/intake/`) i briše na kraju, jer je to tekstura lica u sivom.
- **Težine:** po vertexu `0.3 + 0.12 · tamnoća + 0.8 · zakrivljenost` (od P1.FACE.16; prije toga `0.15`, `0.35` i `0.9`), pa × `(1 + 0,5 · okrenutost)`, gdje je okrenutost najveći `n · v` preko 9 smjerova kamere iz `VIEW_LIMITS` (`SAMPLE_WEIGHTS`). Do P1.FACE.11 je bilo `(1 + n_z)`, pa je donja strana vilice (gleda dolje) dobijala upola manje tačaka i na ±30° izgledala kao rupa. Tamnoća = `(L_p90 − L) / (L_p90 − L_p5)` (obrve, oči, usne, brada, kosa); zakrivljenost = prosječno `1 − n·n` prema susjedima, podijeljeno 95. percentilom (nos, usne, očne duplje, uši). Export dijeli vertexe na UV šavovima (sken je skoro jedno UV ostrvo po trokutu), pa se za normale i zakrivljenost vertexi prvo spajaju po identičnoj poziciji. `MeshSurfaceSampler` množi zbir težina trokuta njegovom površinom. Bez poda (0,3) bi glatka svijetla koža ostala prazna. Od P1.FACE.16 se težina množi i s `regionWeight(y, z)` (`REGION_WEIGHTS`): lice dobija punu gustinu, iza ušiju ×0,45, a vrat i ramena ×0,12. Ramena nisu odsječena, jer ih Lab stranica prikazuje.
- **Vidljivost:** trokut ostaje ako mu normala gleda prema bar jednom od 9 smjerova kamere (yaw ±25°, pitch ±12°, P1.FACE.07) uz marginu 0,2 (`VIEW_LIMITS`); na skenu 2 to izbaci ~18 % trokuta (potiljak).
- **Luminanca tačke:** bilinearno iz teksture na UV-u tačke, Rec. 709 luma na sRGB vrijednostima, stegnuto na rub (atlas iz fotogrametrije; omotavanje bi miješalo nepovezane dijelove).
- **Tierovi:** tačke se izvlače nasumičnim redom iz jednog seedovanog generatora, pa je svaki prefiks nepristrasan uzorak: `high` 35.000, `medium` 20.000, `low` 10.000 (§7.2, `FACE_TIER_POINTS`). Telefon od 2026-12-25 dobija svih 35.000 i na `medium` tieru (`faceBudget()`; Zijadova odluka, do tada najviše 12.000), jer su na malom gustom ekranu rjeđe tačke krupnije. Zatim se tačke unutar svakog dijela (`[0, low)`, `[low, medium)`, `[medium, high)`) slažu po Morton kodu (`spatialOrderWithinTiers`): svaki tier ostaje isti skup tačaka, a susjedi u fajlu su susjedi u prostoru.
- **Format** (little-endian): `magic "FACE"`, u16 verzija, u16 broj tierova, u32 broj tačaka, f32 centar[3], f32 extent, u32 tačke po tieru, zatim ravan gornjih bajtova i16 `x, y, z`, ravan donjih bajtova i blok u8 luminance (`pozicija = centar + q / 32767 · extent`), a od verzije 2 (P1.FACE.14) i blok u8 normala. Gornji bajtovi susjednih tačaka su skoro isti, pa se ta ravan dobro kompresuje; tier je i dalje prvih n vrijednosti svake ravni. Na skenu 2 u verziji 1: 245.040 B sirovo (budžet 300 KB), 192.656 B Brotli (budžet 200 KB, §14); bez sortiranja i ravni Brotli nije smanjivao ništa. Skripta pada ako se pređe bilo koji budžet. Loader odbija verziju koju ne zna (i verziju 1), pa stari fajl nikad nije pogrešno pročitan.
- **Normale (P1.FACE.14):** po tački jedan bajt: indeks najbližeg od 256 pravaca ravnomjerno raspoređenih po sferi (sferna Fibonacci rešetka, `FACE_NORMALS` u `format.ts`; enkoder i dekoder računaju istu tabelu, pa ona ne putuje u fajlu). Greška je najviše ~10°, prosječno ~5°. Sampler normale glatko izravna: normale po spojenom vertexu (iste kao za zakrivljenost) prolaze 4 prolaza usrednjavanja sa susjedima (`NORMAL_SMOOTHING_PASSES`, uklanja šum pora iz skena), kopiraju se na sve vertexe na UV šavovima, a `MeshSurfaceSampler` ih interpolira na mjestu tačke. Normala ne troši nasumične brojeve, pa su tačke tačno tamo gdje ih je stavio P1.FACE.11. Gustina i dalje koristi sirove normale. Uz bajt normale verzija 1 bi pod Brotlijem imala ~208 KB (preko budžeta), pa enkoder pozicije zaokružuje na svaku 4. i16 vrijednost (`FACE_BIN_POSITION_STEP`, ~1·10⁻⁴ jedinica modela, ispod 0,1 px na najvećoj glavi): odbačeni donji bitovi su bili šum. Dekodiranje ne zavisi od koraka. Na skenu 2: 280.040 B sirovo, 180.438 B Brotli (od P1.FACE.16; prije 183.236 B).
- Testovi: `tests/unit/face-sample.test.ts` (format, GLB čitač, PGM, zakrivljenost na pregibu, vidljivost, gustina po tamnoći, determinizam, pokrivenost `low` prefiksa) + cijeli CLI na sintetičkoj glavi kad je Blender instaliran (CI preskače).

**Implementacija (P1.FACE.04):** `src/fx/face/loader.ts` + `format.ts` (`readFaceBinHeader`, `decodeFaceBinRange`; `decodeFaceBin` je ostao kao cijelo dekodiranje za skriptu i testove). `loadFace({ url, quality, mobile, signal })` vraća `{ positions: Float32Array, luminance: Uint8Array, count, tier }`.
- **Kad:** pozivalac (`initFx`, nakon što vortex crta, §7.1 korak 5) ga zove poslije `load` i idle, dakle poslije LCP-a; loader sam ne čeka ništa. `url` je hashirani asset (`import faceUrl from '@/assets/fx/face.bin?url'`), pa ide pod `/_astro/*` s `Cache-Control: public, max-age=31536000, immutable` iz `public/_headers` (ostali headeri iz §13.2 dolaze u P3.SEC.01). `fetch` ide s `priority: 'low'` i `credentials: 'same-origin'`.
- **Budžet tačaka:** `faceBudget()` uzima prefiks tiera (`high` 35k, `medium` 20k, `low` 10k), a telefon svih 35k osim na `low` tieru (10k). `static` ne učitava lice.
- **Main thread:** dekodiranje ide u komadima od `FACE_DECODE_SLICE` (8192 tačke) uz yield (`MessageChannel`) između; prekid (`AbortSignal`) se provjerava na svakom yieldu. Nikad se ne dekodira više nego što tier traži. Fajl veći od `FACE_BIN_MAX_BYTES` (512 KB, deklarisan ili stvarni) i neispravan header/veličina se odbijaju greškom; pozivalac tada ostavlja vortex bez lica.
- Testovi: `tests/unit/fx/face-loader.test.ts` (lažni `fetch` i yield: prefiks po tieru, mobilni cap, broj yieldova, abort, odbijanje velikog i oštećenog fajla).

**Implementacija (P1.FACE.05):** `src/fx/face/points.ts` (`createFacePoints({ face })`, `FACE_LOOK`, `faceDensityScale()`, `luminanceLevels()`) + `src/fx/shaders/face-points.vert|frag.glsl`; testovi u `tests/unit/fx/face-points.test.ts` i `tests/e2e/fx-face.spec.ts`; screenshotovi u [docs/design/p1-face-05/](docs/design/p1-face-05/README.md).
- **Podaci:** `position` (Float32, prvih `count` tačaka iz loadera) i `luminance` (u8, `normalized`, shader čita 0..1) idu na GPU jednom; po frameu se mijenjaju samo `uTime` i `uPixelRatio` (`update({ pixelRatio, time })`, `time` iz render petlje). `THREE.Points`, aditivno i bez depth writea, kao vortex.
- **Luminanca:** nivoi crne i bijele su 5. i 90. percentil luminance fajla (`luminanceLevels()`), pa taman ili blijed sken koristi cijeli raspon. Najtamnije tačke imaju `LUMA_MIN` (0,16) svjetline najsvjetlijih i manji prečnik.
- **Veličina tačke:** u jedinicama modela (`DOT_SIZE` 0,003 + do `DOT_SIZE_LUMA` 0,0018), pa je zrno isto na svakom breakpointu. Tačka ispod 1 px crta se kao 1 px s manje svjetla, a gornja granica je 5 px.
- **Shimmer:** po tački hash iz pozicije modela (isti na svakom uređaju) daje brzinu 0,6–1,4 × `SHIMMER_SPEED` (0,35 Hz) i fazu, od koje 35 % dijele susjedi (spori prostorni uzorak), pa svjetlucanje klizi preko lica. Svjetlina ±35 %, veličina ±12 %, pozicija ±0,0015 jedinica modela. Najbrža tačka je ispod 0,5 Hz (AGENTS.md §9, test čuva < 1 Hz). Uz reduced motion FX je `static`, pa shimmera nema.
- **Gustina po tieru:** `faceDensityScale(count)` = √(35 000 / count), od 1 do `MAX_DENSITY_SCALE` (1,6): medium (20k) ×1,32, low (10k) ×1,6, da glava ne postane providna.
- **Dev:** `/_dev/fx?scene=face` (`&fx=high|medium|low`, `&mobile=1`, `&yaw=<deg>`, `&vortex=1`, `&panel=off` sakriva i header i footer).

- **Hero (P1.HOME.02):** `src/fx/face/hero.ts` (`attachHeroFace()`, čiste `faceBounds()`, `placeFace()`, `boxOnScreen()`; testovi `tests/unit/fx/face-hero.test.ts`). `initFx` ga pokreće uz vortex; svaki frame (`order` −50) traži `[data-fx-face]`. Kad sidro prvi put postoji, učitava `face.bin` (`loadFace`, tier i mobilni limit iz §7.4), dakle tek kad vortex radi, poslije LCP-a; podaci ostaju u memoriji do kraja posjete. Glava se skalira tako da visina od tjemena do brade (`CHIN_Y` −0,47, bez vrata i ramena) bude `FACE_ANCHOR_FILL` (0,92) visine kutije sidra i centrira se u kutiji, na ravni z = 0 perspektivne kamere vortexa. Canvas je fiksan, a sidro skroluje sa stranicom, pa glava odlazi s herom. Van ekrana i na stranicama bez sidra glava je `visible = false`. `renderOrder` 5: iznad čestica, ispod štitova (10), pa štitovi drže kontrast i preko lica. Greška pri učitavanju ostavlja samo vortex. Intro, raspršivanje i skrol morph su P1.FACE.06, 08 i 09.
- **Praćenje miša (P1.FACE.07):** `src/fx/face/turn.ts` (čisto: `stepSpring()`, `pointerTarget()`, `autoTarget()`, `createFaceTurn()`, konstante `FACE_TURN`; testovi `tests/unit/fx/face-turn.test.ts` i `tests/e2e/fx-face-turn.spec.ts`). Miš daje samo **ciljni** ugao; svaka osa je opruga s prigušenjem (k = 120, c = 18, masa 1, ζ ≈ 0,82: blagi prebačaj), integrisana polu-implicitnim Eulerom u koracima od najviše 1/240 s, pa je ista na 30, 60 i 144 Hz i stabilna i uz najduži frame petlje (0,05 s). Cilj: glava gleda **prema kursoru** (Zijadova odluka 2026-12-09, nakon dvije ranije verzije). Uglovi se računaju relativno na "gleda u gledaoca": `facingCamera()` daje okret modela kojim glava na svom mjestu gleda u kameru (na desktopu, gdje je glava ~435 px desno od centra, to je ~22° ulijevo), pa se tome dodaje okret prema kursoru iz `pointerTarget()`: razmak kursora od lica na ekranu (projekcija ishodišta modela, vrh nosa) kroz `REACH` (0,5 širine, odnosno visine viewporta), linearno do ±25° yaw i ±12° pitch. Kursor na licu znači da glava gleda u nas, kursor na H1 (lijevo od glave) okreće je ulijevo prema H1, iznad lica gleda gore. Opruge rade samo na relativnom dijelu, a `facingCamera()` se dodaje bez opruge, pa glava i dok hero skroluje ostaje okrenuta prema gledaocu. Granice važe relativno na pogled kamere, a to je i raspon za koji je `face.bin` uzorkovan (`VIEW_LIMITS`, P1.FACE.03), pa okret ne otkriva neuzorkovane dijelove glave. (Prva verzija je mjerila od centra glave u prostoru modela, pa je perspektiva kvarila utisak; druga je mjerila od centra ekrana, pa glava nije gledala u H1.) Bez miša (touch uređaji, miš van prozora, prije prvog pokreta) cilj je pogled prema naslovu (`REST_YAW_DEG` −15°, P1.FACE.16) i spori "sway" oko njega: dva sinusa nepovezanih perioda (yaw ±4° / 13 s, pitch ±2° / 9 s). Promjena izvora (miš uđe ili izađe) mijenja samo cilj, a opruga nosi glavu od trenutnog položaja, pa nema skoka. Pokazivač dolazi iz istog `createPointerInput()` kao polje vortexa (§7.3), koji touch ignoriše. Primjena: `points.rotation` s redom `YXZ` (prvo okret, pa klimanje), `rotation.x = −pitch`, `rotation.y = yaw`, oko ishodišta modela (vrh nosa po x/y, sredina glave po dubini, P1.FACE.01); blijeđenje vrata (P1.FACE.10) je na y modela i ide s glavom. Opruge rade samo dok je glava na ekranu. Uz reduced motion i `static` tier FX ne postoji, pa ni okretanja. `HeroFace.turn` (`mode: pointer | auto | none`, yaw i pitch u stepenima) prikazuje debug panel (`?fx=debug`, sekcija "Head").
- **Hover raspršivanje (P1.FACE.08):** `src/fx/face/scatter.ts` (čisto: `createFaceScatter()`, `scatterTarget()`, `scatterPush()`, konstante `FACE_SCATTER`; testovi `tests/unit/fx/face-scatter.test.ts` i `tests/e2e/fx-face-scatter.spec.ts`) + blok u `face-points.vert.glsl`. Vertex shader nema stanje po tački, pa je opruga na **polju**, ne na tačkama: centar polja prati kursor oprugom (k = 300, c = 30, skoro kritično, kratko kašnjenje), a jačina (`amount`) je mekša, podprigušena opruga (k = 120, c = 11, ζ ≈ 0,5). Cilj jačine je 0,3 dok miš miruje (mala rupa ispod kursora) i raste do 1 s brzinom pokreta (puna pri 1,2 visine viewporta u sekundi, pad 2,5/s); kad miš napusti prozor cilj je 0, pa opruga prebaci preko nule (tačke se malo skupe prema kursoru) i smiri se na tačno 0. Jačina je ograničena na −0,3 … 1,15. Polje koje miruje na nuli skoči na kursor kad se miš vrati, pa rupa ne klizi preko lica. Touch ne pomjera polje (isti `createPointerInput()`). **Shader (screen space):** tačka se projektuje u CSS px (`uViewport`), udaljenost `d` od centra (`uScatterCenter`); unutar radijusa `uScatterRadius` (0,16 visine glave na ekranu, pa rupa izgleda isto na svakom breakpointu) tačka se gura od centra za `amount × push × (1 − d/R)²`, gdje je `push` 0,42 radijusa; uz `push × 1,15 ≤ R/2` tačke se (u prosjeku) ne preklapaju, pa se rupa sabije u svjetliji prsten. Svaka tačka leti ±25 % dalje ili kraće (`SCATTER_SPREAD`, hash po tački), da rub bude prašina, a ne pečat. Negativna jačina (prebačaj) vuče tačke prema centru za najviše `|amount| × d`, pa nijedna ne prođe kroz centar. Gurnute tačke se podignu prema kameri za 0,04 jedinice modela × jačina, da prođu depth test occludera i lebde iznad lica; svjetlina po dubini se računa prije podizanja. Kad je jačina 0 shader preskače cijeli blok. Occluder se ne pomjera, pa se kroz rupu ne vidi zadnja strana glave. Debug panel (`?fx=debug`) ima redove "Scatter" i "Scatter radius (px)". Izmjereno: 59,8–60 FPS na high tieru dok se miš kreće preko lica (panel browsera, Chromium, Apple M4, 1280 × 800 @2).
- **Struja s potiljka (P1.FACE.16, [ADR-024](docs/adr/024-hero-portrait.md)):** `src/fx/face/stream.ts` (čisto: `streamEdge()`, `loosePoint()`, `headGone()`, konstante `FACE_STREAM`) + `src/fx/shaders/face-stream.glsl`, koji `points.ts` stavlja ispred oba vertex shadera (tačke i occluder). Testovi: `tests/unit/fx/face-stream.test.ts`.
  - Tačke iza ruba na dubini `uStreamEdge` su odvojene od glave i odlaze desno kao plavi prah, stalno iznova. U mirovanju je rub iza ušiju.
  - Jedan broj, `gone` (0 = portret, 1 = sve je prah), pomjera rub preko lica: uši odlaze prve, nos zadnji. Intro ga vodi od 1 do 0, a skrol od 0 do 1. `headGone()` ih množi, pa se mogu preklopiti bez skoka.
  - Splat occludera nestaje čim se njegova tačka odvoji, pa kora ne skriva prah.
  - Kako `gone` raste, prah se okreće prema gledaocu i gasi, a let do projekata (P1.FX.24) preuzima.
- **Intro (P1.FACE.06):** `src/fx/face/intro.ts` (čisto: `createFaceIntro()`, `shouldPlayIntro()`, `parseIntroOverride()`, `FACE_INTRO`); testovi `tests/unit/fx/face-intro.test.ts` i `tests/e2e/fx-face-intro.spec.ts`. Prvi frame na kojem je glava na ekranu pokreće intro (`begin()`), a od tada ide na satu petlje i traje `DURATION_S` 2,4 s (prd.md: ≤ 2,5 s). Glava nastaje iz praha iza sebe: prvo nos, zadnje uši. Kreće brzo i staje meko (`easeOutQuad`), jer na početku nema šta da se vidi.
  - **Pri svakom učitavanju** (Zijadova odluka 2026-12-25; ranije jednom po sesiji): intro igra kad je glava prvi put na ekranu nakon učitavanja stranice; povratak bez reloada prikazuje formiranu glavu. **Na Home ga nema** (P5.UP.18): tu već stoji mirni portret (`data-fx-face-still`), pa živa glava kreće formirana. Ostaje na About. `?intro=off` ga preskače, `?intro=on` ga uvijek pusti (dev i testovi).
  - Sidro ima `data-fx-face="forming"` tokom intra i `drawn` kad je glava formirana; debug panel ima redove "Intro" i "Intro progress". LCP je H1, CLS je 0 (canvas je fiksan iza sadržaja). Uz reduced motion i `static` tier nema FX-a, pa ni intra.
- **Skrol morph (P1.FACE.09):** `src/fx/face/dissolve.ts` (čisto: `heroScrollProgress()`, `createFaceDissolve()`, konstante `FACE_DISSOLVE`); testovi `tests/unit/fx/face-dissolve.test.ts` i `tests/e2e/fx-face-dissolve.spec.ts`. Cilj je čista funkcija pozicije skrola: koliko je hero sekcija oko sidra (`dissolveSection()`) odskrolovala, podijeljeno sa `END` (0,6) njene visine, pa je raspad gotov dok je glava još na ekranu, a skrol gore vraća tačke istim putem. Skrol stiže u koracima (točkić miša ~100 px), pa napredak prati cilj eksponencijalno (`FOLLOW` 10/s, nezavisno od frame ratea). Prvi frame i frame dok je glava van ekrana skaču pravo na cilj, pa stranica učitana ispod heroja nema glavu, a glava vraćena skokom (Home, anchor) se formira na ekranu. Kad je sve prah, glava se ne crta. Debug panel ima red "Dissolve".
- **Vortex oko glave (P1.FACE.12, P1.FACE.13):** uklonjeno u P1.FACE.16. Glava više ne stoji u oku vortexa, pa nema ni poze diska oko glave, ni `--fx-face-vortex`, ni `--fx-face-vortex-quiet`. Snimci stare verzije: `docs/design/p1-face-12/` i `p1-face-13/`.
- **Zaklanjanje zadnje strane (P1.FACE.07):** tačke lica se crtaju aditivno, pa se bez zaklanjanja kroz okrenutu glavu vide drugo uho, unutrašnja strana vrata i potiljak. Zato `points.ts` uz tačke pravi nevidljivi depth pre-pass (`occluder`, `face-occluder.vert|frag.glsl`): iste tačke iz iste geometrije, kao dijete `points` (isto mjesto, skala, okret i vidljivost), nacrtane kao okrugli "splatovi" prečnika `OCCLUDER_SPLAT` (0,03 jedinice modela na high tieru, × √(35 000 / broj tačaka), bez gornje granice) koji pišu samo depth (`colorWrite: false`), odmaknuti od kamere za `OCCLUDER_BIAS` (0,05) u centru, a prema rubu još dublje, kao konus (`OCCLUDER_SLOPE` 6 × udaljenost od centra, preko `gl_FragDepth`). Ravna pločica je na rubu glave, gdje se površina vidi skoro sa strane, zaklanjala i prednje tačke susjeda (crna traka uz siluetu); konus ih propušta do nagiba od atan(6) ≈ 80°, a najdublja tačka kore (0,05 + 6 × poluprečnik, ~0,2 na telefonu) ostaje ispred zadnje strane vrata (~0,3) i glave. Materijal je neproziran, pa ga three crta prije svih providnih objekata; vidljive tačke onda imaju `depthTest: true` (bez `depthWrite`) i prolaze samo tamo gdje ništa bliže ne pokriva. Veličina splata se računa u jedinicama modela (`projectionMatrix[1][1]`, visina bafera `viewportHeight × pixelRatio` iz `update()`), pa kora ostaje zatvorena kad se glava skalira po breakpointu. Štitovi nemaju depth test, pa ih ovo ne dira; čestice vortexa ga imaju samo dok je glava na ekranu (P1.FACE.16), pa okluder sakriva početak struje iza glave. Splat je pločica okrenuta kameri, pa je na ivici obraza virio preko siluete i sakrivao uho iza nje (tamna uspravna pukotina, P1.FACE.15); zato se smanjuje kako se površina okreće od kamere: `OCCLUDER_EDGE_SIZE` (0,12) kad se vidi sa strane, puna veličina od n·pogled 0,7 (`OCCLUDER_EDGE_FACING`, `occluderEdgeScale()`). S ravnom pločicom je odmak 0,04 gasio dio nosa pod uglom, a 0,08 je na 47° opet pokazivao vrat iznutra; konus rješava oba. Cijena: jedan dodatni draw istih tačaka; na high tieru i dalje ~60 FPS (M4).
- **Mjesto po breakpointu (P1.FACE.10):** osim kutije, CSS heroa na sidru postavlja dva custom propertyja (imena u `hero-anchor.ts`): `--fx-face-dim` (0..1, zatamnjuje cijelu glavu) i `--fx-face-fade` (0..1, dio visine sidra odozdo preko kojeg glava izblijedi). `hero.ts` ih čita (`getComputedStyle`, `parseUnitShare()`) samo kad se promijeni sidro ili veličina njegove kutije (breakpoint uvijek mijenja kutiju), nikad svaki frame; `placementLook()` pretvara blijeđenje u y modela (dno sidra se računa iz granica od tjemena do brade), a `FacePoints.setPlacementLook()` ga daje shaderu kao `uDim`, `uFadeLow`, `uFadeHigh` (alpha × `smoothstep(uFadeLow, uFadeHigh, y)` × (1 − `uDim`); jednake granice gase blijeđenje). Blijeđenje je na y modela, pa prati glavu kad se skalira, a kasnije i kad se okreće (P1.FACE.07). Kad je glava prvi put nacrtana u sidru, FX mu postavlja `data-fx-face="drawn"` (za testove; sidro ostaje prazno). Kontrast teksta i dalje drže štitovi (P1.FX.12), jer se lice crta prije njih; `tests/e2e/fx-face-placement.spec.ts` to mjeri na 375, 768, 1280 i 1920 px (samo lokalno, treba hardverski WebGL), a zajedničko mjerenje je u `tests/fixtures/contrast.ts`.
- **Placeholder (P1.FACE.02):** dok je `site.facePlaceholder === true`, `src/assets/fx/face.bin` je proceduralna generička glava, ne sken. `scripts/face/placeholder.ts` (`pnpm face:placeholder`, `--seed`) je gradi kao zvjezdastu površinu: pravac iz centra lubanje daje radijus iz superelipsoida (okruglo gore, kvadratnije prema vilici), uz Gaussove detalje (obrve, očne duplje, nos, jagodice, usne, brada), uši, vrat i ramena; gušće tačke na očima, nosu i ustima, bez potiljka. Ugovor je isti kao kod skena (visina glave 1,0, nos u ishodištu, lice prema +Z, tierovi 35k/20k/10k kao prefiksi, prostorni redoslijed unutar tiera), pa loader i shader ne znaju razliku. Nije ničiji lik i nema izvornog materijala, pa nema licence. 245.040 B sirovo, ~178 KB Brotli. Test `tests/unit/face-placeholder.test.ts` čuva da je commitovani `face.bin` baš ono što generator daje dok je zastavica `true`; kad sken stigne (P1.FACE.11), `pnpm face:sample` prepisuje fajl, a zastavica ide na `false`. Dev stranica `/_dev/face` učitava fajl pravim loaderom i crta ga 2D projekcijom (bez WebGL-a), s klizačem za okretanje do ±90°.
- **Sken (P1.FACE.11):** od 2026-12-09 `src/assets/fx/face.bin` je pravi sken (sken 2 iz P0.SCAN, `pnpm face:prepare` → `pnpm face:sample`, seed 1; 245.040 B sirovo, 192.064 B Brotli), a `site.facePlaceholder` je `false`. U repo ide samo kvantizovani oblak tačaka (pozicije + jedan bajt luminance i, od P1.FACE.14, jedan bajt normale, bez teksture), što sajt ionako prikazuje (`docs/face-scan-guide.md` §10). Isti seed i isti `face.clean.glb` daju isti fajl bajt po bajt. Unit test tada provjerava da fajl nije placeholder; E2E je `tests/e2e/face-bin.spec.ts`. Gustina i izgled su podešeni na skenu (varijanta B, Zijadov izbor 2026-12-09, između A s težinama iz P1.FACE.03 i B): uzorkovanje više prati zakrivljenost nego tamnoću (`darkness` 0,35, `curvature` 0,9; od P1.FACE.16 važe težine iz „Težine“ gore), pa se nos, obrve i usne jasnije čitaju. Nakon pregleda iz svih uglova popravljena je brada na ±30°: okrenutost se računa prema svim smjerovima kamere, a tamne tačke se više ne smanjuju (vrijednosti iznad).
- **Svjetlo (P1.FACE.14, portret od P1.FACE.16):** `FACE_LIGHT` u `points.ts` + `face-points.vert|frag.glsl`. Normala iz `face.bin` ide u view space (`normalMatrix`) i okreće se s glavom, a svjetla miruju u prostoru kamere, pa svjetlo klizi preko lica dok glava prati kursor.
  - **Ključno svjetlo** dolazi slijeva i odozgo (`DIRECTION`), sa strane teksta. Jako je (`GAIN` 1,25) i brzo opada preko lica (`POWER` 1,35), pa se nos i očne duplje čitaju i kad glava gleda pravo. Druga strana ostaje u sjeni (`AMBIENT` 0,07).
  - **Rub** crta siluetu samo desno (`RIM_DIRECTION`), jačinom `RIM_STRENGTH` 1,5 i u boji `--color-accent`.
  - **Sjaj** iza glave (`src/fx/face/glow.ts`) je mekana plava ploha koja odvaja tamnu stranu od stranice. Gasi se zajedno s glavom.
  - Okluder normale ne koristi. Prethodna, mekša varijanta B: [docs/design/p1-face-14/](docs/design/p1-face-14/README.md); Lab stranica je zadržava.
- **Particle "404" (P1.FX.20):** `src/fx/glyphs/` (`anchor.ts` ugovor, `sample.ts` raster i uzorkovanje, `points.ts` + `glyph-points.vert|frag.glsl` crtanje, `glyphs.ts` `attachGlyphs()`); testovi `tests/unit/fx/glyphs.test.ts`, `tests/e2e/fx-glyphs.spec.ts` (samo lokalno, treba hardverski WebGL) i `tests/e2e/not-found.spec.ts` (fallback); snimke u [docs/design/p1-fx-20/](docs/design/p1-fx-20/README.md). **Ugovor:** element s `data-fx-glyphs` (samo na 404 stranici) je kutija u koju FX crta svoj tekst (`textContent`, "404"); `initFx` ga pokreće uz vortex i lice. Isti tekst je i fallback: bez JS-a, uz reduced motion, `?fx=off` i na `static` tieru stoji kao obične cifre (`--color-surface-2`), a CSS ga sakrije (`opacity`) čim FX postavi `forming` ili `drawn`; `dispose()` vraća prazan atribut, pa se tekst vraća. Sidro je `aria-hidden` (Eyebrow i H1 kažu isto). **Uzorkovanje:** kad je sidro prvi put na stranici (dakle poslije LCP-a, jer FX tad već radi), tekst se jednom nacrta u 2D canvas fontom H1 (Clash Display 600, 220 px, nakon `document.fonts.load`), a tačke se biraju nasumično (seed 1, mulberry32) među pikselima s alphom ≥ 128, s nasumičnim mjestom unutar piksela i dubinom ±0,03; visina "mastila" je 1,0, centrirano. Broj tačaka: high 9000, medium 6000, low 3500, telefon najviše 4000 (`glyphBudget`); oblak ostaje u memoriji do kraja posjete. **Mjesto:** tekst se svaki frame smješta u kutiju sidra na ravni z = 0 (contain, lijevo poravnat kao copy stranice, vertikalno centriran, `placeGlyphs`); van ekrana i na stranicama bez sidra tačke se ne crtaju. Veličina tačke je ~1,1 × prosječni razmak između tačaka na ekranu (`glyphPointPx`, 1,25–3,5 CSS px), pa su cifre jednako guste na svakoj širini. **Izgled:** boje vortexa (bijelo, ~45 % sivo, ~3 % akcentno plavo, većih i svjetlijih), mekana tačka kao u vortexu, aditivno, `renderOrder` 5 (ispod štitova), spori shimmer (0,21–0,49 Hz). **Intro:** isti let kao kod lica (P1.FACE.06): svaka tačka kreće iz nasumičnog mjesta u disku vortexa i lukom sleti, s lijeva na desno (`glyphPointForm`, stagger 0,5, jitter 0,2), 2,2 s; igra se pri svakoj posjeti 404 stranici (novo sidro = novi intro, bez `sessionStorage`), `?intro=off` ga preskače. Sidro je `forming` tokom intra i `drawn` poslije. Tokom prelaza stranica (P1.FX.14) tačke blijede s `<main>`, kao lice. Izmjereno: 60 FPS na high tieru tokom i poslije intra (headed Chromium, M4), 0 layout shifta. Nije urađeno: raspršivanje mišem (kao P1.FACE.08), debug panel ne prikazuje glyphove.

### 7.5 Kursor
- Dva DOM elementa (`.cursor-dot`, `.cursor-ring`) s `position: fixed` i `transform: translate3d` u rAF petlji. Lerp 0,2 za ring i 1,0 za dot.
- Aktivira se samo ako `matchMedia('(hover: hover) and (pointer: fine)')` vrati true i nema reduced motion.
- Stanja preko `data-cursor` na elementima (event delegation, `pointerover`/`pointerout`). Labela je samo vizuelna (`aria-hidden`); pravi tekst linka ostaje.
- Magnetic: `[data-magnetic]` → pomak `(pointer - center) * 0.3`, max 12 px, povratak oprugom s prebačajem (elastic). Pomak ide na unutrašnji wrapper, nikad na element koji utiče na layout.
- Sistemski kursor se ne skriva (`cursor: none` se ne koristi globalno). Moguće je samo na `[data-cursor]` elementima, a nikad na tekstu, inputima ni `[contenteditable]`. Od P1.FX.17 to važi samo za `play` i `drag` (vidi ispod).

**Implementacija (P1.FX.16):** `src/fx/cursor/cursor.ts` (DOM, listeneri, rAF) + `cursor-math.ts` (čista logika) + `src/styles/cursor.css`; tokeni `--cursor-ring-size` (2,25 rem) i `--cursor-dot-size` (0,375 rem). `initCursor()` je idempotentan po dokumentu i vraća `{ active, dispose }`; elemente pravi sam (nema markupa u layoutu) i vraća ih u `<body>` na `astro:after-swap`.
- Postoji samo dok vrijede oba media querya: `(hover: hover) and (pointer: fine)` i nema `prefers-reduced-motion`. Oba se prate uživo (promjena uklanja ili vraća elemente), a CSS dodatno krije elemente u tim okruženjima. Na hibridnim uređajima se ignorišu `pointermove` događaji tipa `touch`.
- Ne zavisi od WebGL-a ni od FX tiera: radi na sva 4 tiera. `?fx=off` ga ne gasi; elementi su nevidljivi dok browser ne javi prvi `pointermove` (bez miša nema ništa, pa su screenshotovi deterministički).
- Kretanje: jedan rAF, samo `transform: translate3d`. Ring koristi `1 − (1 − 0,2)^(delta × 60)` umjesto sirovog lerpa, pa inercija izgleda isto na 30, 60 i 144 Hz; `delta` je ograničen na 0,05 s kao u render petlji. Dot ima lerp 1. Prvi `pointermove` (i prvi nakon izlaska iz prozora) postavlja oba dijela odmah na pokazivač, bez doletanja iz ugla. Kad se ring smiri (< 0,1 px), petlja staje i ne traži nijedan frame dok se miš ne pomjeri.
- Sistemski kursor se ne dira. Preko `input` (osim dugmadi, checkboxa, radija, range, color i file), `textarea`, `select` i `[contenteditable]` oba dijela blijede (`data-cursor-hidden`); van prozora blijede preko `data-cursor-visible`. Blend je `mix-blend-mode: difference` u boji `--color-text`. Stanja i labele preko `data-cursor` su P1.FX.17.
- Dev stranica: `/_dev/cursor`. Testovi: `tests/unit/fx/cursor-math.test.ts` i `tests/e2e/cursor.spec.ts` (chromium, firefox, webkit s mišem; Pixel 7 i iPhone 15 potvrđuju da nema elemenata).

**Implementacija (P1.FX.17), stanja i labele:** `cursor-math.ts` (`CURSOR_STATES`, `CURSOR_STATE_LABELS`, `parseCursorState()`, `cursorStateFor()`), `cursor.ts` (treći element `.cursor-label`, `data-cursor-state`) i `cursor.css`.
- **Ugovor za komponente:** element koji treba stanje dobija `data-cursor="view|play|drag|open"`. Kursor ništa ne importuje iz komponenti; `Link` već daje `open` za spoljne linkove, a `ProjectCard` (`view`), `LiteYouTube` (`play`) i `BeforeAfter`/slider (`drag`) samo postavljaju atribut. Najbliži `[data-cursor]` predak pobjeđuje (drag ručka u `view` kartici pokazuje "Drag"); nepoznata vrijednost znači bez stanja i ne pada na vanjski element. Preko polja za unos stanje nikad ne postoji.
- **Detekcija:** u istom `pointermove` listeneru kao i praćenje (jedan `closest()` po događaju; DOM se dira samo kad se stanje promijeni), pa nema zastarjelog stanja kad se element ispod mirnog miša ukloni. Stanje se briše na `pointerleave` i na `astro:before-swap`. Ovo je izmjena u odnosu na `pointerover`/`pointerout` iz liste iznad, bez razlike u ponašanju.
- **Izgled:** prsten raste na `--cursor-ring-scale-active` (2,4, bez jedinice) preko `scale` na pseudo-elementu `.cursor-ring::after`. `scale` se ne smije staviti na sam prsten, jer se pojedinačno svojstvo `scale` primjenjuje prije inline `transform` i pomnožilo bi `translate3d` (prsten odlijeće s ekrana; uhvaćeno vizuelnom provjerom). Dot blijedi, a labela (`View`, `Play`, `Drag`, `Open`; mono, velika slova, `difference` blend, `aria-hidden`, tekst samo kroz `textContent` iz fiksne tabele) dolazi u sredinu i prati prsten istim `translate3d`.
- **Sistemski kursor:** skriva se (`cursor: none`) samo na `[data-cursor="play"]` i `[data-cursor="drag"]` (video poster i ručka slidera, bez teksta za selekciju), i samo dok radi custom kursor: `initCursor()` postavlja `data-custom-cursor` na `<html>`, a CSS pravilo zavisi od njega. Uz reduced motion i na touch uređajima atribut ne postoji, pa pokazivač ostaje. `view` i `open` ne skrivaju pokazivač jer su kartice i linkovi puni teksta. `play` i `drag` se ne stavljaju na kontejnere s tekstom.
- Dev stranica `/_dev/cursor` ima blok "States" s po jednim ciljem za svako stanje, ugniježđenom ručkom i nepoznatom vrijednošću. Testovi: `cursor-math.test.ts` (parsiranje i razrješenje) i `cursor.spec.ts` (sva 4 stanja, ugniježđeno, nepoznato, skrivanje pokazivača uz uključivanje i isključivanje reduced motiona, `pointerleave`, polje unutar cilja).

**Magnetic (P1.FX.18)**, `src/fx/cursor/magnetic.ts`; testovi u `tests/unit/fx/magnetic.test.ts` i `tests/e2e/magnetic.spec.ts`.
- Element nosi `data-magnetic`, a unutrašnji wrapper koji se pomjera `data-magnetic-inner`. `Button` ih postavlja kad je `magnetic` prop uključen (`.button__inner`); element bez unutrašnjeg wrappera se ignoriše. Pomjera se samo wrapper (`transform: translate3d`), pa se layout i zona pogotka ne mijenjaju.
- Pomak je `(pointer − centar) × 0.3`, vektor ograničen na 12 px (`MAGNETIC_STRENGTH`, `MAGNETIC_MAX_OFFSET`). Centar se mjeri na elementu koji miruje, pa nema povratne sprege.
- Kretanje je opruga u vanilla TS (ne GSAP): dok pointer prati element `FOLLOW_SPRING` (skoro kritično prigušena), pri izlasku `RELEASE_SPRING` (podprigušena, prebačaj). Odluka: efekat mora raditi i bez FX bundlea, a GSAP bi za jedan efekat dodao ~25 KB; GSAP ostaje za scroll animacije (§8).
- Ne koristi WebGL petlju (`loop.ts`), jer mora raditi s `?fx=off` i na `static` tieru. Vlastiti rAF lanac postoji samo dok je element pod pointerom ili se još vraća; u mirovanju nema nijednog zahtjeva. `will-change: transform` je postavljen samo tada, a nakon povratka se `transform` skida, ne ostavlja na `0`.
- Uključen samo uz `(hover: hover) and (pointer: fine)`, `pointerType === 'mouse'` i bez reduced motiona; promjena preferencija usred hovera vraća element odmah. Tastaturni fokus ne pomjera ništa. `disabled` i `aria-disabled="true"` elementi (uključujući loading dugme) se ne pomjeraju.
- Jedan delegiran `pointerover` listener po dokumentu (`initMagnetic()` je idempotentan), pa elementi dodani navigacijom ili u islandima rade bez inicijalizacije; `pointermove` se sluša samo dok je neki element aktivan. Kad se element skrolom izmakne ispod mirnog pointera, frame provjera ga otpušta.
- Povlačenje samog kursora prema dugmetu (prd.md §6.3) je dio P1.FX.16/17 i čita isti `data-magnetic`.

### 7.6 Fallback matrica
| Situacija | Ponašanje |
|---|---|
| Bez JS-a | Poster, sav sadržaj vidljiv, nema kursora ni prelaza |
| Reduced motion | `static`, bez prelaza, bez kursora, bez Lenisa, reveal animacije isključene |
| WebGL nije dostupan / greška | Poster, ostatak radi; greška se loguje u konzolu samo u devu |
| Gubitak konteksta | Poster se vrati; pokušaj obnove 1× |
| `?fx=off` (testovi) | Kao `static`, deterministički za screenshotove |
| Podstranica s oblikom (§7.7) | `high`/`medium`: oblik se složi i raspe sa skrolom · `low`: isti oblik, mirniji · bez FX-a: mirna slika na istom mjestu |
| Podstranica bez oblika | Bez čestica na svim tierovima, i tokom prelaza stranica |

**Renderer (P1.FX.05):** `src/fx/core/renderer.ts`. `initRenderer({ canvas, quality })` vraća jedini three.js `WebGLRenderer` sajta (isti canvas → ista instanca, novi tier se primijeni; drugi canvas → stari se oslobodi). DPR cap po tieru: high 2 · medium 1.5 · low 1 (`cappedPixelRatio`), a na ekranu osjetljivom na dodir više (`touch`, `touchPixelRatio`, §7.2). Veličina ide iz `ResizeObserver`a na canvasu (CSS px, `setDrawingBufferSize(w, h, pixelRatio)` u jednom koraku) i iz promjene `devicePixelRatio` (media query `resolution`); nulta veličina se preskače. Kontekst: `lost` → `restored` je dozvoljen jednom (`MAX_CONTEXT_RESTORES = 1`); drugi gubitak ili obnova koja ne stigne za 30 s daje `failed` (poster ostaje, vlasnik zove `dispose()`). Događaji `resize`, `lost`, `restored`, `failed`; na `restored` vlasnici ponovo grade samo GPU resurse (render targeti, stanje simulacije), three sam ponovo uploaduje geometrije i teksture. `dispose()` ne zove `forceContextLoss()`, jer canvas preživljava navigaciju. Ručna i E2E provjera: dev stranica `/_dev/fx` (`?fx=high|medium|low`) i `tests/e2e/fx-renderer.spec.ts`.

**Platno vezano za stranicu na telefonu (P1.FACE.16):** `src/fx/core/page-lock.ts`. Prst skrola stranicu u procesu browsera, ispred naših frameova, pa je `fixed` platno kasnilo frame ili dva: glava, slike projekata, znakovi usluga i prsten oko dugmeta su se tresli u odnosu na tekst, najviše pri brzom skrolu gore. Na `(pointer: coarse)` platno zato dobija `data-fx-page-lock="page"` (`position: absolute`) i skrola se zajedno sa stranicom, a svaki frame ga `translate3d(0, scrollY, 0)` vraća na ekran, istovremeno sa crtanjem. Između dva framea platno zaostaje za onoliko koliko se stranica u međuvremenu pomjerila (na brzom skrolu preko 100 px), pa je četvrtinu ekrana više od ekrana gore i dole (`PAGE_LOCK_MARGIN`, 150lvh): ono što tek ulazi odozgo već je nacrtano. Efekti i dalje računaju kao da je platno veliko kao ekran (`renderer.size`; rezerva je `size.margin`), a `drawPastScreen()` na kraj svakog vertex shadera u sceni dodaje skaliranje po visini. Dok traje let kroz vortex, koji stoji na ekranu, platno je `fixed` (`data-fx-page-lock="screen"`, `orbit.inFlight()`). Paralaksa teksta u heroju (`data-scroll-out`) zbog istog kašnjenja radi samo s mišem. Okvir od 150lvh platno na `(pointer: coarse)` ima iz CSS-a i prije starta FX-a (P3.PERF.11): kad ga je dobijalo tek sa zaključavanjem, prazno platno se pomjeralo za četvrtinu ekrana i pravilo CLS 0,25. Kad FX radi, okvir određuje samo atribut, jer se glavni pokazivač može promijeniti (tablet s trackpadom), a renderer računa s okvirom s kojim je krenuo. Omotač `.fx-layer` je visok kao stranica i odsijeca platno (`overflow: clip`), inače bi ono na dnu produžavalo stranicu. S mišem platno ostaje `fixed`, jer Lenis skrola u našim frameovima. Dok petlja stoji, platno prati `scroll` događaj. Testovi: `tests/unit/fx/page-lock.test.ts`, `tests/e2e/fx-page-lock.spec.ts`. Mjereno u Chromiumu s emulacijom dodira i CPU 4×: odstupanje slike projekta od teksta p95 23 px → 1 px.

**Render petlja (P1.FX.06):** `src/fx/core/loop.ts`. `initLoop({ canvas })` vraća jedinu petlju sajta (isti canvas → ista instanca kroz navigaciju, kao renderer); efekti se prijavljuju sa `loop.subscribe(cb, { order })` (manji `order` ide prvi: simulacija prije crtanja) i nikad ne zovu `requestAnimationFrame` sami. `cb` dobija `{ delta, time, frame }` u sekundama: `delta` je ograničen na `MAX_DELTA_S` = 0,05 s (20 FPS; duži frame se usporava, ne preskače), a prvi frame nakon starta ili pauze ima `delta` 0. `time` raste samo dok petlja radi, pa `uTime` ne skače nakon pauze. Petlja **nema zakazan rAF** (0 frameova, 0 draw poziva) dok postoji bar jedan razlog pauze: `hidden` (`visibilitychange`), `offscreen` (IntersectionObserver na canvasu, uključujući `display: none`) ili razlog koji vlasnik doda sa `pause()`/`resume()` (npr. `context` između `lost` i `restored` renderera); takođe miruje dok niko nije prijavljen. Callback koji baci grešku se uklanja i prijavljuje (konzola samo u devu, §7.6), a ostali rade dalje. Provjera: `tests/unit/fx/loop.test.ts` i `tests/e2e/fx-loop.spec.ts` (broji rAF zahtjeve i WebGL draw pozive; headless browseri ne sakrivaju tab pri prebacivanju, pa test simulira `visibilityState`).

**Kontroler stanja (P1.FX.13):** `src/fx/core/state.ts`, bez WebGL-a i bez vlastitog sata. `createStateController({ initial, sections })` drži stanje (`idle`, `hero`, `transition-out`, `transition-in`, `section:<id>`, id je kebab-case) i vrijednosti uniforma koje zavise od stanja: `uSpeed`, `uSwirl`, `uNoiseAmp`, `uDim`, `uAttract`, `uMouseStrength` (`uMouse`, `uScrollVel` i `uTime` dolaze iz inputa i petlje, ne iz stanja). Render petlja zove `update(delta)` jednom po frameu, a simulacija `writeUniforms(material.uniforms)`. `setState(state, { tween?, immediate? })` vraća Promise s `completed` ili `interrupted`; novo stanje usred tweena kreće od trenutnih vrijednosti (bez skoka), a isto stanje ne radi ništa (ili čeka tween koji već ide prema njemu). Tween: page i section stanja `--dur-slow` (0,7 s, `in-out`), `transition-out` 0,3 s (`in-out`), `transition-in` 0,35 s (`out`), ukupno ≤ 700 ms (prd.md §6.4). Easing je cubic-bezier iz `--ease-out` i `--ease-in-out` (test čuva da su isti kao u `tokens.css`). Sekcija bez vlastitih vrijednosti je `idle` sa `uDim` 0,35; tačan `uDim` po sekciji mjeri P1.FX.12 i daje ga kroz `sections`. `parseFxState()` čita `data-fx-state` s `<main>` i nepoznatu vrijednost vraća kao `null`. Vrijednosti u `STATE_PRESETS` su početne i podešavaju se vizuelno u P1.FX.08–P1.FX.14. Testovi: `tests/unit/fx/state.test.ts`.

**Debug panel (P1.FX.19):** `src/fx/debug/mount.ts` + `panel.ts` + `src/styles/fx-debug.css`. `?fx=debug` (isti parser kao ostali `?fx=`, `isDebugRequested()`) prikazuje read-only karticu u donjem lijevom uglu: FPS (2 s prosjek), tier i zadnje odluke detekcije, adaptivni kvalitet i promjene tiera, broj čestica i veličinu teksture, stanje renderera i petlje (uključujući razloge pauze), FX stanje s vrijednostima šest uniforma i input uniforme (miš, skrol). Svaki izvor je opcionalan i živ (objekti koje FX kod već ima: `renderer`, `loop`, `governor`, `simulation`, `state`), pa stranica bez simulacije jednostavno ima manje redova; formatiranje je čista funkcija `formatSnapshot()`. Panel se osvježava tajmerom (250 ms), ne render petljom, jer petlja staje upravo kad je panel najkorisniji (skriven tab, izgubljen kontekst).
- **Nije u produkcijskom bundleu dok se ne zatraži:** `panel.ts` se učitava isključivo kroz `mountDebugPanel()` (dynamic `import()`), pa je u svom chunku koji browser traži samo uz `?fx=debug`. Nijedan drugi modul ga ne smije importovati statički. CSS se uvozi kao string (`?inline`) i primjenjuje kroz `adoptedStyleSheets`: običan CSS import bi Astro ugradio u HTML svake stranice koja doseže chunk, a inline `<style>` blokira CSP (§13.3). Bez `adoptedStyleSheets` (iOS < 16.4) panel radi, samo je bez stila.
- **Vlasnik FX-a** (`initFx`, P1.FX.02/04) poziva `mountDebugPanel(sources)` kad je `capabilities.debug` istinito, i prosljeđuje `capability` (odluka i razlog) uz ostale izvore; `?fx=debug` zadržava automatski tier, pa panel radi i na `static` tieru (prikazuje razlog). Do tada ga koristi samo `/_dev/fx`. Testovi: `tests/unit/fx/debug-panel.test.ts`, `tests/e2e/fx-debug.spec.ts`.

**Test memorije (P1.FX.21):** `tests/e2e/fx-memory.spec.ts` (samo Chromium s hardverskim WebGL-om, lokalno `--headed`; u CI-u se preskače). Na `/?fx=high&intro=off` (1280 × 800, forsiran tier, pa adaptacija ne mijenja memoriju) radi 10 navigacija zagrijavanja, pa 50 brojanih navigacija Home ↔ Contact (uzorak svakih 10) i `FX_MEMORY_IDLE_MS` mirovanja na Home (default 10 min, uzorak svake minute). **GPU:** init skripta omota WebGL2 pozive koji prave, dimenzionišu i brišu objekte i vodi broj živih buffera, tekstura, renderbuffera, framebuffera, programa, shadera i VAO-a te procjenu bajtova (`bufferData`, `texImage2D`/`texStorage2D` nivo 0, `renderbufferStorage`); drawing buffer canvasa nije u tome. **JS:** `Runtime.getHeapUsage` poslije dva GC-a (CDP). Test pada ako heap ili GPU bajtovi porastu > 10 % od uzorka nakon zagrijavanja, ako broj neke vrste objekata poraste > 10 % (najmanje +1) ili ako petlja tokom mirovanja ne crta. Playwright u Chromiumu drži uključen DevTools mrežni agent, koji čuva svaki preuzeti resurs (parsiran `contact.css` po posjeti), pa je heap gornja granica: isti tok preko golog CDP-a je ~1,8 MB niži i raste manje. Izvještaj ide u konzolu i kao JSON prilog testa.

---

### 7.7 Oblici podstranica (P5.UP.15–16, [ADR-031](docs/adr/031-page-shapes.md))
Čestice pored naslova crtaju temu stranice. Ko nema oblik, nema ni čestica u mirovanju (FAQ, Lab, pravne stranice, detalj usluge).

| Stranica | Oblik | Šta crta |
|---|---|---|
| Work | `windows` | prozori aplikacije i telefon |
| About | `head` | sken lica (§7.4) |
| Services | `layers` | tri sloja: ekran, logika, baza |
| Process | `path` | putanja kroz 6 tačaka |
| Estimate | `bars` | stupci koji rastu |
| Contact | `calendar` | kalendar s jednim označenim danom |
| Case study | `logo` | logo klijenta iz kolekcije `clients` |

- **Ugovor:** `<PageShape shape="…" class="…" />` (`src/components/layout/PageShape.astro`) je `aria-hidden` okvir s `data-fx-shape`. Stranica mu daje samo mjesto i veličinu, i to tako da ne prelazi preko teksta. `head` je ujedno i sidro lica (`data-fx-face`, §7.4). Imena su u `src/fx/shapes/anchor.ts` (`PAGE_SHAPES`); redni broj je `uFrom` u shaderu. `vortex` je samo za `/_dev/shield`.
- **Kretanje:** `src/fx/shapes/page-shape.ts` (čiste funkcije) daje `uScatter`: 1 = prašina, 0 = složeno. Složi se za 1,6 s, a skrol ga raspe do 80 % puta na kojem okvir izađe s ekrana. Stranica otvorena niže od vrha ne pokaže oblik dok se ne vrati gore.
- **Crtanje:** `src/fx/shaders/page-shapes.glsl` (`pageShape()`, `scatterGrain()`) se spaja s `home-orbit.glsl`. Crteži (prozori, slojevi, stupci, kalendar) su podaci (`Mark` u `Sketch`), a ivica se računa jednom, zbog kompilacije. Mali crtež i mali logo se potamne, da ne izgore na telefonu.
- **Logo:** `src/fx/shapes/logo.ts` čita `<img>` iz okvira preko 2D canvasa, rasporedi tačke po svjetlini i providnosti i spremi ih u teksturu 128 × 128 koju čita vertex shader. Dok logo nije pročitan, čestice čekaju u mraku. Novi klijent ne traži izmjenu shadera: dovoljan je logo u kolekciji `clients`.
- **Putanja** ima dva položaja: ispod 64rem je uspravna, pored koraka (`path-tall`), a od 64rem je pored naslova (`path-wide`).
- **Uvod s oblikom** na Work, Services, Estimate i Contact dijeli `src/components/layout/ShapeIntro.astro`; stranica mu daje samo mjere.
- **Dva programa** u `vortex/particles.ts`: `home` i `page` (`PAGE_SHAPE`), isti uniformi. `use()` prebaci tek kad je program spreman, `prepare()` spremi drugi 5 s nakon starta. Dok se čeka, čestica nema.
- **Mirovanje:** kad je intenzitet 0, simulacija ne računa, scena se obriše jednom, a adaptivni kvalitet ne mjeri (`idle`).
- **`low` tier:** `uCalm` = 1: bez njihanja i miša, vrijeme na 35 %, čestice se gase umjesto da odlete.
- **Mirne slike:** `<oblik>-poster.avif` (8–30 KB) u `::before` okvira, a na case studyju sam logo. Na telefonu se crteži posvijetle. Snimanje: `node scripts/fx/capture-shape.ts <slika> <folder>` (imena su u `STILLS`).
- Testovi: `tests/unit/fx/page-shape.test.ts`, `tests/unit/fx/page-logo.test.ts`, `tests/e2e/fx-page-shapes.spec.ts` (okvir i tekst svugdje, crtanje i kontrast samo uz pravi GPU), `tests/e2e/fx-poster.spec.ts` (mirne slike).

## 8. Animacije i interakcije

- **Biblioteke:** GSAP core + ScrollTrigger + SplitText + Flip, Lenis. Sve se importuje lijeno po stranici gdje treba.
- **Lifecycle:** svaka skripta koristi `onPage(init)` iz `src/lib/lifecycle.ts`. Taj helper zove `init` na `astro:page-load` i automatski poziva vraćeni cleanup na `astro:before-swap` (ScrollTrigger `kill`, `gsap.context().revert()`, uklanjanje listenera).
- **Implementacija (P1.LAY.08):** `onPage(init, { target?, onError? })` u `src/lib/lifecycle.ts` vraća `dispose` funkciju. `init` se zove na svaki `astro:page-load`, a vraćeni cleanup na `astro:before-swap`; svaki cleanup se izvršava tačno jednom. Page-load bez prethodnog swapa prvo očisti staru stranicu, pa se listeneri ne slažu jedni na druge. Greška u `init` ili cleanupu ide kroz `reportError` i ne zaustavlja ostale `onPage` handlere. Poziva se jednom, sinhrono, iz skripte stranice (Astro izvršava modul jednom po posjeti); `init` se zove i na stranicama bez tvojih elemenata, pa elemente traži unutar `init` i izlazi rano. Kod koji se učita lijeno nakon prvog `astro:page-load` sam pokreće prvi `init`. Dokaz: `tests/unit/lib/lifecycle.test.ts` i `tests/e2e/lifecycle.spec.ts` (dev stranica `/_dev/lifecycle/one|two` broji listenere na `window` i `document` kroz patchiran `addEventListener`, intervale i observere; nakon 50 navigacija brojevi su isti kao nakon prvog učitavanja, a u Chromiumu heap (nakon GC-a) raste manje od 3 MB; `?leak=1` namjerno preskače cleanup, pa drugi test dokazuje da brojač vidi curenje). WebKit baca `SecurityError` poslije 100 `history.replaceState()` poziva u 10 s, pa E2E u WebKitu (i iPhone projektu) čeka 350 ms između navigacija.
- **Scroll animacije (P1.HOME.11):** `src/lib/motion.ts` (ugovor i čista pravila) + `motion-controller.ts` (početni bundle, ~0,8 KB) + `motion-gsap.ts` (lijeni chunk, GSAP core + ScrollTrigger + SplitText, 47,8 KB gzip) + `src/components/layout/ScrollMotion.astro` (u BaseLayoutu, ne renderuje ništa); testovi `tests/unit/lib/motion.test.ts` i `tests/e2e/scroll-motion.spec.ts`.
  - **Ugovor su atributi**, sekcija ne zna za GSAP: `revealAttributes('fade' | 'stagger' | 'words')` daje `data-reveal` (element, direktna djeca jedno za drugim, naslov riječ po riječ kroz SplitText), a `scrollOutAttributes()` daje `data-scroll-out` (parallax dok sekcija odlazi, samo s mišem, §7.6; samo `transform`, nikad `opacity`, da tekst ima AA kontrast na svakoj poziciji skrola). Prazna vrijednost je `fade`, nepoznata znači bez animacije.
  - **Kad:** kontroler kroz `onPage()` na svakoj stranici provjeri `(prefers-reduced-motion: no-preference)` i postoji li ijedan atribut; tek tada importuje `motion-gsap` (ako se reduced motion isključi usred posjete, učita ga tada). Uz reduced motion GSAP se ne preuzima. Sve živi u jednom `gsap.matchMedia()` kontekstu, pa uključivanje reduced motiona usred posjete i `astro:before-swap` vraćaju svaki tween, ScrollTrigger i split jednim `revert()`.
  - **Ništa vidljivo se ne skriva:** početno stanje postavlja JS (`gsap.from`), samo za elemente čiji je vrh ispod prvog ekrana u trenutku pokretanja (`startsBelowFold()`), pa LCP naslov i sve što posjetilac već vidi ostaju netaknuti. Reveal kreće na `clamp(top 88%)` (`clamp` drži start u rasponu skrola, pa i element pri kraju kratke stranice dobija reveal), jednom (`once`), traje 0,32 s + najviše 0,08 s raspona (`REVEAL_MAX_S` 0,6 s, prd.md §6.5), a na kraju `clearProps` briše inline stilove i split naslov se vraća u običan tekst (`split.revert()`, bez `aria-label` zamjene). `data-reveal-state` je `pending` dok čeka i `done` poslije (za testove). Ako je vrh elementa pri startu već iznad 60 % visine ekrana (`isScrollJump()`: sidro, End, traka za skrol), `onEnter` odmah dovršava cijelu grupu; normalan skrol uvijek dobije cijelu animaciju. Reveal se odmah završi i kad element izađe iznad ekrana, kad skrol stane dok element tek viri ispod linije od 88 % (`scrollEnd`) i kad fokus ili miš dođe na njegov link ili dugme (P6.REF.26). Na `beforeprint` se svi reveali završe.
  - **Naslov leta (P1.FX.24):** dok je `data-flight="on"`, `flyTitle()` zamjenjuje običan reveal naslova „Work I have shipped“. Riječi izlaze iz dubine vremenski i jednokratno (najviše 0,6 s), a skrol u oba smjera (`scrub`) pomjera samo cijeli naslov, pa je on čitav gdje god posjetilac stane (P5.UP.02). Naslov ostaje jedan `h2`; kad se let ugasi, vraća se u običan tekst.
  - Prelaz stranica (P1.FX.14) skalira `<main>`; kad `data-fx-transition` nestane s `<html>`, poziva se `ScrollTrigger.refresh()`. `ignoreMobileResize` sprječava skok pri skrivanju trake adrese.
  - **Gdje je uključeno:** hero copy (`data-scroll-out`), footer CTA (naslov `words`, akcije `fade`), Contact (h2 `words`, kartice poziva i info `stagger`). Sekcije P1.HOME.04–10 samo dodaju atribut.
- **Ikone usluga koje se crtaju (P1.HOME.14):** `src/components/sections/service-icons.ts` (čista pravila) + `service-icons-controller.ts` (Web Animations API, bez biblioteke). Ikona se iscrta jednom kad lista uđe u ekran i ponovo kad se njen red otvori. HTML uvijek ima cijelu ikonu; potez skriva samo animacija, pa su bez JS-a i uz reduced motion ikone odmah cijele. `stroke-dashoffset` je izuzetak od AGENTS.md §6.3, samo za ovih šest ikona.
- **Reveal:** početno stanje se postavlja **u JS-u** (`gsap.set`), nikad u CSS-u. Bez JS-a je sve vidljivo. `SplitText` se poziva tek nakon `document.fonts.ready`, a linije se ponovo dijele na resize (debounce 200 ms).
- **Lenis (P1.LAY.10):** `src/lib/smooth-scroll.ts` (čista pravila, `LENIS_OPTIONS`) + `smooth-scroll-controller.ts` (početni bundle, ~1 KB) + `src/components/layout/SmoothScroll.astro` (u BaseLayoutu, ne renderuje ništa); `lenis` 1.3.30 (MIT, ~6,2 KB gzip) je lijeni chunk. Testovi: `tests/unit/lib/smooth-scroll.test.ts` i `tests/e2e/smooth-scroll.spec.ts` (dev stranica `/_dev/smooth-scroll/one|two`).
  - **Kad:** samo dok važi `(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)` (miš ili trackpad, bez reduced motion); promjena usred posjete uništava ili ponovo pravi instancu. Na touch uređajima i uz reduced motion chunk se ne preuzima. Ne zavisi od FX-a ni `?fx=`.
  - **Opcije:** `lerp 0.1`, `smoothWheel: true`, bez smooth touch (`syncTouch: false`), `autoRaf: true` (Lenis traži rAF samo dok klizi), `allowNestedScroll: true` (kutija koja se sama skroluje, npr. tijelo dijaloga, skroluje sebe), `anchors: false`.
  - **Jedna instanca po posjeti:** `window` i `<html>` preživljavaju navigaciju, pa se ništa ne gradi po stranici. Router sam postavlja poziciju (vrh, ili restauracija na Back) neposredno prije `astro:after-swap`; Lenis na `astro:before-preparation` prestaje klizati (`reset()`), a na `astro:after-swap` se resetuje i sinhronizuje (`reset()` + `resize()`), pa ne vuče stranicu prema starom cilju. To zamjenjuje raniji plan `scrollTo(0, { immediate: true })`, koji bi pregazio restauraciju na Back.
  - **Nativni skrol ostaje nativan:** Lenis zanemaruje nativni skrol dok klizi i sljedećim frameom bi vratio stranicu, zato se klizanje prekida (`reset()`) prije svega nativnog: tastera koji skroluju ili pomjeraju fokus (Space, Page Up/Down, Home/End, strelice gore/dolje, Tab, Enter) i Cmd/Ctrl+F/G (`keyInterruptsSmoothScroll()`), klika na `#anchor` iste stranice (`isInPageHashLink()`), `pointerdown` (i scrollbar) i `popstate`. Anchor linkovi skaču nativno (`anchors: false`), pa browser pomjera fokus (skip link, TOC).
  - **Zaključan skrol:** dok `<html>` ima `data-scroll-lock` (otvoren modal ili mobilni meni), Lenis je zaustavljen (`stop()`, MutationObserver), jer `overflow: hidden` ne sprečava skriptu da skroluje prozor; sadržaj dijaloga i dalje skroluje nativno.
  - **ScrollTrigger:** `onSmoothScroll()` iz kontrolera zove `ScrollTrigger.update` u istom frameu u kojem Lenis pomjeri stranicu (`motion-gsap.ts`); bez Lenisa ScrollTrigger sluša nativni `scroll`. GSAP ticker se ne koristi, da GSAP ne bi morao biti na svakoj stranici.
  - Dok Lenis klizi (`html.lenis-smooth`), iframeovi (YouTube, Turnstile) nemaju `pointer-events`, da točkić iznad njih ne prekine skrol.
- **Marquee:** čisti CSS (`@keyframes translateX`), duplirani set ima `aria-hidden="true"`, a `animation-play-state: paused` je na `:hover` i `:focus-within`.
- **Filter na Work (P1.WORK.02, §5.7):** GSAP Flip, najviše 500 ms, `aria-live="polite"` najavljuje broj rezultata ("Showing 2 web apps.").
- **Hover video:** `<video muted playsinline preload="none">`. `play()` se poziva samo na `pointerenter` (hover: hover), a `pause()` i reset na `pointerleave`.

---

## 9. API specifikacija

### 9.1 Zajedničko za sve `POST` endpointe
Redoslijed zaštite (`src/server/http.ts`):
1. Metoda mora biti `POST`, inače **405**. Na `OPTIONS` ide **204** bez CORS headera (same-origin only).
2. `Content-Type: application/json`, inače **415**.
3. `Origin` mora biti `https://lejliczijad.com` (ili preview origin u preview okruženju), inače **403**.
4. `Content-Length` ≤ 16 KB (i stvarno pročitano tijelo ≤ 16 KB, streaming limit), inače **413**.
5. `JSON.parse` u try/catch; greška daje **400** `invalid_json`. Odbijaju se ključevi `__proto__`, `constructor` i `prototype`.
6. Zod `.strict()` validacija, greška daje **422** sa `fields` (poruke po polju, bez eha ulaza).
7. Honeypot (`website` polje mora biti prazno) i `elapsedMs ≥ 3000`. Ako nije ispunjeno, vraća se **200** s lažnim uspjehom (tihi drop) i bilježi se u log.
8. Rate limit: binding `RL_FORMS` 5 zahtjeva/60 s po ključu `sha256(ip + endpoint)` → **429** + `Retry-After`. Dnevni limit 20/dan po IP-u ide preko KV-a (`RL_DAILY`, ističe u ponoć UTC).
9. Turnstile `siteverify` (POST `secret`, `response`, `remoteip`, `idempotency_key`). Provjerava se `success`, `hostname === lejliczijad.com` i `action` po endpointu. Greška daje **400** `captcha_failed`.
10. Poslovna logika → Resend. Na grešku Resenda: 1 retry nakon 500 ms, zatim **502** `delivery_failed`.

**Implementacija koraka 1–4 (P1.CONT.05):** `src/server/http.ts` (`guardMethod`, `guardContentType`, `guardOrigin`, `guardContentLength`, `readBody`, a `guardPost()` ih zove ovim redom i vraća tekst tijela ili prvu grešku), plus `json()` i `errorResponse()` s headerima iz ovog odjeljka. Ruta izvozi `ALL`, da svaka metoda stigne do guarda (405 s `Allow: POST, OPTIONS`; `OPTIONS` dobija prazan 204 bez CORS headera). Content-Type: samo `application/json`, opcionalno `charset=utf-8`; drugi charset ili parametar daje 415. Origin se poredi tačno (bez headera, `null`, `http://`, `www.` i sličan domen daju 403); `allowedOrigins()` u produkciji dozvoljava samo `site.url`, a u preview i dev buildu (`PUBLIC_DEPLOY_ENV`) i vlastiti origin Workera (`pr-<n>-…workers.dev`, localhost), jer se mijenja po PR-u. Veličina: deklarisan `Content-Length` > 16 KB daje 413 prije čitanja, a tijelo se čita kao stream i prekida čim pređe 16 KB (i bez `Content-Length`, chunked); bajtovi koji nisu UTF-8 daju 400 `invalid_json`. Uspješno poslan email daje 200 `{ ok: true }` (korak 10, P1.CONT.11, ispod). Testovi: `tests/api/contact.test.ts` (workerd).

**Implementacija koraka 5–6 (P1.CONT.06):** `parseJson()` i `validate()` u `src/server/http.ts`. `parseJson` kroz reviver `JSON.parse`-a vidi svaki ključ i daje 400 `invalid_json` za `__proto__`, `constructor` i `prototype` na bilo kojoj dubini (i za prazno ili nečitljivo tijelo). `validate(schema, value)` daje 422 `validation_failed` s `fields`: prva poruka po poznatom polju sheme; ključevi dolaze iz sheme, a poruke su njene vlastite, pa se ništa poslano ne vraća u odgovoru. Nepoznat ključ ili tijelo koje nije objekat daje 422 bez unosa u `fields`. Shema `src/server/schemas/contact.ts` (zod iz `astro/zod`, bez nove zavisnosti; dijeli je i forma iz P1.CONT.03) prije provjere dužine normalizuje tekst (`src/server/schemas/normalize.ts`):
- sva tekstualna polja: NFC, uklonjeni zero-width space, word joiner i BOM (ZWJ i ZWNJ ostaju zbog emojija i pisama kojima trebaju), trim;
- jednoredna polja (`name`, `company`, `email`): nizovi razmaka, tabova, NBSP i ideografskog razmaka postaju jedan razmak; odbija se svaki C0/C1 kontrolni znak (i CR i LF), U+2028/2029 i bidi kontrolni znakovi (U+202A–202E, U+2066–2069), pa CRLF nikad ne stiže do email headera;
- `message`: CRLF i CR postaju LF; dozvoljeni su TAB i LF, a ostali kontrolni i bidi znakovi se odbijaju. Markup (XSS payloadi) prolazi kao običan tekst, jer escapovanje radi šablon emaila (P1.CONT.09);
- `email`: lowercase i samo ASCII (zod email pattern), pa homoglyph adrese (npr. ćirilično "а") i IDN domene padaju; IDN se može upisati u punycode obliku;
- dužine se broje nakon normalizacije, u UTF-16 jedinicama (`string.length`, kao i brojač u formi); prazan `company` postaje `undefined`.

Odstupanje od prvobitne sheme iz §9.2 (Zijadova odluka 2026-11-29): `website` (honeypot) je `z.string().max(500)` umjesto `max(0)`. Uz `max(0)` bi popunjen honeypot pao već na koraku 6 (422 s `fields.website`), pa korak 7 (tihi lažni uspjeh) nikad ne bi radio, a bot bi saznao koje ga je polje odalo. Praznost honeypota provjerava korak 7 (P1.CONT.08). Testovi: `tests/unit/server/contact-schema.test.ts` i `tests/api/contact.test.ts`.

**Implementacija koraka 7–8 (P1.CONT.08):** `src/server/spam.ts` (`spamReason()`, `MIN_FILL_MS` 3000), `src/server/ratelimit.ts` (`checkRateLimit()`) i `src/server/log.ts` (`logEvent()`, JSON preko `console.warn`, jer su sve to sigurnosni događaji i lint dozvoljava samo `warn`/`error`). Redoslijed u `handleContact`: validacija → korak 7 → korak 8 → Turnstile, pa ni bot ni flood nikad ne troše siteverify poziv.
- **Korak 7:** popunjen honeypot `website` ili `elapsedMs < 3000` daju **200** `{ ok: true }` (isti odgovor kao uspjeh, bot ne saznaje šta ga je odalo) i log `spam_dropped` s razlogom, bez sadržaja polja.
- **Korak 8:** IP samo iz `CF-Connecting-IP` (`X-Forwarded-For` se ignoriše; bez headera svi dijele jedan ključ `unknown`). IP nikad ne ide nikud sirov: ključ je `hashIp()` = `sha256(ip + IP_HASH_SALT + YYYY-MM-DD)` (UTC). IPv6 se broji po /64 mreži, a ne po adresi (`rateLimitSubject()`, P3.SEC.11), jer jedan priključak ima cijelu /64. Prvo binding `RL_FORMS` (`limit({ key: "<endpoint>:<hash>" })`, 5 / 60 s) → **429** `rate_limited` + `Retry-After: 60`; zatim KV `RL_DAILY` (ključ `daily:<datum>:<hash>`, ističe u ponoć UTC, 20 / UTC dan po IP-u za sve forme) → **429** + `Retry-After` do ponoći UTC. Zahtjev odbijen minutnim limitom se ne broji u dnevni. KV nema atomični increment, pa paralelni zahtjevi mogu propustiti jedan-dva preko 20; minutni limit drži burstove. Log `rate_limited` nosi samo hash.
- **Greške:** binding ili `IP_HASH_SALT` koji fali je greška deploya i daje **503** `internal_error` (fail closed); binding koji baci grešku u runtimeu propušta zahtjev dalje (fail open, Turnstile i dalje štiti) uz log `rate_limit_error`.
- **Bindingi** u `cloudflare.config.ts`: rate limit `RL_FORMS` (`namespace` 1001 produkcija, 1002 preview; broj biramo sami, resurs se ne pravi). KV `RL_DAILY` (P1.CONT.14) ima odvojene namespaceove za produkciju i preview (ADR-016). Koriste ga `/api/contact` i `/api/lead`; ključ ističe u ponoć UTC (najmanje 60 s, najkraći TTL koji KV prima). Ruta ih čita preko `import { env } from 'cloudflare:workers'` (tip je `unknown` u `src/env.d.ts`, sužava se guardovima `isRateLimiter`/`isCounterStore`). API testovi koriste iste bindinge kroz miniflare (`vitest.config.ts`), pa "šesti zahtjev u minuti dobija 429" provjerava pravi simulator. Testovi: `tests/unit/server/ratelimit.test.ts` i `tests/api/contact.test.ts`.

**Implementacija koraka 9 (P1.CONT.07):** `verifyTurnstile()` u `src/server/turnstile.ts` (provjereno u Cloudflare dokumentaciji 2026-12-08). POST `application/x-www-form-urlencoded` na `https://challenges.cloudflare.com/turnstile/v0/siteverify` sa `secret`, `response`, `remoteip` (samo iz `CF-Connecting-IP`; bez headera se ne šalje) i `idempotency_key` (UUID po zahtjevu). Timeout 5 s; najviše 2 pokušaja, drugi samo za `internal-error`, mrežnu grešku ili ne-JSON odgovor, s istim ključem. Fail closed: prolazi samo `success === true` + `hostname` iz liste hostova dozvoljenih origina (`allowedOrigins`) + `action === 'contact'` (`CONTACT_ACTION`). Odbijen, istekao ili ponovljen token, tuđi hostname ili action daju **400** `captcha_failed`; nedostupan siteverify, prazan ili nevažeći secret daju **503** `internal_error` ("Please email me directly"), jer posjetilac to ne može popraviti. Cloudflare test secreti (`[123]x0…0AA`) vraćaju hostname `example.com` bez actiona, pa se van produkcije prihvataju bez te dvije provjere, a u produkciji se odbijaju kao greška konfiguracije. Ruta čita secret preko `envString()` (§9.7); ako fali, odgovor je 503. Lokalno Worker dobija iz `.dev.vars` samo secrete deklarisane u `cloudflare.config.ts` (`LOCAL_SECRETS`). Koraci 7–8 (P1.CONT.08) idu prije ovog koraka. Testovi: `tests/unit/server/turnstile.test.ts` i `tests/api/contact.test.ts` (stub siteverify, bez mreže).

**Implementacija koraka 10 (P1.CONT.11):** `sendEmail()` u `src/server/email/send.ts` (provjereno u Resend dokumentaciji 2026-12-09), bez SDK-a. `POST https://api.resend.com/emails` s `Authorization: Bearer <RESEND_API_KEY>`, `Content-Type: application/json`, `User-Agent` (Resend bez njega vraća 403) i `Idempotency-Key` (UUID, isti za oba pokušaja, pa retry poslije izgubljenog odgovora ne šalje email dvaput). Tijelo: `from` (`MAIL_FROM`), `to` (`[CONTACT_TO]`), `subject`, `html`, `text` i `reply_to` samo kad ga šablon da (`safeReplyTo`). Timeout 8 s po pokušaju; najviše 2 pokušaja sa 500 ms pauze, drugi samo za mrežnu grešku, timeout, 2xx bez `id`, 409 `concurrent_idempotent_requests`, 429 `rate_limit_exceeded` i 5xx. Trajne greške (401/403 ključ ili domena, 422, 409 `invalid_idempotent_request`, 429 `daily_quota_exceeded`/`monthly_quota_exceeded`) se ne ponavljaju. Uspjeh je samo 2xx s `id`. U `handleContact` neuspjelo slanje daje **502** `delivery_failed` ("Your message could not be sent. Please email me directly."), a ključ, pošiljalac ili primalac koji fali **503** `internal_error` bez poziva Resenda. Log `email_failed` nosi samo endpoint, šablon, razlog, HTTP status i Resendov `name` greške (nikad adresu, ime, poruku ni token). Ruta čita `RESEND_API_KEY`, `MAIL_FROM` i `CONTACT_TO` preko `envString()`. Auto-reply klijentu je P1.CONT.10. Testovi: `tests/unit/server/send.test.ts` i `tests/api/contact.test.ts` (stub Resenda, bez mreže).

**IP adresa** se uzima samo iz `request.headers.get('CF-Connecting-IP')`. `X-Forwarded-For` se ignoriše (sprječava spoofing).
**Odgovori:**
```json
{ "ok": true }
{ "ok": false, "error": { "code": "validation_failed", "message": "Please check the highlighted fields.", "fields": { "email": "Enter a valid email address." } } }
```
Kodovi: `invalid_json`, `validation_failed`, `captcha_failed`, `rate_limited`, `delivery_failed`, `forbidden`, `unsupported_media_type`, `payload_too_large`, `method_not_allowed`, `internal_error`. Poruke ne otkrivaju interne detalje.
**Headeri odgovora:** `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.

### 9.2 `POST /api/contact`
```ts
ContactInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  company: z.string().trim().max(120).optional(),
  projectType: z.enum(['web-app','website','promo-video','educational-video','seo','ai','other']),
  budget: z.enum(['<5k','5-10k','10-25k','25-50k','50k+','not-sure']),
  timeline: z.enum(['asap','1-3-months','3-6-months','flexible']).optional(),
  message: z.string().trim().min(20).max(5000),
  consent: z.literal(true),
  website: z.string().max(500),        // honeypot; must be empty, checked in step 7 (P1.CONT.06)
  elapsedMs: z.number().int().min(0).max(86_400_000),
  turnstileToken: z.string().min(1).max(2048),
}).strict()
```
Efekti: email Zijadu (`to: CONTACT_TO`, `reply_to: email`) + auto-reply klijentu. Turnstile `action: 'contact'`.

### 9.3 `POST /api/estimate`
Ulaz: `EstimateInput` (tip, obim, funkcionalnosti, rok; sve enumi i ograničeni brojevi). Server računa `estimate(input, pricing)` iz `src/lib/estimate.ts` s cjenovnikom iz tajne `ESTIMATE_PRICING` (§11.3) i odmah vraća rezultat ([ADR-028](docs/adr/028-estimate-two-endpoints.md)):
```json
{ "ok": true, "estimate": { "kind": "range", "priceLow": 4500, "priceHigh": 7000, "weeksLow": 4, "weeksHigh": 7 } }
{ "ok": true, "estimate": { "kind": "scope", "priceFrom": 9999 } }
```
**Implementacija (P2.EST.09):** `handleEstimate()` u `src/server/estimate.ts`, ruta `src/pages/api/estimate.ts`.
- **Redoslijed:** koraci 1–6 iz §9.1 (tijelo najviše 2 KB) → `RL_ESTIMATE` (10/60 s, ključ `estimate:<hashIp>`, `namespace` 1007 produkcija, 1008 preview) → cjenovnik → izračun. Bez koraka 7 i 9 i bez dnevnog brojača, jer ruta ne prima lične podatke, ništa ne šalje i ništa ne čuva.
- **Izračun klijenta se ne prima:** shema je strict, pa tijelo s cijenom, satnicom ili gotovom procjenom dobija 422, bez `fields`.
- **Satnica ne izlazi:** odgovor sadrži samo zaokružen raspon. Prazan ili neispravan cjenovnik daje **503** i log `misconfigured` (`step: 'pricing'`), bez ijedne brojke; binding ili `IP_HASH_SALT` koji fali daje 503 (`step: 'rate_limit'`).
- **Lokalno:** `.dev.vars.example` ima izmišljen cjenovnik. Preview treba i `ESTIMATE_PRICING` i `IP_HASH_SALT` ([secrets-rotation.md §4.8](docs/security/secrets-rotation.md)).
- Testovi: `tests/api/estimate.test.ts` (pravi `RL_ESTIMATE`), `tests/api/estimate-route.test.ts`; izmišljeni cjenovnik je `tests/fixtures/pricing.ts`.

**Slanje emailom (P2.EST.10):** poseban `POST /api/estimate/email`. Ulaz: `name`, `email`, `consent`, `website`, `elapsedMs`, `turnstileToken` i `answers` (isti `EstimateInput` kao gore). `handleEstimateEmail()` u `src/server/estimate-email.ts`, ruta `src/pages/api/estimate/email.ts`, shema `src/server/schemas/estimate-email.ts`.
- **Zaštita:** svi koraci iz §9.1 kroz `checkForm()`, Turnstile `action: 'estimate'`, limiti formi (`RL_FORMS` i `RL_DAILY`), a ne `RL_ESTIMATE`. U logovima i ključevima limita ruta se zove `estimate-email`.
- **Cijena se ne prima:** server je ponovo računa iz odgovora, a tijelo s cijenom dobija 422. Tako niko ne može s naše domene poslati izmišljenu ponudu. Neispravan `answers` dobija jednu fiksnu poruku, bez imena poslanih polja.
- **Emailovi:** `estimate-client` posjetiocu, pa tek kad je prihvaćen `estimate-notify` na `CONTACT_TO` kroz `waitUntil`. Ako obavijest ne uspije, loguje se `email_failed`, a posjetilac i dalje dobija `ok`.
- **Greške:** cjenovnik ili konfiguracija koja fali daje 503, a Resend koji ne radi 502. Log nema ni ime, ni adresu, ni cijenu.
- Testovi: `tests/api/estimate-email.test.ts`, `tests/api/estimate-email-route.test.ts`, `tests/unit/server/email/estimate-emails.test.ts`.

### 9.4 `POST /api/lead`
Ulaz: `name`, `email`, `consent`, `website`, `elapsedMs`, `turnstileToken`. Izlaz: email s linkom `https://lejliczijad.com/api/guide/download?token=…` + obavijest Zijadu. Turnstile `action: 'lead'`.

**Implementacija (P2.LEAD.04):** `handleLead()` u `src/server/lead.ts`, ruta `src/pages/api/lead.ts`. Koraci 1–9 iz §9.1 su u `checkForm()` (`src/server/form-checks.ts`), istim redom kao u `handleContact`, koji još ima vlastitu kopiju tih koraka. Shema `src/server/schemas/lead.ts` je `contactSchema.pick(…)`, pa oba endpointa isto normalizuju i odbijaju nepoznate ključeve. Zatim `createGuideToken()` potpisuje link (§9.5), a `lead-guide` ide samo na adresu posjetioca. Link se ne vraća u odgovoru i ne loguje.
- **Fail closed:** dok `GUIDES` bucket nije vezan (uključivanje: §9.5) ili `LEAD_TOKEN_SECRET` fali ili je kraći od 44 znaka, odgovor je **503** `internal_error`, log `misconfigured` s `step: 'guide_link'`, i ništa se ne šalje. Zato ruta može biti u produkciji prije nego što link radi.
- **Obavijest (P2.LEAD.06):** tek kad je `lead-guide` prihvaćen, `lead-notify` (`templates/lead-notify.ts`: ime, email, vrijeme; `Reply-To` je posjetiočeva adresa, bez linka) ide na `CONTACT_TO` kroz `waitUntil`. Ako ne uspije, loguje se `email_failed` (`template: 'lead-notify'`), a posjetilac i dalje dobija `ok`.
- **Dnevni limit:** isti brojač `RL_DAILY` kao kontakt forma (P1.CONT.14).
- Testovi: `tests/api/lead.test.ts`, `tests/api/lead-route.test.ts`, `tests/unit/server/guide-token.test.ts`, `tests/unit/server/email/lead-guide.test.ts`, `tests/unit/server/email/lead-notify.test.ts`.

**Stranica (P2.LEAD.03):** `src/pages/guide/web-app-cost.astro`. Link u footeru, blok na blogu i dio u Privacy Policyju pojavljuju se po tome što fajl postoji. Forma: `GuideForm.astro`, `guide-form.ts`, `guide-form-controller.ts` (Turnstile `action: 'lead'`, zajednički DOM helperi u `components/forms/form-dom.ts`). `?expired=1` prikazuje obavijest o isteklom linku. Slike u `src/assets/images/guide/` su stranice 1, 3 i 5 tamnog PDF-a. Provjera poslije deploya: [docs/qa/p2-lead-publish.md](docs/qa/p2-lead-publish.md).

### 9.5 `GET /api/guide/download?token=`
- Token: `base64url(JSON{ v:1, e: sha256(email)[0..16], exp: unix }) + "." + base64url(HMAC-SHA256(LEAD_TOKEN_SECRET, payload))`.
  - **Izdavanje (P2.LEAD.04):** `src/server/guide-token.ts`. Potpisuje se base64url tekst prvog dijela (ne JSON), pa se potpis provjerava prije parsiranja. `e` je prvih 16 hex znakova `sha256(email)`, `exp` je u sekundama, ključ su UTF-8 bajtovi tajne, base64url je bez `=`. Provjera je `verifyGuideToken()` u istom fajlu.
- Provjera: format, potpis (`crypto.subtle.verify` je constant-time), `exp > now`, a `exp - now` ≤ 7 dana.
- Uspjeh: stream iz R2 (`GUIDES` bucket, ključ hardkodiran, **nikad iz parametra**), `Content-Disposition: attachment; filename="web-app-cost-guide-2027.pdf"`, `Cache-Control: private, no-store`.
- **PDF (P2.LEAD.02):** `pnpm pdf:guide` (`scripts/pdf/guide.ts`) čita odobreni tekst iz privatnog repoa (`content/intake/guide/web-app-cost-2027.md`) i preko Playwright Chromiuma piše dvije A4 verzije u `.output/guide/` (van gita): tamnu `web-app-cost-guide-2027.pdf` i svijetlu za štampu `web-app-cost-guide-2027-print.pdf`. Boje i fontovi su iz `tokens.css`; svijetla paleta je `PRINT_COLORS` u `guide-html.ts` (AA provjerava test). Skripta pada ako tekst nije odobren, font se ne učita ili sadržaj ne stane na svoju stranicu. PDF nikad ne ide u `public/`, `dist/` ni git: `.gitignore` ga preskače, a `check:dist-leaks` ruši build koji ga sadrži.
- Greška: redirect 303 na `/guide/web-app-cost?expired=1`.
- Rate limit: 10/60 s po IP-u.
- **Implementacija (P2.LEAD.05):** `handleGuideDownload()` u `src/server/guide-download.ts`, ruta `src/pages/api/guide/download.ts`. Redoslijed: metoda (`GET` i `HEAD`, ostalo 405) → rate limit (`RL_DOWNLOAD`, broji i loše tokene; dnevni brojač formi se ne troši) → tajna i bucket → token → R2. Token se odbija bez razloga: format (≤ 128 + 43 znaka), potpis, pa tek onda parsiranje i `v`, `e`, `exp`.
  - **Naša greška nije istekao link:** kad fali binding, tajna ili sam PDF u bucketu, odgovor je **503** `internal_error` i log `misconfigured` (`step`: `rate_limit`, `guide_link` ili `guide_file`), a ne redirect.
  - **Logovi:** kod ne loguje token ni URL. Cloudflareov invocation log sadrži URL zahtjeva, zato je u `cloudflare.config.ts` uključen `observability.redactQueryString`. Svi odgovori rute imaju `Referrer-Policy: no-referrer`.
  - **Bucket:** `GUIDES` je privatni R2 bucket `lejliczijad-guides`, vezan u `cloudflare.config.ts` samo za produkciju; tim bindingom `/api/lead` šalje emailove. Pravi ga Zijad, a u njemu je tamna verzija pod ključem `web-app-cost-guide-2027.pdf`. Bucket mora postojati prije deploya. Preview ostaje bez bucketa i vraća 503.
  - Testovi: `tests/api/guide-download.test.ts` (pravi lokalni R2 i `RL_DOWNLOAD`), `tests/api/guide-download-route.test.ts`, `tests/unit/server/guide-token.test.ts`.

### 9.6 `POST /api/csp-report` i `GET /api/health`
- `csp-report`: prihvata `application/csp-report` i `application/reports+json`, tijelo ≤ 8 KB, rate limit 30/60 s, samo `console.log` (Workers Logs) bez IP-a. Odgovor 204.
  - **Implementacija (P3.SEC.03):** `src/server/csp-report.ts` (`handleCspReport()`), ruta `src/pages/api/csp-report.ts`. Redoslijed: metoda (405, `OPTIONS` 204 bez CORS-a) → media type (415) → deklarisana veličina (413) → rate limit → čitanje tijela kao stream do 8 KB (413) → `parseJson` (400, i za `__proto__`) → shema → log → **204** bez tijela. Rate limit je prije čitanja tijela, da flood košta što manje. `Origin` se ne provjerava (browser ga kod izvještaja ne šalje pouzdano), a ništa se ne vraća ni ne šalje dalje.
  - **Formati:** `application/reports+json` je niz izvještaja (Reporting API, Chrome i Edge); loguje se najviše 10 po zahtjevu i samo `type: "csp-violation"`. `application/csp-report` dolazi u dva oblika: stari `{ "csp-report": { "document-uri": … } }` (Firefox) i jedan izvještaj u novom obliku `{ "type": "csp-violation", "body": { "documentURL": … } }` (WebKit, provjereno u P3.SEC.03). Sheme nisu `.strict()`: browseri dodaju polja kroz verzije, pa bi strict odbacio prave izvještaje; nepoznata polja se samo izbacuju.
  - **Log** (`csp_violation`, `console.warn` jer lint dozvoljava samo `warn`/`error`): `format`, `documentUrl`, `blockedUrl`, `directive`, `sourceFile`, `line`, `column`, `sample` (≤ 40 znakova, bez kontrolnih znakova), `disposition`. URL-ovi su svedeni na origin + path (query i fragment mogu nositi lične podatke), ostale sheme samo na ime sheme (`data`, `chrome-extension`). Ne loguju se `referrer`, `originalPolicy`, `user_agent` ni IP; IP postoji samo kao dnevni hash u `rate_limited` logu.
  - **Rate limit:** zaseban binding `RL_CSP` (30/60 s, `namespace_id` 1003 produkcija, 1004 preview), ključ `csp-report:<hashIp>`, pa izvještaji ne troše budžet forme. Binding ili `IP_HASH_SALT` koji fali daje **503** i ništa se ne loguje. Sol se čita direktno iz Worker `env` (`envString()`, §9.7).
- `health`: `{ ok: true, version: <git sha> }`, `Cache-Control: no-store`. Ne otkriva ništa drugo.

### 9.7 Env varijable i bindingi
| Ime | Tip | Gdje | Napomena |
|---|---|---|---|
| `PUBLIC_SITE_URL` | var | build | `https://lejliczijad.com` |
| `PUBLIC_DEPLOY_ENV` | var | build | `production` / `preview` / `development` |
| `PUBLIC_TURNSTILE_SITE_KEY` | var | build | javni ključ; obavezan (P1.CONT.04), u produkciji repo varijabla `TURNSTILE_SITE_KEY`, nikad testni ključ |
| `PUBLIC_UMAMI_WEBSITE_ID` | var | build | javni ID |
| `TURNSTILE_SECRET` | **secret** | Worker | `wrangler secret put` (uz `--name lejliczijad`) |
| `RESEND_API_KEY` | **secret** | Worker | ograničen na "sending access" za domenu |
| `LEAD_TOKEN_SECRET` | **secret** | Worker | 32+ nasumičnih bajta |
| `IP_HASH_SALT` | **secret** | Worker | za logove |
| `ESTIMATE_PRICING` | **secret** | Worker | cjenovnik kalkulatora kao JSON (§11.3, ADR-025) |
| `CONTACT_TO` | var | Worker | `support@lejliczijad.com` |
| `MAIL_FROM` | var | Worker | `Zijad Lejlić <support@lejliczijad.com>` |
| `RL_FORMS`, `RL_DOWNLOAD`, `RL_CSP`, `RL_ESTIMATE` | binding | Worker | Rate Limiting (`RL_CSP`: `/api/csp-report`, 30/60 s; `RL_ESTIMATE`: `/api/estimate`, 10/60 s) |
| `RL_DAILY` | KV | Worker | dnevni brojač |
| `GUIDES` | R2 | Worker | privatni bucket |

Lokalno: `.env` (build, `PUBLIC_*`) i `.dev.vars` (Worker runtime), oba u gitignoreu; šabloni su `.env.example` i `.dev.vars.example`. Turnstile test ključevi (provjereno 2026-11-25 u [Cloudflare docs](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)): sitekey `1x00000000000000000000AA` / secret `1x0000000000000000000000000000000AA` uvijek prolaze, `2x00000000000000000000AB` / `2x0000000000000000000000000000000AA` uvijek padaju.

**Shema (P1.ENV.07):** `env.schema` u `astro.config.ts` (`astro:env`). `PUBLIC_SITE_URL` i `PUBLIC_DEPLOY_ENV` su obavezni; build pada s `EnvInvalidVariables` porukom ako fale ili nisu ispravni. Validacija se okida kad se `astro:env/client` prvi put importuje, zato ga `src/lib/deploy-env.ts` importuje i koristi u svakoj stranici. `PUBLIC_TURNSTILE_SITE_KEY` je obavezan od P1.CONT.04 (testni ključ u produkciji ruši build, §6.3); `PUBLIC_UMAMI_WEBSITE_ID` je opcioni u shemi, ali produkcijski build bez važećeg ID-a (UUID) pada u `umamiScript()` (P1.ANL.02, §15). Worker varijable (`TURNSTILE_SECRET`, `RESEND_API_KEY`, `LEAD_TOKEN_SECRET`, `IP_HASH_SALT`, `ESTIMATE_PRICING`, `CONTACT_TO`, `MAIL_FROM`) su u shemi s `access: 'secret'` samo kao popis. **API rute ne importuju `astro:env/server`** (P1.QA.10): taj import validira sve secrete odjednom i baca grešku prije zaštita rute, pa bi jedan koji fali dao goli 500 bez JSON-a i headera. Rute ih čitaju iz `cloudflare:workers` `env` preko `envString()` (`src/server/env.ts`); vrijednost koja fali (ili `IP_HASH_SALT` kraći od 32 znaka) daje 503 `internal_error`.

### 9.8 `GET /media/<fajl>.mp4`
Vraća video iz `public/video/` s podrškom za `Range`, koju static assets nemaju, a Safari je traži ([ADR-029](docs/adr/029-self-hosted-video.md)). Kod: `src/server/media.ts` (`handleMedia()`, `parseRange()`), ruta `src/pages/media/[file].ts`; testovi `tests/api/media.test.ts`.
- **Metode:** `GET` i `HEAD`; ostale 405.
- **Ime fajla** mora odgovarati `VIDEO_FILE` iz `src/lib/video.ts` (kebab-case i `.mp4`), inače 404. Zato ruta ne može čitati ništa van `public/video/`.
- **Odgovori:** 200 (cijeli fajl), 206 (jedan opseg, i `bytes=-N`), 304 (`If-None-Match`), 416 (početak iza kraja fajla). Neispravan `Range` i više opsega odjednom se ignorišu, pa odgovor bude 200. `If-Range` s drugim ETagom daje cijeli fajl.
- **Keš:** `public, max-age=86400` i ETag, jer imena fajlova nemaju hash.
- **Adresa je drugačija od foldera** (`/media/`, a ne `/video/`), jer adapter zahtjev čija je adresa jednaka putanji fajla posluži kao statiku, prije rute.
- **Bez rate limita i tokena:** fajlovi su javni, ruta ne prima unos osim imena i ne čuva ništa.
- Titlovi (`.vtt`) idu direktno kao statika iz `/video/`.

---

## 10. Email

- **Slanje:** Resend, `from: "Zijad Lejlić <support@lejliczijad.com>"`. DKIM `resend._domainkey`, return-path na `send.lejliczijad.com` (zapise daje Resend, unose se u Cloudflare DNS).
- **Prijem:** Hostinger sanduče `support@`. MX zapisi ostaju na Hostingeru.
- **Šabloni** (`src/server/email/templates/*.ts`): čisti TS koji vraća `{ subject, html, text }`. **Svaka** dinamička vrijednost ide kroz `escapeHtml()`; URL-ovi se ne grade iz korisničkog unosa; `text` verzija je obavezna.
- **Subject** ne sadrži korisnički unos osim imena, koje je sanitizovano: uklanjaju se `\r`, `\n` i kontrolni znakovi, max 60 znakova. Ovo sprječava header injection.
- **Tipovi:** `contact-notify` (Zijadu), `contact-autoreply`, `estimate-client`, `estimate-notify`, `lead-guide`, `lead-notify`.
- **Dizajn:** tamni header s wordmarkom, svijetlo tijelo (bolja čitljivost u email klijentima), max-width 600 px, inline CSS, bez spoljnih fontova i trackinga.
- **Deliverability:** SPF, DKIM i DMARC usklađeni; test mail-tester.com ≥ 9/10 prije lansiranja.

**Implementacija (P1.CONT.09):** `src/server/email/escape.ts` + `src/server/email/templates/contact-notify.ts`; testovi u `tests/unit/server/email/contact-notify.test.ts`.
- `escapeHtml()` escapuje `& < > " '`; `escapeMultiline()` zatim pretvara prelome u `<br>`. Svaka vrijednost u HTML-u (i labele i fiksni tekst) ide kroz njih, a `text` dio nosi poruku doslovno.
- `headerText()` (subject): kontrolni znakovi (i CR/LF), U+2028/2029 i bidi kontrole postaju razmak, razmaci se skupljaju, najviše 60 znakova (`HEADER_TEXT_MAX`) bez sječenja emojija, a dugo ime dobija `…`.
- `safeReplyTo()`: jedna gola ASCII adresa (zod email, ≤ 254) bez razmaka, `,;<>"()` i `\`; inače `undefined` i email ide bez `Reply-To`. Ime posjetioca se nikad ne stavlja kao display name.
- `contactNotify(data, { receivedAt })` vraća `{ subject, html, text, replyTo? }`. Subject je `New project inquiry from <ime>`; to je jedini korisnički unos u headerima (tech.md ima prednost nad prd.md P1.CONT.09, koji kaže "bez korisničkog unosa u ostalim headerima"). `From` i `To` dodaje slanje (P1.CONT.11) iz Worker varijabli. Nijedan link se ne gradi iz unosa (email je tekst, ne `mailto:`). Labele opcija (`PROJECT_TYPE_LABELS`, `BUDGET_LABELS`, `TIMELINE_LABELS`) su u `src/server/schemas/contact.ts`, da ih dijeli forma (P1.CONT.03). IP se u emailu ne prikazuje.
- `/api/contact` ga šalje Zijadu kroz `sendEmail()` (P1.CONT.11, §9.1 korak 10).

**Implementacija (P1.CONT.10):** `src/server/email/templates/contact-autoreply.ts` (`contactAutoreply()`, copy u `AUTOREPLY_COPY`, linkovi u `AUTOREPLY_LINKS`) + zajedničke boje i font u `templates/brand.ts`; testovi u `tests/unit/server/email/contact-autoreply.test.ts` i `tests/api/contact.test.ts`.
- Šalje se tek kad je `contact-notify` prihvaćen, na adresu posjetioca samo ako prođe `safeReplyTo()`. From je `MAIL_FROM`, bez `Reply-To`, pa odgovor ide u `support@`.
- **Ne sadrži ništa što je posjetilac upisao** (ni ime, ni firmu, ni poruku): forma šalje email na adresu koju upisuje bilo ko, pa bi eho unosa omogućio slanje proizvoljnog teksta s naše domene trećoj osobi. Žrtva tuđeg unosa dobija samo fiksni tekst, najviše onoliko puta koliko dozvoli rate limit (§9.1 korak 8), i rečenicu da odgovori ako nije ona poslala poruku.
- Sadržaj: potvrda prijema i vrijeme odgovora (24 h radnim danima, isto kao na `/contact`), dugme za intro poziv (`site.cal.intro`), dugme za `/work`, potpis. Dugmad su tabele (Outlook ignoriše padding na `<a>`); boja linka je `#2350D9` (6,52:1 na bijeloj, jer `--color-accent` ima 3,72:1). Bez slika, skripti, trackinga i remote resursa; `text` dio nosi isti tekst.
- Ruta ga predaje `locals.cfContext.waitUntil()` (adapter `@astrojs/cloudflare`), pa forma ne čeka drugi email; bez Workera (testovi) se čeka. Neuspjeh se samo loguje (`email_failed`, `template: contact-autoreply`, bez PII), a posjetilac i dalje dobija 200, jer je poruka već stigla i ponovni pokušaj bi je poslao dvaput.

**Implementacija (P2.EST.10):** `templates/estimate-client.ts` i `templates/estimate-notify.ts`; zajednički okvir i tekst procjene su u `templates/estimate-content.ts`.
- Raspon, sedmice i "What's included" dolaze iz istih funkcija kao na stranici (`resultText()`, `estimateSummary()` u `estimator.ts`), pa email i stranica ne mogu reći različito.
- `estimate-client` ne sadrži ništa što je posjetilac upisao, ni ime: odgovori su samo enumi i ograničeni brojevi. Linkovi su fiksni (`/contact#project-consultation` i početna).
- `estimate-notify` nosi ime, email, raspon, izbor i vrijeme, uz `Reply-To` posjetioca.

---

## 11. Kalkulator procjene

> Status: **odobreno** (Zijad, 2026-12-26, P2.EST.01). Satnica, tabela sati, dodaci, množioci i pragovi su poslovni podaci i **nisu u ovom javnom repou** (P1.ENV.21). Nalaze se u privatnom `content/intake/pricing.md` (repo `lejliczijad-private`). Satnica se nikad ne prikazuje.

### 11.1 Ulazi
- **Tip projekta** (8 tipova iz [prd.md §7.9](prd.md#79-estimate-estimate-kalkulator)): osnovica u satima, `base_low` – `base_high`.
- **Obim:** dodatne stranice preko uključenih, broj videa (popust za seriju važi za sve videe u seriji), dodatne korisničke uloge.
- **Funkcionalnosti:** fiksni dodatak u satima (`feature_low` – `feature_high`) ili procenat osnovice (`pct_features`). Video tipovi nemaju funkcionalnosti. Web shop ne nudi dodatak za plaćanje, jer je već u osnovici (Zijad, 2026-12-28).
- **Rok:** Standard ili Fast-track (množilac cijene i trajanja).

### 11.2 Formula
```
H_low  = base_low  + scope_low  + Σ feature_low  + pct_features × base_low
H_high = base_high + scope_high + Σ feature_high + pct_features × base_high
mult   = fastTrack ? FAST_TRACK_PRICE_MULT : 1.0
price_low  = roundDown(H_low  × RATE_LOW  × mult, PRICE_STEP)
price_high = roundUp(H_high × RATE_HIGH × mult, PRICE_STEP)
price_low  = max(price_low, MIN_PRICE)
weeks_low  = ceil(H_low  / HOURS_PER_WEEK_MAX × (fastTrack ? FAST_TRACK_WEEKS_MULT : 1))
weeks_high = ceil(H_high / HOURS_PER_WEEK_MIN × (fastTrack ? FAST_TRACK_WEEKS_MULT : 1))
```
- Prikaz: `€4,500 – €7,000` (US format brojeva), `4–7 weeks`.
- Ako je `price_high > SCOPE_THRESHOLD` ili je tip "Complex web app": umjesto raspona se prikazuje "From €… — let's scope it together" + CTA za konsultaciju.
- Funkcija je čista i deterministička, s 100 % pokrivenosti testovima: granice, kombinacije, zaokruživanje i fast-track.

### 11.3 Gdje žive brojevi i kod (P2.EST.02, [ADR-025](docs/adr/025-estimate-pricing-secret.md))
Procjena se računa samo na serveru, a brojke su u Worker tajni `ESTIMATE_PRICING` (JSON). Klijent dobija samo rezultat.
- `src/data/pricing.ts`: tipovi projekata i funkcionalnosti, `EstimateInput`, `PricingConfig`, limiti unosa. Bez brojki iz cjenovnika.
- `src/lib/estimate.ts`: čista funkcija `estimate(input, pricing)`; vraća `{ kind: 'range', priceLow, priceHigh, weeksLow, weeksHigh }` ili `{ kind: 'scope', priceFrom }`.
- `src/server/schemas/estimate.ts`: `estimateInputSchema` (strict, po tipu projekta) i `parsePricingConfig()`, koji za praznu ili neispravnu tajnu vraća `null`.
- `tests/unit/lib/estimate-price-list.test.ts` (P5.UP.08): provjerava pravi cjenovnik iz `content/intake/pricing.json` (tipične kombinacije, gornja granica oko 2x donje). Bez tog fajla, pa i u CI-u, preskače se. U testu smiju stajati samo rezultati koje vidi posjetilac, nikad sati ni satnica. Pokrenuti ga prije svake promjene tajne.
- Ulaz: stranice samo za Business website i Website + CMS/blog, uloge samo za web aplikacije, pisanje sadržaja kao broj stranica teksta. Trajanje videa se ne unosi, jer je cijena po videu zadata tipom.

### 11.4 UI i stanje u URL-u (P2.EST.03–10, [ADR-027](docs/adr/027-estimate-astro-vanilla.md))
- **Fajlovi:** `src/components/sections/Estimator.astro` (koraci), `estimator.ts` (čista pravila: copy, koraci po tipu, čitanje i pisanje URL-a), `estimator-controller.ts` (ponašanje). Testovi: `tests/unit/components/estimator.test.ts`, `tests/e2e/estimate.spec.ts`.
- **Koraci:** `type`, `scope`, `features`, `timeline`, `result`. `stepsFor(type)` preskače korak bez pitanja: Landing page i Web shop nemaju `scope`, video tipovi nemaju `features`. Napredak ("Step 2 of 4") broji samo korake izabranog tipa.
- **URL:** `/estimate#type=web-app&roles=3&integrations=2&languages=1&copy=4&features=auth.payments&timeline=fast&step=features`. Pišu se samo odgovori koji važe za tip i razlikuju se od početne vrijednosti. Pri čitanju se nepoznato ignoriše, brojevi se svode na `ESTIMATE_LIMITS`, a link bez ispravnog tipa počinje od prvog koraka.
- **Historija:** odgovor mijenja postojeći unos (`replaceState`), a novi korak dodaje unos kroz `navigate()` iz `astro:transitions/client`, da nosi stanje routera. Nazad i Naprijed mijenjaju samo korak; odgovori dati u međuvremenu ostaju.
- **Pristupačnost:** nakon promjene koraka fokus ide na naslov koraka, čiji je opis napredak. Greška za tip stoji na `radiogroup` fieldsetu (`setGroupError()` u `form-dom.ts`).
- **Polja:** `scope` prikazuje jedno brojčano polje po tipu (`scopeField()`), `features` checkboxove iz `featuresFor(type)` i tri brojčana polja (`EXTRA_COUNTS`), a `timeline` Standard (početno) ili Fast-track. Tekstovi su u `*_OPTIONS` u `estimator.ts`.
- **Brojevi:** `readCount()` prima samo cijele brojeve unutar `ESTIMATE_LIMITS`. Ispravan broj se pamti dok se kuca, a u URL ide na `change`. Neispravan se prijavljuje tek na Continue: greška ispod polja i fokus na prvo neispravno. Povratak na korak vraća zadnji ispravan broj.
- **Rezultat (P2.EST.07):** korak `result` šalje odgovore na `/api/estimate` i prikazuje raspon i sedmice (ili "From €…"), "What's included", napomenu da ovo nije ponuda i CTA na `/contact#project-consultation`. Ispod dugmadi, samo na rezultatu, je `GuideTeaser` s linkom na vodič (P2.LEAD.07).
  - `estimateRequest()` uzima samo polja koja tip pita, jer `state.draft` pamti i odgovore date za drugi tip. "What's included" (`estimateSummary()`) nabraja samo ono što je posjetilac izabrao i ne obećava ništa više (Zijad, 2026-12-28).
  - Isti odgovori se ne šalju dvaput: Nazad pa Continue bez izmjene pokazuje već dobijeni rezultat. Napuštanje koraka prekida zahtjev; timeout je 15 s. Greška i 429 imaju svoju poruku i "Try again".
  - Rezultat se upisuje u `role="status"` koji je stalno u DOM-u, pa ga čitač ekrana najavi. Cijeli korak ima jednu FX podlogu, jer bi se podloge zbijenih redova preklapale.
- **"Email me this estimate" (P2.EST.10):** dugme na rezultatu otvara formu (`EstimateEmailForm.astro`, `estimate-email-form.ts`, `estimate-email-controller.ts`) s imenom, emailom i Privacy checkboxom. Forma je pored forme kalkulatora, jer se forme ne mogu ugnijezditi.
  - Zatvorena je dok je posjetilac ne otvori, pa sam rezultat ne učitava Turnstile (ADR-028).
  - `estimator-controller.ts` joj preko `update()` daje odgovore čiji je rezultat na stranici; dok se rezultat računa, poslije greške i na drugim koracima forme nema.
- **Bez JavaScripta (P2.EST.13):** umjesto forme stoji `<noscript>` rečenica s linkom na `/contact`, a `@media (scripting: none)` sklanja nevidljivu formu, da ne ostane prazan prostor.
- **Prije objave:** `ESTIMATE_PRICING` mora biti postavljen u produkciji, inače rezultat uvijek javlja grešku.
- **Objavljeno (P2.EST.14):** `src/pages/estimate.astro`. Link u footeru, Estimate dugmad, `llms.txt` i dijelovi u Privacy Policyju i Terms pojavljuju se po tome što fajl postoji. Provjera poslije deploya: [docs/qa/p2-est-14-publish.md](docs/qa/p2-est-14-publish.md).

---

## 12. SEO implementacija

### 12.1 Meta
- **Title:** `{Page title} — Zijad Lejlić` (≤ 60 znakova). Home: `Zijad Lejlić — Full-Stack Developer for Web Apps & Websites`. Case study: `{Project}: {Outcome short} — Case Study`.
- **Description:** 140–160 znakova, jedinstvena (CI provjera duplikata).
- **Canonical:** apsolutni URL bez trailing slasha i bez query stringa (osim gdje query mijenja sadržaj; filter na Work ima canonical `/work`).
- **OG/Twitter:** `og:type` (`website` / `article` / `profile`), `og:image` 1200×630 (generisan), `og:image:alt`, `twitter:card=summary_large_image`.
- **Robots:** produkcija `index,follow,max-image-preview:large`; 404, `/_dev`, `?expired=1` i `/api` dobijaju `noindex`.

**Implementacija (P1.LAY.02):** `src/components/layout/SEO.astro` renderira ono što vrati čista funkcija `buildSeoMeta()` (`src/lib/seo/meta.ts`, testovi u `tests/unit/lib/seo/meta.test.ts` i `tests/unit/layouts/base-layout.test.ts`); `BaseLayout` ga uključuje i prosljeđuje propse (`title`, `description`, `path`, `noindex`, `type`, `image`, `published`, `modified`, `tags`, `jsonLd`). Pravila:
- `path` je default `Astro.url.pathname`. Canonical (`canonicalUrl()`) uklanja query, fragment, završni slash i `index.html`/`.html`, jer uz `build.format: 'file'` Astro u buildu prijavljuje `/index.html` i `/about.html`.
- Robots: `ROBOTS_META` iz deploy okruženja, a `noindex` na stranici ga forsira na `noindex,nofollow`. Stranica s `noindex` dobija samo title, description i robots (bez canonicala, OG-a, Twittera i hreflanga); preview okruženje (noindex iz env-a) dobija sve tagove.
- OG: `og:type` (`website` | `article` | `profile`), `og:title`, `og:description`, `og:url` (= canonical), `og:site_name`, `og:locale` `en_US`; slika (`src` + obavezan `alt`, opcionalno `width`/`height` zajedno) daje `og:image*` i `twitter:image*`. Twitter kartica je `summary_large_image` sa slikom, inače `summary`. `article:*` polja su dozvoljena samo za `type: 'article'`, a nevažeći datum ruši build.
- hreflang i i18n (P1.SEO.07): vidi "i18n struktura" ispod. Stranica koja postoji samo na engleskom emituje samo `x-default`.
- JSON-LD: prop `jsonLd` prima `createGraph()` rezultat i ispisuje ga kroz `serializeJsonLd()` u jednom `<script type="application/ld+json">`.
- OG slika: stranica koja ne pošalje `image` dobija generisanu karticu (P1.SEO.03, ispod).

**i18n struktura (P1.SEO.07):** `src/lib/i18n.ts` je jedino mjesto koje zna koji jezici postoje (čist modul, bez `@/` importa jer ga uvozi i `astro.config.ts`; testovi u `tests/unit/lib/i18n.test.ts` i `tests/unit/lib/seo/meta.test.ts`).
- `DEFAULT_LOCALE = 'en'` bez URL prefiksa; ostali jezici dobijaju prefiks (`/de/work`, `/bs`). `LOCALE_META` drži `hreflang`, `og:locale` i naziv za `en`, `de` i `bs`; `ENABLED_LOCALES` je lista objavljenih jezika (`en` i `bs`). `astro.config.ts` iz nje puni Astro `i18n` (`prefixDefaultLocale: false`).
- `buildSeoMeta()` iz putanje izvodi jezik stranice (`splitLocale()`), pa `og:locale` i `<html lang>` (BaseLayout) prate jezik, a canonical je uvijek sama stranica. hreflang pravi `hreflangAlternates()`: s jednim jezikom samo `x-default` (na canonical), a od dva jezika naviše svaki jezik (uključujući tekući) plus `x-default` na default jezik. Stranica koja postoji samo u nekim jezicima šalje `locales` prop (BaseLayout i SEO ga prosljeđuju).
- **Bosanska verzija (P5.UP.25, [ADR-034](docs/adr/034-bosnian-version.md)):** `/bs`, `/bs/work`, `/bs/work/<slug>`, `/bs/services` i `/bs/contact`. Fajlovi u `src/pages/bs/` renderuju iste komponente kao engleske stranice; komponente uzimaju jezik iz putanje (`pageLocale(Astro.url.pathname)`, u browseru `documentLocale()`) i tekst kroz `inLocale(locale, EN, BS)`.
  - **Tekstovi:** `src/i18n/bs/*.ts` (tipizirani prema engleskim konstantama, pa tekst koji fali ruši typecheck); kratke labele stoje uz komponentu. Case study je `src/content/projects/<slug>/bs.mdx` (kolekcija `projectsBs`, samo prevodiva polja; ostalo dolazi iz engleskog unosa preko `translateProject()`), a dijagram `architecture.bs.svg`. Case study bez `bs.mdx` ruši build.
  - **Linkovi:** `TRANSLATED_PAGES` kaže koje stranice postoje na bosanskom. `localLink()` daje bosansku adresu, a za ostale englesku uz "(EN)" i `hreflang="en"`. `LanguageSwitch.astro` vodi na istu stranicu u drugom jeziku, a gdje je nema na početnu.
  - **Forma i server:** API i emailovi su isti za oba jezika; poruke servera na bosanski prevodi `contactMessageBs()` u browseru.
  - Mjeseci i množina su ispisani ručno, jer workerd nema bosanske `Intl` podatke. Testovi: `tests/unit/i18n/bosnian.test.ts` i `tests/e2e/bosnian.spec.ts`.
- **Novi jezik (npr. `de`):** dodati ga u `ENABLED_LOCALES`, staviti stranice u `src/pages/de/` i dodati prevode kao za `bs`.

**OG slike (P1.SEO.03):** `src/lib/seo/og.ts` (čista pravila) + `scripts/og/render.ts` (šablon, satori → SVG → resvg → PNG) + `scripts/og/generate.ts` (Astro integracija `ogImages()` u `astro.config.ts`); testovi u `tests/unit/lib/seo/og.test.ts`, `tests/unit/og/generate.test.ts` i `tests/unit/layouts/base-layout.test.ts`.
- **Putanja:** iz kanonskog URL-a, `/` → `/og/index.png`, `/contact` → `/og/contact.png`, `/work/avicena` → `/og/work/avicena.png` (`ogImagePath()`). `SEO.astro` je stavlja kao `og:image` (1200×630, `alt` "{naslov} · Zijad Lejlić, Full-Stack Developer") svakoj stranici koja nije `noindex` i ne šalje svoj `image`; Twitter kartica je tada `summary_large_image`.
- **Generisanje:** u `astro:build:done` integracija čita svaki HTML iz build izlaza i crta tačno onu sliku na koju pokazuje njegov `og:image` pod `/og/`, s `og:title` i `og:description` te stranice. HTML je jedini izvor istine, pa nijedna stranica ne može ostati bez slike, a nema ni slike bez stranice. Dvije stranice s istom putanjom slike ruše build. Slike postoje samo u buildu (lokalno, preview, produkcija); u `astro dev` URL vraća 404.
- **Šablon po tipu stranice** (`ogTemplate()` po putanji): `home` (`/`), `case-study` (`/work/<slug>`), `article` (`/blog/<slug>`), `page` (sve ostalo). Mijenjaju se labela iznad naslova (`Full-Stack Developer`, `Case study`, `Insights`) i gornji red (Home ne ponavlja ime, jer mu je ime naslov). Naslov je `og:title` bez " — Zijad Lejlić" (i bez " — Case Study" na case studyju), najviše 3 reda (manji font preko 34 znaka); opis najviše 2 reda.
- **Izgled** (smjer C): pozadina `--color-bg` s akcentnim sjajem desno, tanka mreža od 4 kolone, deterministički "disk" od ~1400 tačaka (~3 % akcentnih) kao SVG, Clash Display 600 za naslov i Satoshi 400/500 za tekst i labele. Boje su `OG_COLORS` (test ih drži jednakim `tokens.css`). Slika je ~175 KB PNG.
- **Fontovi:** satori ne čita WOFF2, pa renderer koristi originalne TTF fajlove iz istih Fontshare ZIP-ova (`scripts/fonts/fetch.ts`, van gita, [ADR-018](docs/adr/018-og-images-satori-resvg.md)); bez njih build pada s porukom `Run pnpm fonts`.

### 12.2 Strukturirani podaci (JSON-LD, jedan `@graph` po stranici)
| Stranica | Tipovi |
|---|---|
| Svaka | `WebSite` (`@id: /#website`), `Person` (`@id: /#person`), `BreadcrumbList` |
| Home | + `ProfessionalService` (`@id: /#service`; `areaServed`: DE, AT, CH, GB, IE, US, CA, SE, NO, DK, FI, NL, BE, LU; `founder → #person`) |
| About | + `ProfilePage` (`mainEntity → #person`), `VideoObject` (intro) |
| Case study | + `CreativeWork` ili `SoftwareApplication` (`creator → #person`), `VideoObject`, `Review` (ako ima testimonijal, vezan za CreativeWork, ne za samog sebe) |
| Usluga | + `Service` (`provider → #person`), `FAQPage` |
| Blog post | + `BlogPosting` (`author → #person`, `datePublished`, `dateModified`, `image`) |
| FAQ | + `FAQPage` |

**Implementacija (P1.SEO.05):** `src/lib/seo/schema.ts`, testovi u `tests/unit/lib/seo/schema.test.ts`. Čisti builderi vraćaju čvorove (`webSite`, `person`, `breadcrumbList`, `webPage`, `profilePage`, `professionalService`, `service`, `faqPage`, `blogPosting`, `creativeWork`, `videoObject`, `review`); `createGraph(nodes)` ih pakuje u jedan `@graph` i **ruši build** na duplikat `@id` i na `{ "@id" }` referencu koju nijedan čvor u grafu ne definiše (zato svaka stranica mora uključiti `webSite` i `person`). `serializeJsonLd()` escapuje `<`, `>`, `&`, U+2028/2029, pa tekst poput `</script>` ne može zatvoriti tag (tag se ispisuje bez `set:html` nad nepouzdanim podacima, vidi AGENTS.md §11).
- `@id` konvencija: site-wide `https://lejliczijad.com/#website|#person|#service`; po stranici `<apsolutni url>#webpage|#breadcrumb|#project|#post|#service|#faq|#review|#video-<id>` (`entityId(path, name)`). Putanje su kanonske: bez završnog slasha, upita i fragmenta; URL-ovi su samo `https`.
- `person` čita ime, titulu, email i `sameAs` iz `site.ts` (samo profili koji postoje). `knowsAbout` i opis dolaze od pozivaoca, ništa se ne izmišlja. `areaServed` je `AREA_SERVED` (ISO kodovi iz tabele iznad).
- `review` uvijek pokazuje na projekat (`itemReviewed`), nikad na sebe, a ocjena (1–5) je opcionalna. `videoObject` prima izvor: `youtubeId` (validira 11 znakova, gradi `youtube-nocookie.com` embed) ili `url` videa na sajtu (`contentUrl`); trajanje je iz sekundi.

**Provjera builda (P3.SEO.02):** `pnpm check:schema` (`scripts/checks/schema.ts`, testovi u `tests/unit/schema-check.test.ts`, u CI-u) čita JSON-LD svake stranice iz build izlaza; nalazi i otvorena Google pitanja: [docs/seo/schema-audit.md](docs/seo/schema-audit.md).

**Home (P1.HOME.12):** `src/lib/seo/home-graph.ts` (`homeGraph()`) vraća `WebSite` + `Person` + `ProfessionalService` u jednom `@graph`; `src/pages/index.astro` ga prosljeđuje BaseLayoutu kao `jsonLd`. Home nema `BreadcrumbList`. Opisi su `HOME_META.description`, `knowsAbout` je lista 6 usluga (`KNOWS_ABOUT`), a `image` na Person se dodaje kad stigne fotografija (P0.CNT.15). About (P1.ABOUT.07) koristi isti `KNOWS_ABOUT`, a `/work` (P2.WORK.06) dodaje `VideoObject` samo za videe bez projekta (ostali su na svom case studyju). Testovi: `tests/unit/lib/seo/home-graph.test.ts` i `tests/e2e/hero.spec.ts`.

> Napomena: Google ne prikazuje zvjezdice za "self-serving" recenzije (recenzije o sebi na vlastitom sajtu). `Review` markup ostaje semantički ispravan, ali se ne obećavaju zvjezdice u rezultatima pretrage.

### 12.3 Ostalo
- **Ikone (P1.SEO.04):** `src/lib/seo/icons.ts` (`ICON_LINKS`, `THEME_COLOR`, `buildManifest()`) drži sve vrijednosti; `Icons.astro` ih renderuje u `<head>` svake stranice (BaseLayout, i `noindex`), a `src/pages/site.webmanifest.ts` pravi manifest pri buildu. Slike u `public/` piše `pnpm favicons` (`scripts/favicon/mark.ts` crta znak, `generate.ts` rasterizuje resvg-om; izlaz je commitovan, pa običan build ne treba pokretati skriptu): `favicon.svg`, `favicon-32.png`, `favicon.ico` (PNG u ICO kontejneru), `apple-touch-icon.png` (180, ivica do ivice, jer iOS sam zaobljava), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (znak u sigurnoj zoni od 80 %). `theme-color` i `background_color` su `--color-bg`. Boje znaka i tema drži unit test jednakim `tokens.css`.
- Sitemap s `lastmod` iz `git log -1 --format=%cI <fajl>`; `changefreq` i `priority` se ne koriste.

**Implementacija (P1.SEO.01, P1.SEO.02):** `@astrojs/sitemap` 3.7.6 (devDependency, MIT, build-time, bez klijentskog JS-a) piše `sitemap-index.xml` i `sitemap-0.xml` u build izlazu; pravila su u `src/lib/seo/sitemap.ts`, a robots u `src/lib/seo/robots.ts` + `src/pages/robots.txt.ts` (prerenderovano).
- **Filter** (`isSitemapPage`): izbacuje `/404`, `/_dev/*`, `/api/*` i `/blog` dok nema objavljenog članka (tada je i `noindex`, P5.UP.14). Test prolazi kroz `src/pages` i ruši `pnpm check` ako stranica koja koristi `noindex` nije izuzeta iz sitemapa.
- **`lastmod`** (`serializeSitemapItem`): datum zadnjeg commita koji dira izvor stranice (`sourceCandidates()`: fajl stranice i, za sadržaj iz kolekcije, njen unos; layout i stilovi se namjerno ne računaju, jer to nije promjena sadržaja). Dobija se jednim `git log -1 --format=%cI -- <putanje>` pozivom i pretvara u UTC. U plitkom clonu (zadani CI checkout) `lastmod` se izostavlja, jer bi svaka stranica dobila datum zadnjeg commita; zato produkcijski deploy radi `fetch-depth: 0`.
- **robots.txt:** produkcija `Allow: /`, `Disallow: /api/` i `Sitemap: https://lejliczijad.com/sitemap-index.xml`; sve ostalo (`preview`, `development`) `Disallow: /` bez linka na sitemap. Sitemap se pravi u svakom buildu, ali ga robots linkuje samo u produkciji. `X-Robots-Tag: noindex` na `*.workers.dev` dodaje Cloudflare (P1.ENV.14), a `deploy.yml` provjerava i robots.txt (preview: `Disallow: /`, produkcija: link na sitemap i sitemap index).
- Ne radi se: `changefreq`, `priority`, zaseban sitemap po tipu, hreflang u sitemapu (dovoljne su oznake u `<head>`). Bing i IndexNow su P0.ACC.09 i P2.BLOG.09.
- RSS (`/rss.xml`) s punim sadržajem; `<link rel="alternate" type="application/rss+xml">` na svim stranicama.
- **Audit živog sajta (P3.SEO.01):** `pnpm check:seo [url]` (`scripts/checks/seo-audit.ts`, testovi u `tests/unit/seo-audit.test.ts`) crawla sajt od `/` i sitemapa i javlja statusne kodove, redirecte, canonical, duplikate, dubinu, orphan stranice i dužine meta teksta. Nije dio CI-a. Zadnji izvještaj: [docs/seo/audit.md](docs/seo/audit.md).

**Implementacija (P2.BLOG.03):** `src/pages/rss.xml.ts` + `src/lib/seo/rss.ts`; RSS 2.0 ručno pisan, bez paketa. Tijelo članka se renderuje s `experimental_AstroContainer`, a `@astrojs/mdx/server.js` se uvozi direktno (`loadRenderers` pada u prerender workeru jer modul nije u bundleu). Obični `<a>` umjesto `Link` komponente; `href` i `src` postaju apsolutni. Alternate link je u `SEO.astro`.
- `llms.txt`: kratak opis, glavne stranice, usluge i kontakt.

**Implementacija (P1.SEO.08):** `src/pages/llms.txt.ts` + `src/lib/seo/llms-txt.ts` i `src/pages/.well-known/security.txt.ts` + `src/lib/seo/security-txt.ts`; testovi u `tests/unit/lib/seo/well-known-txt.test.ts`. Oba su prerenderovana teksta (`text/plain; charset=utf-8`), pa se ne pojavljuju u sitemapu.
- `llms.txt` (llmstxt.org): H1 s imenom, blockquote s odobrenim Home meta opisom (`HOME_META`), usluge (`KNOWS_ABOUT`), stranice i kontakt (email i dva Cal.com linka iz `site.ts`). Stranica se lista samo ako njen route fajl postoji u `src/pages` (`import.meta.glob`, `pageExists()`), pa fajl nikad ne oglašava 404; dinamičke rute (`work/[slug]`) se ne listaju. Novu stranicu treba dodati u `PAGES`.
- `security.txt` (RFC 9116): `Contact` (mailto i GitHub private vulnerability reporting), `Expires` (vrijeme builda + 364 dana; svaki deploy ga obnavlja, pa sajt koji se mjesecima ne deploya mora dobiti deploy prije isteka), `Preferred-Languages: en`, `Canonical`. `Policy` se dodaje kad postoji politika objave ranjivosti; potpis (PGP) se ne koristi.
- IndexNow: ključ u `public/<key>.txt` i ping nakon produkcijskog deploya za izmijenjene URL-ove (GitHub Action).

**Implementacija (P2.BLOG.09):** `scripts/seo/indexnow.ts` u produkcijskom jobu `deploy.yml`: `snapshot` prije deploya sačuva živi sitemap, `ping` poslije smoke testa pošalje na `api.indexnow.org` samo nove, izmijenjene (`lastmod` iz gita) i uklonjene URL-ove. Ključ je javan i piše samo u `public/<ključ>.txt`. Oba koraka su `continue-on-error`: neuspio ping ne ruši deploy. Testovi u `tests/unit/indexnow.test.ts`.
- Hreflang: stranice koje postoje u oba jezika emituju `en`, `bs` i `x-default` (na engleski URL), ostale samo `x-default` (§12.1).
- Slike: opisni `alt` (bez "image of"), imena fajlova kebab-case i opisna, `width`/`height` uvijek postavljeni.
- Interni linkovi: svaki case study linkuje na ≥ 1 uslugu i obrnuto; svaki članak na ≥ 1 case study i ≥ 1 uslugu; nema siročadi stranica (CI skripta). Matrica i pravila: [docs/seo/internal-links.md](docs/seo/internal-links.md) (P2.SEO.04). `serviceLinks()` (`src/layouts/service.ts`) linkuje usluge u sažetku case studyja, a `articlesLinkingTo()` (`src/layouts/post.ts`) i `RelatedArticles.astro` prikazuju članke koji u tekstu linkuju na taj case study ili uslugu.
- Headingi: tačno jedan `h1`, bez preskakanja nivoa (CI skripta).

---

## 13. Sigurnost

### 13.1 Model prijetnji (sažetak; detalji u `docs/security/threat-model.md`)
| Prijetnja | Vektor | Kontrola |
|---|---|---|
| Spam i zloupotreba formi | Botovi, skripte | Turnstile, rate limit (edge + Worker), honeypot, minimalno vrijeme, WAF |
| XSS | Korisnički unos prikazan u emailu; MDX sadržaj | Escape u šablonima, nema `set:html` / `{@html}` s nepouzdanim podacima, strogi CSP, Trusted Types (gdje podržano) |
| Email header injection | `\r\n` u imenu ili emailu | Zod email, uklanjanje CRLF-a, korisnički unos se ne stavlja u headere osim validiranog `reply_to` |
| CSRF | Lažna forma s druge domene | Nema kolačića ni sesija; Origin provjera; Turnstile hostname provjera |
| SSRF / path traversal | Download endpoint | Ključ R2 objekta je hardkodiran; token je potpisan; nema korisničkih URL-ova |
| Token forgery i replay | Lead download link | HMAC-SHA256, istek 7 dana, constant-time verify |
| Supply chain | npm paketi | Pinovane verzije, lockfile, `pnpm audit`, Dependabot, minimalan broj zavisnosti, `pnpm` `onlyBuiltDependencies` |
| Curenje tajni | Commit `.env` | gitignore, gitleaks u CI-u i pre-commitu, tajne samo u Wrangleru i GitHub Secrets |
| Clickjacking | Iframe | `frame-ancestors 'none'` |
| Curenje informacija | Source mape, `/_dev`, stack trace | Bez source mapa u produkciji, `/_dev` se ne builda, generičke greške |
| DoS | Flood na `/api` | Cloudflare (DDoS, WAF), rate limit, limit veličine tijela, statični sajt bez Workera |
| Preuzimanje naloga | GitHub, Cloudflare, Resend, Hostinger | 2FA svuda, API tokeni s minimalnim pravima, rotacija |
| Email spoofing | Lažni emailovi s domene | SPF, DKIM, DMARC → `reject` |
| DNS hijack | Registrar | DNSSEC, 2FA na Hostingeru, registrar lock |

### 13.2 HTTP headeri (`public/_headers` za statiku; isti headeri iz Workera za `/api`)
```
/*
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  Content-Security-Policy: <vidi 13.3>
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(self), gyroscope=(self)
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-site
  X-DNS-Prefetch-Control: off
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
```
> **Keširanje (P3.PERF.04, `tests/e2e/cache-headers.spec.ts`):** `immutable` pravilo za `/_astro/*` pokriva sve hashirane assete, pa i `face.bin` (`/_astro/face.<hash>.bin`). HTML i fajlovi sa stalnim imenom nemaju svoje pravilo: Workers static assets im sam šalje `public, max-age=0, must-revalidate`. **Poznato ograničenje:** `_headers` ne bira po statusu, pa i 404 za nepostojeći `/_astro/` fajl dobija `immutable` (izmjereno lokalno, `astro preview`); popravka bi tražila Worker ispred svih asseta, što nije urađeno.
> HSTS `preload` se dodaje tek u P3.SEC.04. Do tada se koristi `max-age=31536000; includeSubDomains`.
> `interest-cohort` i `browsing-topics` su izbačeni iz `Permissions-Policy` (P3.SEC.01, 2026-12-15): Chrome ih više ne prepoznaje i za svaki upiše grešku u konzolu ("Unrecognized feature"), a zabrana nepostojeće funkcije ništa ne štiti.

### 13.3 Content-Security-Policy (P3.SEC.02, [ADR-020](docs/adr/020-csp-build-hashes.md))
```
default-src 'self';
script-src 'self' https://challenges.cloudflare.com https://cloud.umami.is https://static.cloudflareinsights.com 'sha256-<build hashevi>';
style-src 'self' 'sha256-<build hashevi>';
img-src 'self' data: blob:;
font-src 'self';
connect-src 'self' https://gateway.umami.is https://cloudflareinsights.com;
frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://app.cal.com https://cal.com;
media-src 'self';
worker-src 'self' blob:;
object-src 'none';
base-uri 'none';
form-action 'self';
frame-ancestors 'none';
manifest-src 'self';
style-src-attr 'unsafe-hashes' 'sha256-<hashevi statičnih style atributa>';
report-uri /api/csp-report;
report-to csp-endpoint;
```
- Izvor istine su `BASE_DIRECTIVES` u `scripts/security/csp.ts`. Integracija `cspHashes()` nakon builda hashira inline skripte, `<style>` elemente i statične `style` atribute svih stranica i upisuje **jednu** politiku (unija hasheva) u blok `/*` u `_headers` u build izlazu. `public/_headers` nema CSP. Astro `security.csp` se ne koristi: `<meta>` politika ne radi s ClientRouterom, `frame-ancestors` ni `report-to` (ADR-020).
- **Ne koristi se `'unsafe-inline'` ni za `script-src` ni za `style-src`.** Komponentne skripte i CSS se nikad ne inline-uju (`vite.build.assetsInlineLimit` za `.js`, `build.inlineStylesheets: 'never'`). Build pada na inline module skriptu (ClientRouter iza nje ubacuje `data:` skriptu), na inline event handler i na CSP liniju dužu od 2000 znakova (Cloudflare limit).
- Shiki ne ostavlja `style=""` atribute: `src/lib/shiki-classes.ts` ih u buildu pretvara u klase (boje su u `prose.css`), pa prolaze `html-validate` i CSP. Ostali statični `style=""` atributi bili bi dozvoljeni samo po hashu kroz `style-src-attr 'unsafe-hashes'`. Stilovi koje JS postavlja kroz CSSOM (`el.style.x`, GSAP) nisu pod CSP-om. Novi `style=""` u markupu je odstupanje od §13.4 i treba ADR.
- Odstupanja od polazne verzije: bez `app.cal.com` u `script-src` (Cal.com je samo iframe), bez `i.ytimg.com` (posteri su lokalni), bez `upgrade-insecure-requests` (HSTS + samo https/relativni URL-ovi; na `http://localhost` WebKit sve prebaci na https).
- zod u browseru radi s `jitless: true` (`src/server/schemas/contact.ts`), jer bi njegova `new Function` provjera bila prijavljena kao kršenje.
- Trusted Types (`require-trusted-types-for 'script'`) se **ne** uvode: ClientRouter (`parseFromString`, `innerHTML`, `insertAdjacentHTML`), GSAP SplitText (`innerHTML`) i učitavanje Turnstile skripte (`script.src`) koriste blokirane sinkove (provjereno u P3.SEC.02).
- **Izvještaji (P3.SEC.03):** uz politiku build piše i `Reporting-Endpoints: csp-endpoint="/api/csp-report"`. URL je relativan, pa i produkcija i svaki PR preview šalju svom Workeru. Browseri s Reporting API-jem koriste `report-to` i ignorišu `report-uri`; Firefox i Safari šalju samo na `report-uri`. Oba stižu na `/api/csp-report` (§9.6).
- `astro dev` nema CSP. Provjera: `pnpm build` + `pnpm preview`, `tests/e2e/csp.spec.ts` (sve stranice, puno učitavanje i router).

### 13.4 Pravila za kod (obavezno)
- Nikad `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function` ni `set:html` s podacima koji nisu statični sadržaj iz repoa.
- Svi spoljni linkovi: `rel="noopener noreferrer"` i `target="_blank"` samo uz vizuelnu oznaku.
- Nikad se ne loguju email, poruka, IP ni token. IP se loguje samo kao `sha256(ip + IP_HASH_SALT + YYYY-MM-DD)`, a i to samo za rate-limit događaje.
- Greške prema klijentu su generičke; detalji idu u Workers Logs bez PII. Neuhvaćen izuzetak u `/api/*` ruti hvata `withErrorBoundary()` (`src/server/errors.ts`): klijent dobija `500 internal_error`, a log samo `{ event: 'unhandled_error', endpoint, name }` s imenom klase greške, nikad `message` ni `stack` (mogu odjeknuti unos posjetioca). `tests/unit/server/errors.test.ts` ruši build ako se u `src/server` ili `src/pages/api` pojavi `console.*` van `log.ts` ili `.stack`.
- Nova treća strana = ažuriranje CSP-a + Privacy Policyja + §15 + ADR.

### 13.5 Plan pen testa (Faza 3)
1. **Automatski:** ZAP baseline (cijeli sajt), ZAP API scan s OpenAPI opisom `/api/*` na preview okruženju (Turnstile test ključ koji uvijek prolazi), nuclei (`-severity low,medium,high,critical`), testssl.sh, securityheaders, Observatory.
2. **Ručno** (checklista u `docs/security/pentest-report.md`):
   - XSS payloadi (polyglot, SVG, `javascript:`, unicode escapes) u svakom polju → provjera emaila u Gmailu i Outlooku, kao i svih odgovora API-ja.
   - CRLF u imenu i emailu; email s više `@`; IDN i homoglyph email; duga polja (granice + 1).
   - JSON: duplirani ključevi, `__proto__`, duboko ugniježđeni objekti, nizovi umjesto stringova, ogromni brojevi, `null`.
   - Content-Type zaobilaženje (`text/plain`, `multipart`), chunked tijelo preko limita.
   - Origin: odsutan, `null`, sličan domen (`lejliczijad.com.evil.com`).
   - Rate limit: rotacija `X-Forwarded-For` i `CF-Connecting-IP` headera iz klijenta (mora se ignorisati).
   - Turnstile: ponovna upotreba tokena, token s druge domene, prazan token.
   - Download token: izmijenjen payload, izmijenjen potpis, istekao, budući `exp` > 7 dana, `../` u parametrima.
   - Enumeracija: `/.env`, `/.git/`, `/_dev/ui`, `*.map`, `/content/intake/*`, `/wrangler.jsonc` moraju vratiti 404.
3. **Kriterij:** 0 High/Critical, 0 Medium bez dokumentovanog prihvatanja rizika od strane Zijada.

---

## 14. Performanse

`scripts/perf/fx-shaders.ts` u buildu uklanja jednolinijske komentare i prazne linije iz lokalnih `src/fx/shaders/*.glsl?raw` modula. Dev zadržava izvorne shadere. Mjerenja, ograničenja i komanda za `FX_PROFILE=1` su u [profilu P6.REF.22](docs/perf/p6-ref-22-webgl.md).

| Budžet | Vrijednost |
|---|---|
| HTML (gzip) po stranici | ≤ 40 KB |
| Početni JS (gzip, bez FX-a) | ≤ 90 KB |
| FX chunk (three + sim + shaders, gzip) | ≤ 180 KB, učitava se lijeno |
| GSAP + ScrollTrigger + SplitText (gzip) | ≤ 55 KB, po stranici |
| CSS (gzip) | ≤ 35 KB |
| Fontovi (preload) | 2 fajla, ≤ 90 KB ukupno |
| `face.bin` | ≤ 300 KB (Brotli ≤ 200 KB) |
| Hero slika/poster | ≤ 60 KB AVIF |
| LCP / CLS / INP (p75 mobile) | < 2,0 s / < 0,05 / < 200 ms |

- Lighthouse CI budžeti (`lighthouserc.json`) ruše CI ako se pređu.
- `fetchpriority="high"` samo za LCP sliku (ako LCP nije tekst). Ostale slike `loading="lazy" decoding="async"`.
- Nema `@import` u CSS-u; kritični CSS je inline (Astro), ostatak `<link>`.
- `content-visibility: auto` za duge sekcije ispod prvog ekrana (uz `contain-intrinsic-size`).
- **Early Hints i preconnect (P3.PERF.05):** `scripts/perf/early-hints.ts` pri buildu ponavlja font preloade svih stranica kao `Link` header u `/*` bloku `_headers` u build izlazu, jer Cloudflare 103 odgovor pravi samo iz `Link` headera. 103 radi tek na vlastitoj domeni uz uključen *Speed → Settings → Early Hints* (radi Zijad, P1.LAUNCH.01). `preconnect` i `dns-prefetch` se namjerno ne dodaju: Umami i Turnstile su odgođeni, a Cal.com i YouTube se kontaktiraju tek na klik (§15).

---

## 15. Treće strane i privatnost

| Servis | Svrha | Kad se učitava | Podaci | Kolačići |
|---|---|---|---|---|
| Cloudflare | Hosting, CDN, WAF, Turnstile, Web Analytics | Uvijek (Turnstile na stranicama s formom) | IP, user agent (obrada) | Ne (Turnstile ne postavlja tracking kolačiće; provjeriti) |
| Umami Cloud | Analitika | `defer`, samo produkcija | Anonimni pageviewi i događaji | Ne |
| Resend | Slanje emailova | Server-side | Ime, email, poruka | – |
| Hostinger | Email sanduče | Server-side | Sadržaj emailova | – |
| Cal.com | Zakazivanje | **Na klik** | Ime, email, termin | Moguće (u iframeu, nakon klika) |
| YouTube (nocookie) | Video | **Na klik** | Standardno YouTube | Moguće nakon klika |
| R2 | Čuvanje PDF vodiča | Server-side | – | – |

Videi projekata nisu treća strana: stoje na samom sajtu (§9.8, [ADR-029](docs/adr/029-self-hosted-video.md)). YouTube trenutno ne koristi nijedan objavljeni sadržaj; red ostaje zbog intro videa.

Privacy Policy mora navesti svaki red iz ove tabele. Dodavanje reda zahtijeva ADR.

**Cloudflare Web Analytics (P1.ANL.01):** nema koda u repou. Cloudflare sam ubacuje `beacon.min.js` u HTML (dashboard: Web Analytics → `lejliczijad.com` → Manage site → RUM = **Enable**, uključujući EU); podaci idu na `/cdn-cgi/rum` istog porijekla, a izvor skripte je dozvoljen u CSP-u (§13.3).

**Umami (P1.ANL.02):** `src/components/layout/Analytics.astro` (u `<head>` BaseLayouta, poslije `ClientRouter`) renderuje `<script is:inline defer src="https://cloud.umami.is/script.js" …>` samo kad je `PUBLIC_DEPLOY_ENV=production`; preview i dev nemaju nijedan zahtjev prema Umamiju. Pravila su u `src/lib/umami.ts` (`umamiScript()`, testovi `tests/unit/lib/umami.test.ts`): produkcijski build bez važećeg `PUBLIC_UMAMI_WEBSITE_ID` (UUID) pada; atributi su `data-website-id`, `data-domains="lejliczijad.com"` (tracker šalje samo s tog hosta, pa produkcijski build na drugom hostu, npr. lokalni preview, ne šalje ništa), `data-exclude-hash` i `data-do-not-track`. Tracker (provjereno na živom `script.js` 2026-12-12) šalje događaje na `https://gateway.umami.is/api/send` (otud `connect-src` u §13.3), sam prati client-side navigaciju (patchuje `history.pushState`/`replaceState`), ne postavlja kolačiće, iz `localStorage` samo čita `umami.disabled`, a guard `window.umami` sprječava drugo pokretanje kad `ClientRouter` zamijeni head. Website ID je javan i stoji u `deploy.yml` i `ci.yml`. Događaji (`track()`) su P1.ANL.03.

**Događaji (P1.ANL.03):** `src/lib/analytics.ts` (tipovi `AnalyticsEvents`, `track()`, `trackAttributes()`) + `analytics-controller.ts` (jedan delegirani `click` listener, instalira ga skripta u `Analytics.astro`); testovi `tests/unit/lib/analytics.test.ts` i `tests/e2e/analytics.spec.ts`. `track(event, props)` zove `window.umami.track()`, a bez trackera (preview, dev, Do Not Track) je no-op i nikad ne baca grešku. Svaki događaj iz prd.md §6.10 ima tipizirana svojstva (samo fiksne oznake i javni id-jevi, nikad ime, email ili tekst poruke); klik-događaji se deklarišu u markupu (`{...trackAttributes('cta_book_call_click', { location: 'hero' })}` daje `data-track` i `data-track-location`), a ostali se šalju iz koda koji zna da se desili. Spojeno: `cta_book_call_click` (`location`: header, menu, hero, footer, meet-me, 404, final-cta), `cal_booking_opened` (`call`: intro, consultation, s kartica na `/contact`), `contact_submit_success` (kontroler forme, tek poslije prihvaćenog slanja), `video_play` (`id`, LiteYouTube), `meet_me_open`, `outbound_live_project` (`slug`, live link u summary kartici). Kalkulator (P2.EST.11, `estimate-funnel.ts`) šalje `estimate_started`, `estimate_step` (`step`: scope, features, timeline, result; samo na Continue) i `estimate_completed` najviše jednom po otvaranju stranice, a ništa dok posjetilac nešto ne uradi (otvoren tuđi link se ne broji); `estimate_email_sent` šalje forma poslije svakog prihvaćenog slanja. `resume_download` još nije spojen, jer njegova stranica ne postoji (P2.PAGES.05). Umami Cloud šalje event `name` do 50 znakova.

**Implementacija (P1.LEGAL.01):** `/privacy` (`src/pages/privacy.astro`) koristi `LegalLayout.astro` (breadcrumbs, H1, datum zadnje izmjene, tekst u `Prose`) i `src/layouts/legal.ts` (meta, `PRIVACY_UPDATED`, JSON-LD `WebPage` s `dateModified`). Obrađivači su `PRIVACY_PROCESSORS` (uz redove tabele i Google kalendar, u koji Cal.com upisuje pozive); `tests/unit/layouts/legal.test.ts` pada ako servis iz ove tabele nije na listi. Sekcije kalkulatora i vodiča se renderuju tek kad postoje `/estimate` i `/guide/web-app-cost`. Svaka promjena funkcionalnosti, obrađivača ili roka čuvanja mijenja i stranicu i `PRIVACY_UPDATED` u istom PR-u.

---

## 16. Testiranje

| Nivo | Alat | Šta | Kad |
|---|---|---|---|
| Statička analiza | `astro check`, `tsc`, ESLint, Stylelint | Tipovi, a11y lint, sigurnosna pravila | pre-commit + CI |
| Unit | Vitest | `pricing`, sheme, `escapeHtml`, tokeni, SEO builderi, FX state machine, capabilities | CI |
| API | `@cloudflare/vitest-plugin` (Vitest projekat `api`, `tests/api/**`) | Svaki status kod iz §9.1, sretan put, Resend mock, rate limit | CI |
| E2E | Playwright (chromium, webkit, Pixel 7, iPhone 15) | Navigacija, meni, filter, modal, forme, kalkulator, 404, redirecti | CI na preview okruženju |
| Vizuelni | Playwright `toHaveScreenshot` sa `?fx=off`, `reducedMotion: 'reduce'` | Sve stranice × 360/768/1280/1920 | CI |
| Overflow | Playwright skripta | `document.documentElement.scrollWidth <= innerWidth` + nijedan element s `getBoundingClientRect().right > innerWidth` (osim namjerno skrivenih), 11 širina | CI |
| A11y | `@axe-core/playwright` | Sve stranice, WCAG 2.2 AA tagovi | CI |
| Performanse | Lighthouse CI | Svi šabloni, mobile + desktop, budžeti | CI (PR) |
| Linkovi i HTML | linkinator, html-validate | `dist/` | CI (interni linkovi i HTML na svakom PR-u, vanjski sedmično) |
| Sigurnost | gitleaks, CodeQL, audit, ZAP baseline | Repo i produkcija | CI + sedmično (ZAP samo sedmično i ručno) |
| Ručno | Checkliste | Tastatura, VoiceOver, pravi uređaji, FX vizual | Prije svakog lansiranja |

**Playwright (P1.ENV.09):** `playwright.config.ts`, projekti `chromium`, `webkit`, `pixel-7`, `iphone-15` (Firefox je izbačen 2026-12-06). Specovi su u `tests/{e2e,visual,a11y,overflow}/**/*.spec.ts` i importuju `test` iz `tests/fixtures/stable.ts`: svaki `page.goto` dobija `?fx=off`, a kontekst radi s `reducedMotion: 'reduce'`, `en-US` i `Europe/Sarajevo`. FX specovi importuju `test` direktno iz `@playwright/test`. Lokalno se pokreće `pnpm build` + `astro preview` na portu 4322; ako je postavljen `PLAYWRIGHT_BASE_URL` (CI protiv preview deploya, P1.ENV.10), lokalni server se ne pokreće. Prva instalacija browsera: `pnpm test:e2e:install`. Brzi lokalni krug je `pnpm test:e2e:fast [spec]`: samo Chromium, protiv `pnpm dev` na 4321 (postojeći se ponovo koristi, jer Astro dozvoljava jedan dev server po projektu), bez builda. U CI-u se E2E dijeli na 4 paralelna joba (po projektu), a job `E2E (Playwright)` samo skuplja rezultat, pa obavezna provjera u rulesetu ostaje ista. FX sloj mora poštovati `?fx=off` (P1.FX.01).

**Pregled konzole (P1.QA.11):** `tests/e2e/console.spec.ts` otvara svaku stranicu dvaput, "static" (`?fx=off`, reduced motion) i "live" (FX uključen, animacije dozvoljene, 3,5 s čekanja na FX chunk), plus navigaciju Home → Contact → Work → Home kroz page transition. Pada na svaki `console.error`/`console.warning`, `pageerror`, neuspjeli zahtjev i odgovor ≥ 400 (osim samog 404 dokumenta). Radi u sva 4 projekta kroz postojeći CI job. Dozvoljena upozorenja (headless WebGL bez GPU-a, Astro view transitions u devu) žive u `EXPECTED_WARNINGS`; novu stavku dodaj samo uz obrazloženje. Nova stranica ulazi u `PAGES`.


**Linkovi i HTML (P1.QA.07):** `pnpm check:links` (`scripts/checks/links.ts`, CI nakon builda) puzi build izlaz od `index.html` preko linkinatora, uz mali vlastiti statički server koji rješava `/lab` u `lab.html` prije foldera `lab/` kao pravi host, i pada na svakom pokvarenom internom linku, slici, skripti, stilu ili `#fragmentu`. Vlastiti apsolutni URL-ovi (canonical, hreflang) se prepisuju na lokalni server pa se provjeravaju protiv ovog builda. Vanjski URL-ovi se u ovom modu ne dodiruju. `pnpm check:links:external` ih provjerava i izvještava samo njih; radi sedmično i ručno (`.github/workflows/external-links.yml`), ne na svakom PR-u, jer tuđi serveri znaju biti spori ili blokirati botove (403/429/999 je upozorenje, ne greška). Rute koje header i footer već linkuju a stranice još ne postoje nalaze se u `PENDING_ROUTES`; unos čija stranica postoji ruši provjeru (obriši ga), a `pnpm check:links:strict` ignoriše listu i mora proći prije lansiranja. `pnpm check:html` pokreće `html-validate` (`.htmlvalidate.json`, preset `html-validate:recommended`) nad svim stranicama u build izlazu osim `_dev/`. Isključena su dva pravila: `no-redundant-role` (`role="list"` na `ul` je namjeran zbog Safarija, vidi `reset.css`) i `no-redundant-for` (`for` na labeli koja obuhvata kontrolu je bezopasan i test ga traži). Svaki `nav` na stranici mora imati jedinstven naziv (`unique-landmark`): mobilni meni se zove "Mobile", glavna navigacija "Primary".

**A11y (P1.QA.03):** `tests/a11y/axe.spec.ts` (`pnpm test:a11y`) pokreće `@axe-core/playwright` s WCAG tagovima (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) nad svakom stranicom iz liste `PAGES` i pada na nalazima težine `critical` i `serious`. Jedini izuzetak je dekorativni, `aria-hidden` "404" ornament (`.not-found__digits`). Radi u CI-u zajedno s e2e i overflow testovima. Nova stranica se dodaje u `PAGES`.

**Vizuelni (P1.QA.02):** `tests/visual/pages.spec.ts` pravi full-page snimak svake stranice iz liste `PAGES` na 360×800, 768×1024, 1280×800 i 1920×1080, samo u Chromiumu (desktop projekat), uz `?fx=off`, reduced motion i zamrznut sat (`page.clock.setFixedTime`, pa sat i godina u footeru uvijek isto izgledaju). Maskirani su satovi (`[data-local-clock]`), Turnstile slot i svaki `iframe`; tolerancija je 0,2 % piksela. Baselinei su Linux PNG-ovi (`tests/visual/pages.spec.ts-snapshots/*-chromium-linux.png`) i renderuju se u Docker imageu `mcr.microsoft.com/playwright:v<verzija>-noble`, istom u kojem CI job `Visual (Playwright)` pokreće `pnpm test:visual`, jer se fontovi drugačije rasterizuju po OS-u. Lokalno: `pnpm test:visual:docker` (poređenje) i `pnpm test:visual:update` (novi baseline); obje traže Docker (`scripts/checks/visual-docker.sh`). Tag imagea se mijenja zajedno s `@playwright/test`. Svaka promjena baselinea se pregleda okom u PR-u. Nova stranica se dodaje u `PAGES`.

**Overflow (P1.QA.01):** `tests/overflow/overflow.spec.ts` (`pnpm test:overflow`) za svaku stranicu u listi `PAGES` i svih 11 širina (320–2560 px) provjerava da `scrollWidth` dokumenta i bodyja ne prelazi `clientWidth` i da nijedan element ne viri van viewporta; elementi unutar predaka s `overflow-x` osim `visible` se ne računaju (ne mogu proširiti stranicu), a honeypot forme je izuzet po selektoru. Mobilni projekti (Pixel 7, iPhone 15) rade samo širine do 430 px. Nova stranica se dodaje u `PAGES`.

**Slab uređaj (P3.PERF.02):** `tests/e2e/perf-slow-device.spec.ts` (samo lokalno, headed Chromium, `--workers=1`) za telefon (Pixel 7 emulacija) i laptop (1280 px) uz CPU 6× i DevTools "Slow 4G" na hladnom loadu mjeri LCP, CLS (s izvorima pomaka), INP (najsporija od nekoliko skriptiranih interakcija) i rAF FPS vortexa uz tier iz debug panela; mekim provjerama traži LCP < 2 s, CLS < 0,05, INP < 200 ms i FX ≥ 30 FPS na telefonu, odnosno ≥ 50 na laptopu, ili pad na `static`. Lokalni server se mjeri kroz HTTP/2 proxy (`tests/fixtures/http2-proxy.ts`, P3.PERF.09), jer HTTP/1.1 s 6 konekcija daje LCP kakav produkcija nema. GPU se ne usporava, pa je FPS samo granica CPU-a. Izvještaj: [docs/perf/p3-perf-02-slow-device.md](docs/perf/p3-perf-02-slow-device.md). **Mjere u `ch`** zavise od fonta (širina "0"), a fallback fontovi imaju užu "0", pa se tekst s takvom mjerom prelama drugačije dok web font ne stigne; za blokove čija visina pomjera layout (hero) mjera je u `em`.

**Pravilo:** bug fix = prvo test koji reprodukuje bug, pa popravka.

---

## 17. CI/CD i okruženja

| Okruženje | URL | Trigger | Indeksiranje | Analitika |
|---|---|---|---|---|
| development | `localhost:4321` | `pnpm dev` | – | ne |
| preview | `https://pr-<broj>-lejliczijad.<subdomain>.workers.dev` | svaki PR (`cf previews deploy`, Workers Previews, [ADR-016](docs/adr/016-workers-previews.md)) | `noindex` (header + meta) | ne |
| production | `https://lejliczijad.com` (jedina adresa: `workersDev: false`, P1.QA.10) | merge na `main` (`cf deploy`) | da | da |

**Workflowi:**
- `ci.yml` (PR + push): install (pnpm cache) → `lint` → `typecheck` → `test:unit` → `test:api` → `build` → `check:bundle` → upload preview → `test:e2e` + `test:visual` + `test:a11y` + `test:overflow` protiv preview URL-a.
- **Audit headinga i linkova (P1.SEO.09):** `pnpm check:headings` (`scripts/checks/headings.ts`, CI nakon builda) za svaku stranicu u build izlazu (bez 404 i `_dev/`) traži tačno jedan `h1`, outline koji počinje na `h1` i ne preskače nivo pri spuštanju, te bar jedan interni link s druge stranice (siročad); Home je izuzet od provjere dolaznih linkova. Pokvareni linkovi nisu dio ovoga (P1.QA.07).
- **Provjera početnog JS-a (P1.FX.04):** `pnpm check:bundle` (`scripts/checks/initial-js.ts`) za svaku stranicu u build izlazu (bez `_dev/`, gdje se three.js namjerno učitava odmah) prati module skripte, inline module, `modulepreload` linkove i njihove statičke importe (dinamički `import()` ne prati) i pada ako je three.js (`__THREE__`, `THREE.WebGLRenderer`) među njima ili ako početni JS pređe 90 KB gzip (NFR-01).
- `lighthouse.yml` (PR, P1.QA.06): `pnpm lhci` (`scripts/checks/lhci.ts`) gradi produkcijski env i za svaku stranicu iz build izlaza (bez 404 i `_dev/`) vrti Lighthouse mobile (`lighthouserc.json`) i desktop (`lighthouserc.desktop.json`), 3 prolaza po stranici; mobile i desktop su u CI-u dva odvojena posla (`pnpm lhci mobile`, `pnpm lhci desktop`); pada ispod 95 u svim kategorijama ili ako LCP > 2,5 s (lab, Slow 4G; p75 cilj u polju ostaje 2 s) ili CLS > 0,05. Ne ide protiv PR previewa jer je preview `noindex` (SEO kategorija bi padala). Lighthouse ne može provjeriti gzip budžete (preview ne kompresuje), pa CSS ≤ 35 KB gzip i fontove (≤ 3 preloada, ≤ 90 KB) provjerava `pnpm check:budgets` (`scripts/checks/page-budgets.ts`, u `ci.yml`), a početni JS `check:bundle`. Lokalno: produkcijski build bez `.env` (njegov `PUBLIC_DEPLOY_ENV` pobjeđuje shell varijablu), `CHROME_PATH` na Chrome ili Edge, pa `pnpm lhci`.
- `security.yml` (PR + push na `main` + sedmično + ručno): gitleaks (CLI s provjerom SHA-256, cijela historija), `pnpm audit --audit-level=high`, CodeQL (JS/TS, `security-extended`). CodeQL se pokreće samo uz repo varijablu `CODEQL_ENABLED=true`, jer code scanning na privatnom repou traži GitHub Code Security (P1.ENV.11).
- `zap.yml` (P3.SEC.08; sedmično + ručno, a na PR-u samo kad se mijenja sam scan): ZAP baseline po planu `.zap/baseline.yaml` obilazi cijelu produkciju samo pasivnim pravilima (bez napada; slanje formi je isključeno). `scripts/checks/zap-report.ts` pada na svaki High ili Medium nalaz koji nije u listi `ACCEPTED` i ako neka stranica iz sitemapa nije skenirana. Izuzetak važi za tačno određene instance, a ne za cijelo pravilo: CSRF token na 3 JSON forme (lažno pozitivno) i, privremeno, SRI za Umami (briše se uz P3.SEC.06). HTML i JSON izvještaj su artefakt `zap-report` (30 dana). API scan na preview okruženju je P3.SEC.09.
- `deploy.yml` (P1.ENV.14): na PR `build` (`CLOUDFLARE_PREVIEW_BUILD=true`) → `cf previews deploy --prebuilt --preview-name pr-<broj>` → provjera `/api/health`, `X-Robots-Tag: noindex` i robots meta → jedan PR komentar s URL-om (ažurira se na svaki push); na zatvaranje PR-a `cf previews delete`. Na push u `main`: `build:prod` (content guard) → `cf deploy --prebuilt` → smoke test (`/`, `/api/health` s tačnim SHA-om). Dok postoji `TODO(content)`, produkcijski job namjerno pada i ništa se ne deploya (Zijadova odluka). `/work` se dodaje u smoke test kad stranica postoji, a IndexNow ping u P2.BLOG.09. PR-ovi iz forkova i Dependabot PR-ovi preskaču preview (nemaju secrete).
- **Previews i bindingi:** `cloudflare.config.ts` bira resurse po `isPreview`. Svaki budući binding (KV, rate limit, R2) dobija **odvojen** preview resurs (blok `PREVIEW`), da PR nikad ne dira produkcijske podatke (ADR-016); to čuva `tests/unit/ci/preview-isolation.test.ts`.
- **Zaštita `main` (P1.ENV.15):** ruleset "Protect main" (id 28164632) je zapisan u [`.github/rulesets/main.json`](.github/rulesets/main.json): bez bypassa, bez force pusha i brisanja, obavezan PR i provjere `Lint, typecheck, unit, build`, `E2E (Playwright)`, `Secret scan (gitleaks)` i `Dependency audit (pnpm)` na grani ažurnoj s `main`; fajl je zapis primijenjenog stanja (GitHub ga ne čita sam), pa se svaka izmjena primjenjuje preko `gh api` i commituje u istom PR-u.
- **Rollback:** `wrangler rollback --name lejliczijad` na prethodnu verziju (opisano u `docs/runbook.md`).
- **Tajne u GitHubu:** `CLOUDFLARE_API_TOKEN` (Account → Workers Scripts: Edit + Account → Account Settings: Read, samo za jedan nalog; postavlja Zijad, upute u README), `CLOUDFLARE_ACCOUNT_ID`.

---

## 18. DNS i email zapisi

> Konačna lista ide u `docs/dns-plan.md` nakon backupa (P0.DNS.01). **MX zapisi ostaju na Hostingeru.**

| Tip | Ime | Vrijednost | Proxy |
|---|---|---|---|
| (Worker custom domain) | `lejliczijad.com` | Worker `lejliczijad` | ✓ |
| CNAME / redirect rule | `www` | → 301 na apex | ✓ |
| MX | `@` | Hostinger MX (iz backupa) | DNS only |
| TXT | `@` | `v=spf1 include:<hostinger> ~all` (+ Resend ako traži root include) | – |
| TXT | `<hostinger dkim>._domainkey` | iz backupa | – |
| TXT | `resend._domainkey` | iz Resenda | – |
| MX + TXT | `send` | iz Resenda (return-path) | DNS only |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:support@lejliczijad.com; fo=1` (→ quarantine → reject) | – |
| TXT | `@` | `google-site-verification=…` | – |
| CAA | `@` | `0 issue "letsencrypt.org"`, `0 issue "pki.goog; cansignhttpexchanges=yes"`, `0 issue "ssl.com"`, `0 iodef "mailto:support@lejliczijad.com"` (provjereno 2026-12-23; Cloudflare sam dodaje i druge CA zapise) | – |
| ostali | – | sve ostalo iz backupa (autodiscover, webmail…) | prema backupu |

---

## 19. Monitoring i operacije

- **Uptime:** UptimeRobot (besplatni plan) za `/` i `/api/health` svakih 5 min; alarm na email UptimeRobot naloga (runbook §7.2). Cloudflare Health Checks traže Pro plan.
- **Greške:** Workers Logs (observability uključen, sampling 100 % za `/api`); sedmični pregled.
- **CSP izvještaji:** `/api/csp-report` u Workers Logs; sedmični pregled.
- **Analitika:** Umami ciljevi + CF Web Analytics (Core Web Vitals RUM).
- **SEO:** Search Console email upozorenja uključena.
- **DMARC izvještaji:** na `support@` (kasnije, po želji, servis za parsiranje).
- **Backup:** Git (GitHub) je izvor istine za kod i sadržaj; sirovi materijali (`content/intake/_raw`) se drže i na Zijadovom disku i cloudu.

---

## 20. ADR: zapisi arhitektonskih odluka

Format: `ADR-NNN · Naslov · Status (Accepted/Superseded) · Datum · Kontekst · Odluka · Posljedice`.

| ADR | Odluka | Status |
|---|---|---|
| ADR-001 | Astro (static) + `@astrojs/cloudflare`; verzije pinovane pri scaffoldu ([docs/adr/001-astro-static.md](docs/adr/001-astro-static.md): Astro 7.4.13, Node 26.13.1, pnpm 12.23.0, TypeScript 6.0.3) | Accepted |
| ADR-002 | Cloudflare **Workers + Static Assets** umjesto klasičnog Pages projekta (Cloudflare ga preporučuje za nove projekte; zadržava "Pages" prednosti: CDN, preview, besplatno) | Accepted |
| ADR-003 | Bez baze; MDX content collections; forme bez skladištenja (samo email) | Accepted |
| ADR-004 | Svelte 5 za interaktivne islands, ostalo vanilla TS | Accepted |
| ADR-005 | Vanilla CSS s custom properties tokenima + Astro scoped stilovi; bez Tailwinda | Accepted |
| ADR-006 | three.js + GPGPU za vortex; jedan persistentni canvas kroz View Transitions | Accepted |
| ADR-007 | GSAP + Lenis za scroll animacije | Accepted |
| ADR-008 | Resend za transakcione emailove; MX ostaje na Hostingeru | Accepted |
| ADR-009 | Turnstile + Rate Limiting binding + KV dnevni limit | Accepted |
| ADR-010 | Umami Cloud + CF Web Analytics; bez kolačića | Accepted |
| ADR-011 | Lead magnet PDF u privatnom R2, download preko HMAC tokena | Accepted |
| ADR-012 | US English za sav sadržaj sajta | Accepted |
| ADR-013 | Clash Display i Satoshi se self-hostuju bez subsettinga (ITF FFL v2.0); JetBrains Mono (OFL) se smije subsetovati ([docs/adr/013-fonts-no-subset.md](docs/adr/013-fonts-no-subset.md)) | Accepted |
| ADR-014 | Preload Clash Display 500 (font hero H1) + Satoshi 400 umjesto Clash 600 ([docs/adr/014-preload-clash-500.md](docs/adr/014-preload-clash-500.md)) | Superseded (ADR-015) |
| ADR-015 | Hero H1 i svi H1 u Clash Display 600; preload Clash Display 600 + Satoshi 400 ([docs/adr/015-preload-clash-600.md](docs/adr/015-preload-clash-600.md)) | Accepted |
| ADR-016 | PR preview preko Workers Previews (`wrangler preview`, `pr-<broj>`) umjesto `wrangler versions upload`; preview ima odvojene vars i bindinge ([docs/adr/016-workers-previews.md](docs/adr/016-workers-previews.md)) | Accepted |
| ADR-017 | Clash Display i Satoshi se ne commituju; `postinstall` (`scripts/fonts/fetch.ts`) ih preuzima iz Fontshare ZIP-ova i provjerava SHA-256 ([docs/adr/017-fonts-fetched-not-committed.md](docs/adr/017-fonts-fetched-not-committed.md)) | Accepted |
| ADR-018 | OG slike pri buildu kroz satori + `@resvg/resvg-js` (MPL-2.0, izuzetak samo za build-time alate) i originalne TTF fajlove iz Fontshare ZIP-ova ([docs/adr/018-og-images-satori-resvg.md](docs/adr/018-og-images-satori-resvg.md)) | Accepted |
| ADR-019 | GSAP pod "Standard no-charge" licencom, izuzetak od AGENTS.md §11; učitava se lijeno ([docs/adr/019-gsap-license.md](docs/adr/019-gsap-license.md)) | Accepted |
| ADR-020 | CSP s build hashevima (unija za sve stranice) u `_headers` u build izlazu umjesto Astro `security.csp`; bez inline JS/CSS i bez `upgrade-insecure-requests` ([docs/adr/020-csp-build-hashes.md](docs/adr/020-csp-build-hashes.md)) | Accepted |
| ADR-021 | MPL-2.0 i LGPL dozvoljeni za alate koji rade samo pri buildu ili u testovima (lightningcss, axe-core, sharp/libvips), izuzetak od AGENTS.md §11 ([docs/adr/021-build-dev-tool-licenses.md](docs/adr/021-build-dev-tool-licenses.md)) | Accepted |
| ADR-022 | Orbita i redovi na početnoj stranici ([odluka](docs/adr/022-home-orbit.md)) | Accepted |
| ADR-023 | Orbita, druga verzija: dubina, let kroz vortex, slike projekata u WebGL-u, ikone koje se crtaju linijom, bez Lottie biblioteke ([docs/adr/023-home-orbit-depth.md](docs/adr/023-home-orbit-depth.md)) | Accepted |
| ADR-024 | Hero kao portret: velika osvijetljena glava, potiljak se raspada u struju čestica, bez prstena ([docs/adr/024-hero-portrait.md](docs/adr/024-hero-portrait.md)) | Accepted |
| ADR-025 | Kalkulator računa samo na serveru, cjenovnik je u Worker tajni `ESTIMATE_PRICING` ([docs/adr/025-estimate-pricing-secret.md](docs/adr/025-estimate-pricing-secret.md)) | Accepted |
| ADR-026 | `cloudflare.config.ts` i `cf` umjesto `wrangler.jsonc` i `wrangler deploy`; `wrangler` ostaje za rollback, tail i secrete ([docs/adr/026-cf-deploy-config.md](docs/adr/026-cf-deploy-config.md)) | Accepted |
| ADR-027 | Kalkulator je Astro + vanilla TS, a ne Svelte; odgovori i korak su u fragmentu URL-a ([docs/adr/027-estimate-astro-vanilla.md](docs/adr/027-estimate-astro-vanilla.md)) | Accepted |
| ADR-028 | Procjena (`/api/estimate`) i njeno slanje emailom (`/api/estimate/email`) su dva endpointa ([docs/adr/028-estimate-two-endpoints.md](docs/adr/028-estimate-two-endpoints.md)) | Accepted |
| ADR-029 | Videi projekata su na samom sajtu (`public/video/`, `/media/*`), bez YouTubea ([docs/adr/029-self-hosted-video.md](docs/adr/029-self-hosted-video.md)) | Accepted |
| ADR-030 | Javne početne cijene za web aplikacije i web stranice uz kalkulator ([docs/adr/030-public-starting-prices.md](docs/adr/030-public-starting-prices.md)) | Accepted |
| ADR-031 | Čestice crtaju temu stranice; stari vortex se ne vidi ni u prelazima ([docs/adr/031-page-shapes.md](docs/adr/031-page-shapes.md)) | Accepted |
| ADR-032 | Mirni portret u heroju dok se lice učitava; na Home nema intra glave ([docs/adr/032-hero-still-portrait.md](docs/adr/032-hero-still-portrait.md)) | Accepted |
| ADR-033 | Niže javne početne cijene i javna cijena održavanja; mijenja iznose iz ADR-030 ([docs/adr/033-lower-starting-prices.md](docs/adr/033-lower-starting-prices.md)) | Accepted |
| ADR-034 | Bosanska verzija glavnih stranica pod `/bs`; ostalo ostaje na engleskom ([docs/adr/034-bosnian-version.md](docs/adr/034-bosnian-version.md)) | Accepted |
| ADR-035 | Work filteri koriste primarni tip i web usluge, bez dupliranja projekata ([docs/adr/035-work-multi-category.md](docs/adr/035-work-multi-category.md)) | Accepted |

Nove ADR-ove agent dodaje u `docs/adr/NNN-naslov.md`, a ovu tabelu ažurira u istom PR-u.
