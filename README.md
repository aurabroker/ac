# aura-web — www.auraconsulting.pl

Serwis brokera ubezpieczeniowego **Aura Consulting sp. z o.o.** Astro 7 (statyczny build), TypeScript strict, treść w kolekcjach MD/MDX z walidacją Zod, design system „Arkusz”, hosting Cloudflare Pages (projekt `aura-web`).

## Start

```bash
npm ci
npm run dev        # http://localhost:4321 (szkice widoczne; /<ścieżka>.md w locie)
npm run build      # dist/: HTML, bliźniaki .md, llms.txt, llms-full.txt, rss.xml, sitemapy, OG, _headers, _redirects
npm run ci         # strażnik → astro check → build → strażnik → walidacja (bliźniaki, JSON-LD, CSP, rysunki, linki) + testy formularza
```

Build do własnych katalogów (praca równoległa): `ASTRO_OUT_DIR=… ASTRO_CACHE_DIR=… npm run build`. Podgląd ze szkicami i `noindex`: `PREVIEW=1 npm run build`.

## Dokumentacja

- [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) — zasady treści, mapa własności plików, komponenty, frontmatter, walidacja.
- [`docs/TODO-wlasciciel.md`](docs/TODO-wlasciciel.md) — dane i decyzje do uzupełnienia przez właściciela.
- [`docs/cloudflare-checklist.md`](docs/cloudflare-checklist.md) — konfiguracja Cloudflare i weryfikacja po wdrożeniu.
- [`docs/kolejka-zmian.md`](docs/kolejka-zmian.md) — zmiany zgłoszone przez właściciela i stan ich wdrożenia.
- [`docs/etap1-ai-triage.md`](docs/etap1-ai-triage.md) — etap 1 „AI w skrzynce” (przygotowany, wyłączony).
- [`docs/adr/`](docs/adr/) — decyzje architektoniczne.

## Formularz kontaktowy i statystyki

- Formularz (`src/components/ContactForm.astro`) wysyła wiadomość do Pages Function `functions/api/kontakt.js` → Resend → `CONTACT_TO`. Pole „Czego dotyczy?” (`functions/_lib/kinds.js`) ustawia w temacie `[SZKODA]` / `[REKLAMACJA]`; treść e-maila buduje `functions/_lib/mail.js`. Ochrona: Cloudflare Turnstile, pole-pułapka, limit wysyłek. Alert o odbitych zgłoszeniach: `functions/api/resend-webhook.js`. Testy bez sieci: `npm run test:kontakt`, `npm run test:triage`. Zasady: `docs/CONVENTIONS.md` §6 „Formularz kontaktowy”.
- Google Analytics 4 działa tylko po zgodzie w banerze (`src/lib/analytics.ts`, `src/scripts/consent.ts`) i tylko w buildzie produkcyjnym na `www.auraconsulting.pl`. CSP: `public/_headers`, sprawdzane przez `npm run validate:csp`.

## Wdrożenie (Cloudflare Pages — bez sekretów w GitHubie)

Projekt **`aura-web`** w Cloudflare Pages jest połączony z repo `aurabroker/ac` przez integrację GitHub, która już działa na koncie Cloudflare (te same co `utratadochodu.pl`). Cloudflare sam pobiera kod i buduje — w GitHubie nie ma żadnych tokenów ani sekretów.

- Build: `npm run guard && npm run build`, katalog `dist/`, `NODE_VERSION=22`.
- **Podglądy:** każdy push na gałąź `claude/*` buduje podgląd z `PREVIEW=1` (szkice widoczne, cały serwis `noindex`, `robots.txt` → `Disallow: /`). Adres: `https://<gałąź>.aura-web-2s1.pages.dev` (alias gałęzi) lub adres konkretnego wdrożenia.
- **Produkcja:** wdrożenia z `main` (włączone 5.11.2026), domena `www.auraconsulting.pl`, apex → 301 na www. Szczegóły: `docs/cloudflare-checklist.md`.
- `public/_headers` i `public/_redirects` działają w Pages bez zmian. Rollback: Pages → aura-web → Deployments → „Rollback to this deployment”.
- **Harmonogram artykułów:** artykuł lub arkusz regulacji wchodzi do produkcji, gdy ma `draft: false` i `published` ≤ dziś (Europe/Warsaw, w chwili builda; reguła `isLive` w `src/lib/routes.ts`). Workflow `.github/workflows/daily-publish.yml` (codziennie 05:05 i 10:05 UTC oraz ręcznie) uruchamia `scripts/publish-today.mjs`; gdy na dziś przypada zatwierdzony wpis (albo zaległy, którego dzień minął bez nowego commita), wypycha na `main` pusty commit „Publikacja: <tytuły>” (`GITHUB_TOKEN`, `contents: write`, bez sekretów), a Pages buduje produkcję od nowa. Daty nie mogą być wsteczne: `publish-today --check` w CI (pełna historia git) odrzuca wpis zatwierdzony po swoim `published`; nowe terminy ustawia `--reschedule`. GitHub uruchamia harmonogramy tylko z gałęzi domyślnej (`main`), a wdrożenia produkcyjne włączamy dopiero w dniu startu — do tego czasu workflow nic nie robi. Tabela dat: `docs/TODO-wlasciciel.md` §3b; plan ze stanami: `node scripts/publish-today.mjs --list`.

## Strażnik poufności

`npm run guard` porównuje tokeny tekstu z listą soli-skrótów w `scripts/guard-hashes.json` (bez jawnych fraz w repo) i zwraca błąd z plikiem i linią. Opcjonalna lokalna lista: `.guard/forbidden.local.txt` (poza Git). Pełna historia: `node scripts/guard.mjs --git-history`.
