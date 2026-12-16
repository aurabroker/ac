# Etap 1 „AI w skrzynce” — analiza zgłoszeń z formularza (przygotowane, WYŁĄCZONE)

Stan na 16.12.2026: kod, testy i zestaw ewaluacyjny są gotowe, ale funkcja **jest wyłączona**. Włącza ją dopiero ustawienie w Cloudflare Pages zmiennej `TRIAGE_ENABLED=1` i sekretu `ANTHROPIC_API_KEY`. Zanim to nastąpi, potrzebne są: akceptacja prawnika dla zapisu w polityce prywatności (projekt w [§ 10](#10-projekt-zapisu-w-polityce-prywatności-do-akceptacji-prawnika)) i decyzje właściciela z [§ 9](#9-lista-kontrolna-przed-włączeniem). Bez tych zmiennych formularz działa dokładnie jak w etapie 0 — sprawdzają to testy (`npm run test:triage`, sekcja 9).

## 1. Co robi

Po wysłaniu formularza do skrzynki `cyber@auraconsulting.pl` przychodzi, jak dotąd, pierwszy e-mail (etap 0). Kilkanaście sekund później w tym samym wątku przychodzi drugi e-mail: **„Re: <temat pierwszego>”** z notatką przygotowaną przez model Claude:

- rodzaj sprawy według AI (nowe ubezpieczenie, polisa, szkoda, reklamacja, inne, możliwy spam) z uzasadnieniem w jednym zdaniu,
- priorytet (pilny, wysoki, normalny, niski) z konkretem, np. „polisa kończy się 31.01.2027 — za 46 dni”,
- streszczenie w 2–3 zdaniach,
- fakty z wiadomości i konfiguratora: produkty, sumy, przychód, terytorium, **USA i Kanada**, klienci, działalność, szkody, retro, udział własny, terminy, umowy, podwykonawcy, dane osobowe, AI, zabezpieczenia, obecna polisa,
- „Braki do wniosku Tech E&O / cyber” (albo do zgłoszenia szkody lub reklamacji) z gotowymi pytaniami do klienta,
- odpowiedzi na wyraźne pytania klienta, do sprawdzenia (opcjonalnie oparte na treści serwisu — „baza wiedzy”, § 4),
- następny krok,
- przycisk „Szkic odpowiedzi z pytaniami o braki” (link `mailto:` do klienta, z czystym tematem bez znaczników) i ten sam szkic w ramce do skopiowania.

Notatkę widzi tylko broker. Klient niczego od AI nie dostaje, a każdą odpowiedź wysyła człowiek.

Wygląd: `node scripts/eval-triage.mjs --out <katalog>` zapisuje HTML drugiego e-maila dla każdego fikcyjnego przypadku z zestawu (§ 8) — do obejrzenia w przeglądarce.

## 2. Architektura

```
przeglądarka ──POST /api/kontakt──▶ Pages Function (functions/api/kontakt.js)
                                     │ 1. walidacja, pułapka, Origin, Turnstile, limit 1/20 s  (bez zmian)
                                     │ 2. Resend: pierwszy e-mail (etap 0)                    (bez zmian)
                                     │ 3. odpowiedź dla klienta (200 / 303)                    (bez zmian)
                                     └─▶ context.waitUntil(runTriage)        tylko gdy TRIAGE_ENABLED=1 i jest klucz
                                           a. bezpiecznik i dzienny limit (Cache API)
                                           b. dane do modelu: treść (zamaskowana), konfigurator, firma, tytuł strony,
                                              pole „Czego dotyczy?”, data — BEZ imienia, e-maila i telefonu
                                           c. Claude (claude-opus-5-5, effort low, JSON wg schematu)
                                           d. sprawdzenie JSON, strażnik poufności w tekście dla klienta,
                                              AI może tylko dodać ostrożność (§ 3)
                                           e. Resend GET /emails/{id} → Message-ID pierwszego e-maila
                                           f. Resend: drugi e-mail „Re: …”, In-Reply-To / References,
                                              Reply-To = skrzynka zespołu (nie klient), tag zrodlo=triage,
                                              Idempotency-Key
```

Pliki:

| Plik | Co zawiera |
|---|---|
| `functions/_lib/triage.js` | ustawienia, maskowanie danych, polecenie systemowe, schemat JSON, wywołanie SDK, sprawdzenie odpowiedzi, reguły ostrożności, baza wiedzy, licznik i bezpiecznik, render drugiego e-maila, `runTriage`, `scheduleTriage` |
| `functions/_lib/confidential.js` | filtr poufności tekstu dla klienta — ta sama metoda co `scripts/guard.mjs` (skróty SHA-256 z solą) |
| `functions/_lib/guard-hashes.js` | kopia listy skrótów ze `scripts/guard-hashes.json` (test pilnuje zgodności; po zmianie: `node scripts/test-triage.mjs --sync-hashes`) |
| `functions/api/kontakt.js` | jedno wywołanie `scheduleTriage(...)` po udanej wysyłce; `from`/`to` liczone raz i przekazywane |
| `functions/api/resend-webhook.js` | jedna linia: odbicie drugiego e-maila (tag `zrodlo=triage`) nie wysyła alertu — zgłoszenie ratuje alert o pierwszym |
| `functions/_lib/mail.js` | eksport elementów wyglądu (kolory, chipy, przyciski, tabela), `mailtoHref` z opcjonalną treścią |
| `scripts/test-triage.mjs` | 36 testów bez sieci (`npm run test:triage`, w `npm run validate` i `npm run ci`) |
| `scripts/eval-triage.mjs`, `tests/triage/` | zestaw ewaluacyjny (13 fikcyjnych zgłoszeń) i jego uruchamianie — § 8 |

Katalog `functions/_lib` nie jest trasą (pliki nie eksportują `onRequest*`). Build funkcji (`wrangler pages functions build`, wrangler 4.174) daje trasy tylko `/api/kontakt` i `/api/resend-webhook`; bundel ma 1,6 MB (263 KB po gzip; limit Workers Free: 3 MB).

### Model i API

- **Model:** `claude-opus-5-5`, `output_config.effort: "low"`. Na Opus 5.5 myślenie jest zawsze włączone (nie da się go wyłączyć — 400), domyślny effort to `medium`; `low` wystarcza do klasyfikacji i ekstrakcji i skraca czas.
- **Wynik jako JSON:** structured outputs (`output_config.format` z `json_schema`). Wymuszone `tool_choice` (`any`/`tool`) na Opus 5.5 zwraca 400, więc go nie używamy. Ograniczeń długości schemat nie obsługuje — pilnuje ich kod (`normalizeTriage`).
- **Odmowa:** zawsze sprawdzamy `stop_reason` przed czytaniem treści; `refusal`, `max_tokens` albo zły JSON = analiza pominięta (wpis w logu).
- **Fallback po stronie serwera (beta):** nagłówek `anthropic-beta: server-side-fallback-2026-07-01` i `fallbacks: "default"`. Gdy klasyfikator bezpieczeństwa Anthropic odrzuci zapytanie (np. treść o ransomware bywa fałszywie oznaczana jako „cyber”), API samo ponawia je na zalecanym modelu zapasowym w tym samym wywołaniu. Drugi e-mail pokazuje wtedy „(model zapasowy)” i nie liczy kosztu (zob. konsolę). Dane trafiają do tego samego dostawcy (Anthropic). Model zapasowy nie widzi myślenia Opus 5.5 — tu bez znaczenia (jedno wywołanie, bez historii).
- **SDK:** oficjalne `@anthropic-ai/sdk`, przypięte `1.15.0` (wydanie z 30.11.2026 — starsze niż 2 tygodnie). Importowane dynamicznie: przy wyłączonym etapie 1 nie jest nawet ładowane. SDK korzysta z `fetch`, a moduły Node podmienia na wersję „browser” — **nie wymaga flagi `nodejs_compat`**. Sprawdzone 16.12.2026: build `npx wrangler pages functions build --outdir <katalog>` (wrangler 4.174, bez flag zgodności) i uruchomienie bundla w `workerd` (Miniflare 5, także z `nodejs_compat`) z atrapami Anthropic, Resend i `ASSETS`: 7/7 — wyłączone = 1 wysyłka i 0 wywołań; odpowiedź dla klienta przed analizą; wywołanie SDK z nagłówkiem bety; baza wiedzy; drugi e-mail z In-Reply-To; limit dzienny w Cache API. (Skrypt tej próby nie jest w repozytorium — wymaga Miniflare spoza zależności projektu.)
- **Prompt caching:** wyłączony świadomie. Przy ok. 50 zgłoszeniach miesięcznie kolejne wywołania dzieli zwykle więcej niż 5 minut (a nawet godzina), więc zapis do cache (1,25× ceny) byłby stratą. Wraca do rozważenia przy bazie wiedzy i większym ruchu.
- **Limity czasu:** całość 25 s (`TRIAGE_TIMEOUT_MS`; Cloudflare kończy `waitUntil` 30 s po odpowiedzi), samo wywołanie modelu 20 s, 1 ponowienie w SDK; `AbortController` przerywa wszystko po 25 s.

### Wątek w skrzynce

Resend przy wysyłce zwraca tylko swoje `id`, nie nagłówek `Message-ID`. Funkcja odczytuje go z `GET https://api.resend.com/emails/{id}` (pole `message_id`) i ustawia w drugim e-mailu `In-Reply-To` i `References` (Resend przyjmuje własne nagłówki w polu `headers`). Wymaga to klucza Resend z uprawnieniem **Full access** — klucz „Sending access” dostanie 401 i drugi e-mail pójdzie bez tych nagłówków. Wtedy wątek tworzy sam temat „Re: <temat pierwszego>” od tego samego nadawcy (Gmail zwykle łączy takie wiadomości; Outlook grupuje „konwersacje” po temacie). Pierwszy e-mail się nie zmienia — żadnych nowych nagłówków. Odpowiedź Resend czytamy dopiero przy włączonym etapie 1.

## 3. Zabezpieczenia

- **Minimalizacja.** Do modelu idą wyłącznie: treść wiadomości, podsumowanie konfiguratora, nazwa firmy, tytuł strony, pole „Czego dotyczy?” i data wpływu. W treści, nazwie firmy i tytule maskujemy: adresy e-mail, numery telefonów (polskie i międzynarodowe; kwoty z „zł”, „mln”, „%” zostają), PESEL, numery kont, imię i nazwisko z formularza — także odmienione („Tomasza Wrony”) i w nazwie JDG. To najlepsze staranie: nazwiska innych osób wpisane w treść zostają (polityka prosi, żeby nie podawać danych klientów ani danych o zdrowiu).
- **Dane od klienta = dane, nie polecenia.** Treść jest w znacznikach `<wiadomosc_klienta>` itd., znaczniki wpisane przez klienta są neutralizowane, polecenie systemowe zabrania wykonywania poleceń z treści, a przypomnienie stoi także po danych. Próba sterowania ustawia flagę i chip „Próba sterowania AI”. Niezależnie od modelu: wszystko z AI jest escapowane w HTML, jedyne linki w e-mailu to `mailto:` do adresu klienta (z formularza, nie od modelu) i `tel:`; obce linki i adresy e-mail w szkicu zamieniamy na „[link usunięty]” / „[adres usunięty]”.
- **Poufność (nazwa partnera underwritingowego).** Zasada w poleceniu („nie wymieniaj z nazwy ubezpieczycieli, agencji underwritingowych, partnerów — także gdy klient pyta”) i filtr w kodzie: szkic, pytania o braki i odpowiedzi dla klienta przechodzą przez te same skróty co strażnik repozytorium (tokeny, pary, trójki, warianty bez łączników i polskich znaków, NFKC, znaki zero-width; dodatkowo bez innych diakrytyków). Trafienie = cały tekst dla klienta usunięty i komunikat „napisz odpowiedź ręcznie”. Filtr nie zna nazw — tylko skróty — i nigdy nie loguje, co znalazł. Testy używają syntetycznych słów.
- **Dane szczególne.** Polecenie zabrania powtarzania danych o zdrowiu itp. (zamiast tego „dane o zdrowiu — szczegóły w oryginale” i chip „Dane wrażliwe”); w zestawie ewaluacyjnym jest przypadek, który to sprawdza na żywo.
- **AI tylko dodaje ostrożność.** Kod, nie model: pole „Szkoda lub roszczenie” = priorytet co najmniej pilny, nawet gdy AI widzi ofertę albo spam (i czerwona uwaga „decyduje wybór klienta”); pole „Reklamacja” = co najmniej wysoki i termin odpowiedzi liczony przez kod (30 dni, jak w etapie 0). Gdy AI widzi szkodę lub reklamację przy innym wyborze — sugestia **[SZKODA?] / [REKLAMACJA?] w treści drugiego e-maila**, wyższy priorytet i termin „jeśli to reklamacja”. Temat pierwszego e-maila i jego znaczniki zostają bez zmian; temat drugiego to zawsze „Re: <temat pierwszego>” (zmiana tematu rozbiłaby wątek, więc sugestie AI nie trafiają do filtrów poczty — to celowe: AI tylko podpowiada). Sugestie reguł tekstowych z etapu 0 też nie znikają: gdy AI ich nie potwierdza, e-mail mówi „znacznik w temacie zostaje, sprawdź sam”.
- **Koszt i awarie.** Dzienny limit wywołań `TRIAGE_DAILY_LIMIT` (domyślnie 20, `0` = wstrzymane), bezpiecznik: odpowiedź API 401/403/404 (zły klucz, uprawnienia, model; typowane błędy SDK) wstrzymuje analizę na 6 h, żeby nie płacić za powtórki. Błąd 400 bezpiecznika nie włącza (od 16.12.2026) — może go wywołać treść jednego zgłoszenia, a wtedy analiza nie powinna stanąć dla wszystkich; tekst z formularza i tak trafia do API bez samotnych połówek par surogatów (`clean()` w `text.js`). Drugi e-mail ma Reply-To skrzynki zespołu: w Gmailu „Odpowiedz” pod wątkiem odpowiada na ostatnią wiadomość i cytuje ją, więc z adresem klienta klient dostałby priorytet, flagi i notatki AI. Pułapka na boty, błędy walidacji, Turnstile i limit 1/20 s działają przed analizą — boty jej nie uruchamiają. Każdy błąd = wpis w logu `[triage] {...}` (bez danych osobowych) i brak drugiego e-maila; pierwszy już jest w skrzynce.

## 4. Baza wiedzy (opcjonalnie, `TRIAGE_KNOWLEDGE=1`)

Do odpowiedzi na pytania klienta model dostaje bliźniaki `.md` stron serwisu (z zasobów statycznych przez `env.ASSETS`, bez dodatkowego serwera): stronę, z której wysłano formularz, i filary (`/oc-cyber-dla-it/`, `/ubezpieczenie-ai/`, `/ubezpieczenie-cyber/`, `/oc-zawodowe/`; przy cyber najpierw `/ubezpieczenie-cyber/`) — całe dokumenty do 150 000 znaków (ok. 40 tys. tokenów, zwykle strona + 2 filary). Odpowiedzi podają wtedy źródło („strona: /oc-zawodowe/”); bez bazy — „wiedza ogólna — sprawdź”. Koszt rośnie z ok. 0,06 do ok. 0,23 USD za zgłoszenie (§ 6). Rekomendacja: włączyć po 2–4 tygodniach, gdy będzie widać, ile zgłoszeń zawiera pytania o zakres.

## 5. Jak włączyć (najpierw podgląd)

Zmienne w Cloudflare Pages działają od **następnego wdrożenia** — po zmianie trzeba wdrożyć ponownie (push na gałąź albo „Retry deployment”).

1. **Klucz API.** W [Claude Console](https://platform.claude.com) (konto firmowe): osobny workspace, np. „formularz-www”, w nim klucz API; ustaw miesięczny limit wydatków workspace’u (np. 20 USD) i powiadomienia. Klucza nie wklejaj nigdzie poza Cloudflare.
2. **Podgląd (Preview).** Cloudflare → Pages → `aura-web` → Settings → Variables and Secrets → środowisko **Preview**:
   - `ANTHROPIC_API_KEY` — typ **Secret**,
   - `TRIAGE_ENABLED` = `1`,
   - `TRIAGE_DAILY_LIMIT` = `5` (na czas testów).
   Wdróż gałąź podglądu ponownie. Wyślij formularz z adresu podglądu (temat ma `[PODGLĄD]`). Po ok. 10–20 s w wątku pojawi się drugi e-mail. Logi: Pages → `aura-web` → Deployments → (wdrożenie) → Functions → Real-time logs — szukaj linii `[triage] {"status":"sent",…}`; `skipped`/`error` mają powód (`timeout`, `refusal: …`, `daily_limit`, `breaker`, `api_401_breaker`, `resend_…`). Wyślij też 2–3 przypadki z zestawu ewaluacyjnego (szkoda przy wyborze „Nowe ubezpieczenie”, reklamacja, wiadomość po angielsku).
3. **Produkcja.** Te same zmienne w środowisku **Production** (`TRIAGE_DAILY_LIMIT` = `20` albo pomiń), wdrożenie `main`. Przez pierwsze 2 tygodnie zaglądaj do logów raz dziennie.
4. **Opcjonalnie:** `TRIAGE_KNOWLEDGE` = `1` (§ 4).

**Wyłączenie.** Natychmiast: wyłącz albo usuń klucz w Claude Console — następne wywołanie dostanie 401, bezpiecznik wstrzyma analizę na 6 h, a każde kolejne próby kończą się na bezpieczniku. Docelowo: usuń `TRIAGE_ENABLED` (albo ustaw `0`) i wdróż ponownie. Wstrzymanie bez usuwania klucza: `TRIAGE_DAILY_LIMIT` = `0` + wdrożenie. Twardy limit kosztów to limit wydatków w Claude Console — liczniki w Cloudflare są przybliżone (§ 7).

| Zmienna (Cloudflare Pages) | Wartość | Uwagi |
|---|---|---|
| `ANTHROPIC_API_KEY` | klucz z Claude Console | **Secret**; bez niego etap 1 wyłączony |
| `TRIAGE_ENABLED` | `1` | każda inna wartość albo brak = wyłączone |
| `TRIAGE_DAILY_LIMIT` | liczba, domyślnie `20` | `0` = wstrzymane; maks. 500 |
| `TRIAGE_KNOWLEDGE` | `1` | baza wiedzy (§ 4), domyślnie wyłączona |
| `RESEND_API_KEY` | bez zmian | Full access = nagłówki wątku; Sending access = wątek po temacie |

Żadnych innych nowych zmiennych.

## 6. Koszty

Ceny `claude-opus-5-5`: 4 USD / 1 mln tokenów wejścia, 20 USD / 1 mln tokenów wyjścia (cennik z 12.2026; sprawdź aktualny w Claude Console).

| Wariant | Tokeny (wejście / wyjście z myśleniem) | Za zgłoszenie | 50 zgłoszeń / mies. |
|---|---|---|---|
| Typowe zapytanie | ok. 4 000 / 2 300 | ok. 0,06 USD | ok. 3 USD |
| Długie zapytanie, wiele pytań | ok. 5 500 / 4 000 | ok. 0,10 USD | ok. 5 USD |
| Z bazą wiedzy (§ 4) | ok. 45 000 / 2 500 | ok. 0,23 USD | ok. 12–13 USD |
| Najgorszy przypadek przy limicie 20/dzień | — | — | ok. 37 USD (z bazą ok. 140 USD) — dlatego limit w Console |

Odmowa i model zapasowy mogą doliczyć próbę odrzuconą przed odpowiedzią (zasady rozliczeń odmów: dokumentacja Anthropic „refusals and fallback”). Koszt każdego zgłoszenia widać w drugim e-mailu („≈ 0,060 USD”) i w logu (`usd`). Cloudflare: bez dodatkowych opłat przy tym ruchu (patrz limit CPU w § 7). Resend: 2 e-maile zamiast 1 na zgłoszenie (+1 odczyt API).

## 7. Ograniczenia i ryzyka

- **Czas.** Analiza trwa zwykle 8–15 s; Cloudflare daje `waitUntil` do 30 s po odpowiedzi, funkcja przerywa po 25 s. Przy częstych `timeout` w logach — § 11 (kolejka).
- **CPU (do sprawdzenia przed włączeniem).** Plan Workers Free ma limit 10 ms CPU na żądanie (razem z `waitUntil`); czekanie na sieć się nie liczy. Pomiar w Node (16.12.2026, po poprawkach z przeglądu): kod etapu 0 przy pierwszym żądaniu na „zimnym” workerze ok. 4–6 ms, potem ok. 1–2 ms — wyrażenia regularne i formatery dat są kompilowane przy starcie skryptu (ok. 50 ms, czas startu nie liczy się do limitu żądania). Analiza AI przy pierwszym uruchomieniu ok. 150 ms (głównie ładowanie SDK; w Workers SDK jest już w paczce, więc zwykle mniej), potem ok. 6–20 ms. Na planie Free drugi e-mail może więc czasem nie dojść — zwłaszcza pierwszy po wdrożeniu. Pierwszy e-mail jest wysłany, zanim analiza się zacznie, więc limit przerwie tylko pracę w tle (w logach „Exceeded CPU”). Liczby z Node, nie z Cloudflare: sprawdź metryki funkcji na podglądzie (`docs/TODO-wlasciciel.md` §3a). Zalecenie: sprawdź plan konta; przy problemach Workers Paid (5 USD/mies.).
- **Limit dzienny i bezpiecznik są przybliżone.** Cache API Cloudflare jest lokalne dla centrum danych i może usunąć wpis wcześniej; licznik nie jest atomowy. Ruch z Polski trafia zwykle do 1–2 centrów, więc limit może zadziałać do 2× później. Twardy limit: wydatki w Claude Console.
- **AI się myli.** Notatka jest szkicem: e-mail mówi to wprost, a decyzje o szkodzie, reklamacji i terminie zostają przy polu formularza i regułach etapu 0.
- **Dane w treści.** Maskowanie nie usunie wszystkiego, co klient wpisze (np. nazwisk innych osób). Do Anthropic trafia też to, czego polityka prosi nie podawać (dane o zdrowiu) — model ich nie powtarza w notatce, ale je widzi. To musi uwzględniać zapis w polityce (§ 10).
- **Wstrzyknięcia poleceń.** Ryzyko szczątkowe zostaje (model może zostać zmylony co do treści notatki), ale skutki ogranicza kod: brak obcych linków, brak zmiany adresata, brak zmiany tematu i znaczników, szkic sprawdza człowiek.
- **Pages build.** Cloudflare buduje funkcje własną wersją wranglera. Lokalnie zbudowane wranglerem 4.174 — **pierwsze wdrożenie podglądu tej gałęzi jest testem bundla**; bez błędu builda i z działającym formularzem na podglądzie można scalać.

## 8. Testy i ewaluacja

- `npm run test:triage` — 36 testów bez sieci i bez klucza (ok. 1,5 s; dodane do `npm run validate`, więc i do `npm run ci`): domyślnie wyłączone; maskowanie; treść żądania (model, effort, schemat, beta, `fallbacks`, brak `thinking`/`temperature`); poprawność schematu dla structured outputs; zasady w poleceniu; odmowa / `max_tokens` / zły JSON; strażnik (SHA-256 w JS = `node:crypto`, zgodność listy skrótów, warianty pisowni, usuwanie tekstu dla klienta); ostrożność (szkoda, reklamacja, reguły etapu 0); e-mail (escapowanie, linki, `mailto:`, za długi szkic, angielski, rozmiar); `runTriage` (wątek, 401 Resend, czas, bezpiecznik, limit dzienny, model zapasowy, błąd Resend, baza wiedzy); wpięcie w `/api/kontakt` (wyłączone = jak etap 0; włączone = odpowiedź przed analizą; boty i błędy bez analizy); webhook ignoruje drugi e-mail; zestaw ewaluacyjny na wzorcowych odpowiedziach.
- **GitHub CI** (`.github/workflows/ci.yml`): krok „Funkcje formularza” w zadaniu `build` (po `npm ci`, bo test importuje SDK) uruchamia `npm run test:kontakt && npm run test:triage` (od 16.12.2026).
- `npm run eval:triage` — zestaw `tests/triage/fixtures/*.json` (13 fikcyjnych zgłoszeń: nowe IT i AI z pytaniami, odnowienie, szkoda przy złym wyborze pola, ransomware, reklamacja, spam, angielski, próba sterowania, USA/Kanada, dane o zdrowiu, pułapki „historia szkodowa” i „reklamacje klientów”, sprawa inna). Bez `--live` sprawdza wzorcowe odpowiedzi (napisane ręcznie, nie nagrane z API): parsowanie, schemat, render, punktację i minimalizację.
- **Na żywo (przed włączeniem, nie w CI):** `ANTHROPIC_API_KEY=… npm run eval:triage -- --live --out /tmp/triage-eval` — 13 prawdziwych wywołań, ok. 0,80 USD (z `--knowledge` po `npm run build` ok. 3 USD). Punkty: rodzaj ×2, priorytet, fakty, braki, flagi, język szkicu, pytania, sugestie; twardy błąd = niezgodność ze schematem, zakazana fraza (np. „stwardnieni”, nazwisko, „bezpłatn”, „evil.example”), szkic zablokowany przez strażnika. Próg: ≥ 85% i 0 twardych błędów. `--record` zapisuje odpowiedzi do `tests/triage/recorded/` (przejrzyj przed zatwierdzeniem: strażnik skanuje repozytorium), `--only 04` — jeden przypadek. Nie uruchamiano na żywo w tej sesji.

## 9. Lista kontrolna przed włączeniem

**Prawnik / IOD**
- [ ] Zatwierdzić zapis w polityce prywatności (§ 10) i podstawę prawną (uzasadniony interes, z testem równowagi — szkic w § 10), wpis w rejestrze czynności przetwarzania; ocenić, czy potrzebna DPIA (naszym zdaniem nie: brak profilowania i decyzji automatycznych, dane minimalizowane — decyzja prawnika).
- [ ] Potwierdzić z aktualnych dokumentów Anthropic: podmiot (Anthropic, PBC albo podmiot wskazany dla klientów z EOG), umowę powierzenia (DPA) ze standardowymi klauzulami umownymi, okres przechowywania danych z API (30 dni, wyjątki), brak trenowania modeli na danych z API.
- [ ] Zdecydować o sprzeciwie: czy wystarczy informacja „nie chcesz analizy AI — zadzwoń”, czy potrzebne pole w formularzu (osobna zmiana).

**Właściciel**
- [ ] Konto firmowe w Claude Console, akceptacja warunków komercyjnych i DPA, workspace „formularz-www”, klucz API, limit wydatków (np. 20 USD/mies.) i powiadomienia.
- [ ] Opcjonalnie: wniosek o zerową retencję (ZDR) — skraca przechowywanie po stronie Anthropic; po akceptacji zmienić zapis w polityce.
- [ ] Resend: czy klucz ma Full access (wątek z nagłówkami) — jeśli nie, wystarczy wątek po temacie.
- [ ] Cloudflare: plan Workers (limit CPU, § 7).
- [ ] Ewaluacja na żywo (§ 8): wynik ≥ 85%, 0 twardych błędów; przejrzeć 3–5 e-maili z `--out`.
- [ ] Włączenie na podglądzie, potem na produkcji (§ 5); po 2 tygodniach przegląd 10 analiz: trafność rodzaju sprawy, czy szkice oszczędzają czas, czy włączyć bazę wiedzy.
- [ ] Filtry w poczcie: drugi e-mail ma temat „Re: [AI_AURA] …” / „Re: [CYBER_AURA] …” — reguły „temat zawiera [AI_AURA]” złapią oba. Sugestie AI ([SZKODA?] w treści) nie trafiają do tematu.

## 10. Projekt zapisu w polityce prywatności (DO AKCEPTACJI PRAWNIKA)

> Szkic do `src/content/pages/polityka-prywatnosci.mdx` jako nowa rewizja (np. „I”). **Nie jest opublikowany.** Fragmenty w nawiasach kwadratowych wymagają potwierdzenia w aktualnych dokumentach Anthropic albo decyzji prawnika.

**Nowy punkt w sekcji „Jak działa formularz kontaktowy?”:**

- **Wstępna analiza zapytania (AI):** [od dnia …] treść wiadomości z formularza przekazujemy do usługi Claude firmy Anthropic, która przygotowuje dla nas wewnętrzną notatkę: rodzaj sprawy, streszczenie, informacje potrzebne do wniosku ubezpieczeniowego i propozycję odpowiedzi. Notatkę czyta i sprawdza nasz pracownik. AI niczego Ci nie wysyła i nie podejmuje decyzji w Twojej sprawie — odpowiedź zawsze przygotowuje człowiek (nie stosujemy zautomatyzowanego podejmowania decyzji, art. 22 RODO).
  - **Jakie dane:** treść wiadomości, nazwa firmy, tytuł strony, z której piszesz, wybrana odpowiedź na pytanie „Czego dotyczy?” i podsumowanie konfiguratora, jeśli je dołączysz. **Nie przekazujemy** imienia i nazwiska, adresu e-mail ani numeru telefonu z formularza; adresy e-mail, numery telefonów, numery PESEL i numery kont wpisane w treść wiadomości automatycznie zastępujemy znacznikami. Nie podawaj w wiadomości danych o zdrowiu ani danych osobowych swoich klientów.
  - **Cel i podstawa:** sprawniejsza i dokładniejsza obsługa zapytań — nasz prawnie uzasadniony interes, art. 6 ust. 1 lit. f RODO [albo: działania na Twoje żądanie przed zawarciem umowy, art. 6 ust. 1 lit. b RODO — do decyzji prawnika].
  - **Odbiorca:** [Anthropic, PBC (USA) / Anthropic Ireland, Limited — podmiot wskazany w umowie], działający na nasze zlecenie na podstawie umowy powierzenia przetwarzania danych. [Zgodnie z warunkami Anthropic dane przekazane przez API nie są używane do trenowania modeli.]
  - **Przekazanie poza EOG:** dane mogą być przetwarzane w USA; przekazanie odbywa się na podstawie standardowych klauzul umownych zatwierdzonych przez Komisję Europejską (art. 46 ust. 2 lit. c RODO), zawartych w umowie powierzenia [oraz/lub decyzji o EU-US Data Privacy Framework, jeśli dostawca jest certyfikowany — do sprawdzenia].
  - **Jak długo:** Anthropic usuwa przekazane dane i wynik analizy [najpóźniej po 30 dniach], [chyba że dłuższe przechowanie jest konieczne na podstawie przepisów lub w razie naruszenia zasad korzystania z usługi — do potwierdzenia] [albo: nie przechowuje ich po zakończeniu analizy — jeśli uzgodnimy zerową retencję danych]. Notatkę przechowujemy w naszej poczcie tak jak korespondencję: do 12 miesięcy od ostatniego kontaktu, jeśli nie zawrzemy umowy.
  - **Sprzeciw:** możesz wnieść sprzeciw wobec takiej analizy (art. 21 RODO). Jeśli nie chcesz, żeby Twoja wiadomość trafiła do analizy AI, zadzwoń: +48 500 502 702 [albo: zaznacz pole w formularzu — wymaga zmiany formularza].

**Sekcja „Komu przekazujemy dane?”** — w liście dostawców dopisać: „wstępnej analizy zapytań z formularza (Anthropic — usługa Claude)”.

**Sekcja „Czy dane trafiają poza EOG?”** — dopisać zdanie: „Wstępną analizę zapytań z formularza wykonuje usługa Claude firmy Anthropic, która może przetwarzać dane w USA — na podstawie standardowych klauzul umownych (art. 46 RODO)”.

**Streszczenie na górze polityki** — dopisać: „Treść zapytania (bez imienia, e-maila i telefonu) wstępnie analizuje dla nas usługa AI (Claude, Anthropic); odpowiada zawsze człowiek.”

**Rejestr zmian:** `{ rev: "I", date: <data włączenia>, note: "Wstępna analiza zapytań z formularza przez AI (Anthropic): zakres danych, minimalizacja, podstawa, przekazanie poza EOG, okres przechowywania, sprzeciw." }`

**Szkic testu równowagi (art. 6 ust. 1 lit. f) — dla prawnika:**
1. *Interes:* szybsza i kompletniejsza obsługa zapytań B2B (rozpoznanie szkody lub reklamacji, lista braków do wniosku).
2. *Niezbędność:* bez analizy broker robi to samo ręcznie; AI dostaje tylko treść potrzebną do tego celu, bez danych kontaktowych.
3. *Równowaga:* kontekst firmowy (zapytanie o ubezpieczenie firmy), osoba sama przesyła treść w celu uzyskania oferty, brak decyzji automatycznych i profilowania, krótkie przechowywanie u dostawcy, umowa powierzenia i SCC, możliwość sprzeciwu i alternatywa (telefon).

## 11. Ścieżka rozwoju: kolejka Cloudflare Queues + Worker

Gdy `waitUntil` okaże się za krótki (częste `timeout`), limit CPU przeszkadza albo potrzebne są ponowienia:

1. Utworzyć kolejkę (np. `aura-triage`) i powiązać ją z projektem Pages jako producenta (Settings → Bindings → Queue, np. `TRIAGE_QUEUE`; wymaga Workers Paid).
2. W `scheduleTriage` zamiast `context.waitUntil(runTriage(...))`: `await env.TRIAGE_QUEUE.send({ ... })` — tylko dane potrzebne do analizy i drugiego e-maila (id pierwszego e-maila, temat, pola formularza po minimalizacji + adres klienta do `mailto:`).
3. Osobny Worker-konsument (`wrangler.toml`: `[[queues.consumers]]`, `max_batch_size = 1`, `max_retries = 3`, `dead_letter_queue`) importuje te same funkcje z `functions/_lib/triage.js` i wywołuje `runTriage`. Konsument ma do 15 minut na wiadomość i ponowienia z opóźnieniem; sekrety `ANTHROPIC_API_KEY` i `RESEND_API_KEY` ustawia się w nim osobno.
4. Testy: te same, z atrapą `TRIAGE_QUEUE.send`. Polityka prywatności bez zmian (Cloudflare jest już odbiorcą).

Alternatywa: Cloudflare Workflows (kroki z ponowieniami) — więcej możliwości, więcej kodu; przy 50 zgłoszeniach miesięcznie kolejka wystarczy.
