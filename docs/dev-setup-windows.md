# Rad na projektu s Windows računara

> Kako nastaviti rad na drugom računaru (Windows 10/11) bez ičega što fali.
> Sve komande su za **PowerShell**, osim gdje piše drugačije.

---

## 1. Šta je gdje

| Šta | Gdje živi | Kako stiže na novi računar |
|---|---|---|
| Kod, dokumentacija, testovi, `face.bin` (placeholder) | javni repo `ZijadLejlic/lejliczijad-portfolio` | `git clone` |
| Interni podaci (upitnici, `pricing.md`, handoff) | privatni repo `ZijadLejlic/lejliczijad-private` → `content/intake/` | `git clone` u `content/intake` |
| Fontovi Clash Display i Satoshi | Fontshare (licenca ne dozvoljava git) | `pnpm install` ih sam preuzme (ADR-017) |
| `.env` | lokalno, ne ide u git | kopija `.env.example` (iste vrijednosti) |
| Tajne (Cloudflare token itd.) | GitHub Secrets i Cloudflare | **ne trebaju lokalno**; deploy radi CI |
| Sirovi sken glave i referentne fotografije (`content/intake/_raw/`, `content/intake/scan/`, ~100 MB) | **samo na Mac disku** (biometrija, nikad u git, `face-scan-guide.md` §10) | ručno: USB ili tvoj lični cloud, samo ako radiš P1.FACE.11 |
| Claude memorija (bilješke agenta) | lokalno u `~/.claude/` | ne prenosi se; bitno je u §5 ispod |

---

## 2. Jednokratna instalacija

1. **Git for Windows:** <https://git-scm.com/download/win> (ostavi zadane opcije).
2. **GitHub CLI:** `winget install --id GitHub.cli`, pa `gh auth login` (GitHub.com → HTTPS → login u browseru) i `gh auth setup-git`. Tako git radi bez SSH ključa.
3. **Node 26.13.1** (tačna verzija iz `.nvmrc`). Najlakše preko fnm:
   ```powershell
   winget install Schniz.fnm
   # u PowerShell profil ($PROFILE) dodaj liniju, pa otvori novi terminal:
   fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
   fnm install 26.13.1
   fnm default 26.13.1
   ```
   (Alternativa: nvm-windows, `nvm install 26.13.1` i `nvm use 26.13.1`.)
4. **pnpm** iz `packageManager` polja: `corepack enable` (ako traži admin, pokreni PowerShell kao administrator samo za ovu komandu).
5. **Claude desktop aplikacija** (Code tab).

---

## 3. Preuzimanje projekta

```powershell
cd $HOME\Desktop
gh repo clone ZijadLejlic/lejliczijad-portfolio
cd lejliczijad-portfolio
gh repo clone ZijadLejlic/lejliczijad-private content/intake
pnpm install            # git hookovi (Husky) + fontovi
Copy-Item .env.example .env
pnpm dev                # http://localhost:4321
```

Provjera da je sve na mjestu:

```powershell
pnpm check              # lint + lint:css + typecheck + unit testovi
pnpm test:e2e:install   # jednom: Playwright browseri (chromium, webkit)
```

`pnpm install` na Windowsu raspakuje fontove preko `tar.exe` koji dolazi s Windowsom (`C:\Windows\System32\tar.exe`); na Macu i u CI-u koristi `unzip`.

---

## 4. Poznate razlike na Windowsu

- **Kraj linija:** `.gitattributes` drži LF u repou i na disku. Ne mijenjaj `core.autocrlf`; ako editor pita, izaberi LF.
- **Git hookovi** (lint-staged, commitlint) rade kroz Git for Windows. Ako commit javi `pnpm: command not found`, terminal nije na Node 26: otvori novi terminal (fnm se aktivira) ili `fnm use`.
- **Blender** (samo `pnpm face:prepare` i `face:sample`, task P1.FACE.11): instaliraj s <https://www.blender.org/download/> i postavi putanju, npr. `$env:BLENDER = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"`. Treba ti i `content/intake/_raw/` i `scan/` s Maca (§1).
- **Dev server za Claude preview:** `.claude/launch.json` je lokalan (apsolutne putanje po računaru) i nije u gitu; Claude ga napravi sam kad prvi put pokrene preview.
- **Lokalni Cloudflare deploy nije potreban.** Preview i produkcija idu kroz GitHub Actions (`deploy.yml`). `wrangler login` samo ako ručno deployaš, a to radi Zijad.

---

## 5. Napomene za agenta (prenesene iz lokalne Claude memorije)

- Kad Zijad kaže "mergaj sve", to znači **svaki otvoreni PR** (`gh pr list --state open`), ne samo trenutnu granu. Ruleset traži granu ažurnu s `main`, pa idu jedan po jedan, uz zelen CI.
- Grane se prave od `origin/main` (`git fetch` pa `git switch -c <grana> origin/main`).
- Na Macu je agentov shell startao na pogrešnom Nodeu; na Windowsu prvo provjeri `node -v` (mora biti 26.13.1) prije `pnpm` i commita.
