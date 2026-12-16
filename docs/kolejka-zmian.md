# Kolejka zmian od właściciela (do wdrożenia razem, na sygnał)

Status: **WDROŻONE 5.11.2026** (punkty 1–8, gałąź `claude/aura-consulting-redesign-fX1bn`, podgląd Cloudflare Pages). Kolejne zmiany dopisujemy poniżej jako nowe punkty.

Punkty 13–15 (16.12.2026, polecenie: „wykonaj etap 0, opracuj etap 1 (to co można, a i tak byłoby zrobione), GA4 – rób jak trzeba, baner i zmiana polityki”): 13 i 14 gotowe w gałęzi, 15 przygotowany i **wyłączony**.

## 1. Rejestr zmian — poza widokiem użytkownika (zgłoszone 4.11.2026)

„Rejestr zmian” nie jest istotny dla czytelników. Do wyboru: skasować z publicznych stron albo przenieść do panelu admina.

- Usunąć blok „Rejestr zmian” (`RevisionLog`) ze wszystkich publicznych stron i z bliźniaków `.md`.
- Dane `changelog` zostają w plikach treści i w historii git (do panelu admina, jeśli powstanie).
- Do decyzji przy wdrożeniu: tylko ukryć (rekomendacja na teraz) czy zbudować prosty panel admina.
- **Wdrożone (5.11):** blok usunięty ze wszystkich stron i bliźniaków `.md` (komponent `RevisionLog` skasowany); `changelog` zostaje w plikach treści i w git. Panelu admina nie budujemy.

## 2. Kontakt tylko: telefon albo formularz (zgłoszone 4.11.2026)

„W KONTAKT — dzwoń pod numer albo wyślij wiadomość przez formularz. WSZĘDZIE MA IŚĆ PRZEZ FORMULARZ.”

- Blok kontaktu na wszystkich stronach: zostają **telefon** i **formularz**. Usunąć: adres e-mail do zapytań, przyciski „Napisz e-mail”, „Kopiuj adres”, „Kopiuj szablon wiadomości” i szablon wiadomości.
- `/kontakt/`: „Zadzwoń pod numer albo wyślij wiadomość przez formularz”.
- Konfigurator: usunąć „Wyślij e-mailem” (mailto) — zostaje „Wyślij konfigurację formularzem” i „Kopiuj podsumowanie”.
- Teksty na stronach, FAQ, „W skrócie”, `llms.txt`, nagłówki bliźniaków `.md` („Analiza ryzyka: cyber@…”), stopka, JSON-LD `contactPoint`: zamiast e-maila — telefon i link do formularza.
- Do sprawdzenia przy wdrożeniu (zgodność):
  - `/reklamacje/` — ustawa o rozpatrywaniu reklamacji wymaga wskazania kanału elektronicznego; zostawić e-mail albo wskazać formularz jako kanał elektroniczny (decyzja właściciela/prawnika).
  - `/polityka-prywatnosci/` — kontakt w sprawach danych: `warszawa@auraconsulting.pl` zostaje (decyzja 3.11).
  - Komunikaty błędów formularza (fallback „napisz na …”) — zamienić na telefon.
- **Wdrożone (5.11):** na wszystkich stronach tylko telefon i formularz (Resend, temat z tytułem strony). `/reklamacje/` — kanał elektroniczny = formularz (do potwierdzenia przez prawnika, `docs/TODO-wlasciciel.md`); temat zgłoszenia z „reklamac…” dostaje prefiks `[REKLAMACJA]`, z „szkod…” — `[SZKODA]`. *(Od 16.12.2026 znaczniki pochodzą z pola „Czego dotyczy?” — punkt 13.)* E-mail zostaje tylko w polityce prywatności (`warszawa@auraconsulting.pl`).

## 3. Grafika przy każdym odnośniku do arkusza — układy scalone (zgłoszone 4.11.2026)

„Wszystkie odnośniki do ARKUSZA na każdej stronie powinny mieć graficzny układ. Może układy scalone?”

- Każda karta-odnośnik do innej strony (filary, karty katalogu, artykuły, „Powiązane”, blog, strona główna) dostaje u góry grafikę ~360×190 w stylu rysunku technicznego elektroniki: obudowa QFP z wyprowadzeniami (filary: piny = moduły ochrony), ścieżki PCB z przelotkami (karty katalogu: przebieg ryzyka), matryca BGA / schemat blokowy (artykuły).
- Grafiki generowane w buildzie jako SVG (deterministycznie z adresu strony + kilka parametrów w frontmatterze: etykiety pinów, odcinek „awarii” na czerwono), bez zewnętrznych plików i bez JS; w `.md` pomijane.
- Liczby na grafikach tylko ilustracyjne i oznaczone jako takie albo bez liczb (np. „+840%” ze szkicu nie przechodzi do produkcji bez źródła).
- Szkic: /tmp/claude-0/-home-user-ac/0bc40d0e-8893-50b3-bc04-721fdb574803/scratchpad/ic-mock/karty-uklady-scalone.png
- Do decyzji właściciela: tylko karty-odnośniki czy także rysunki hero (dziś: rysunki złożeniowe „zespołu”) w tym samym języku układów scalonych.
- **Wdrożone (4.11):** miniatura 360×190 u góry każdej karty-odnośnika (`SheetCard`, blog) jako plik `/fig/<ścieżka>.svg` z buildu (`<img loading="lazy">`, ≈ 3 KB gz), bez liczb; hero bez zmian. Opis: `docs/CONVENTIONS.md` §6 „Rysunki izometryczne”.

## 4. Więcej 3D — rysunki izometryczne „rozstrzelone” (zgłoszone 4.11.2026)

Właściciel: pełna zgoda na koncepcję rysunków złożeniowych/rozstrzelonych, „ale może coś bardziej w 3D?”.

- Kierunek A (rekomendowany): rzut izometryczny (3D w linii, SVG): program ubezpieczenia jako układ scalony rozłożony na warstwy — płytka (działalność, umowy) → kulki BGA (terytorium PL/UE/USA) → podłoże (limity) → rdzeń (OC + cyber + AI) → pokrywa (wyłączenia). Warstwy „rozjeżdżają się” przy przewijaniu / najechaniu, kliknięcie warstwy otwiera opis (jak dziś części rysunku). Lekkie, bez WebGL, działa na telefonie.
- Kierunek B (opcjonalnie, tylko hero strony głównej): prawdziwy model 3D obracany myszą (WebGL), w stylu linii technicznej, ładowany dopiero po wejściu na stronę; statyczny rysunek jako zapas. Większy koszt (~150 KB JS) i wydajność.
- Spójnie z punktem 3: karty-odnośniki jako miniatury izometryczne tych samych „układów”.
- **Wdrożone (4.11):** kierunek A — generator `src/lib/iso` (motywy: stos warstw, QFP, ścieżki PCB, matryca BGA; ziarno z adresu strony). Warstwy rozsuwają się raz przy wejściu w widok (CSS, bez ruchu przy `prefers-reduced-motion`); bez klikania warstw. Kierunek B (WebGL) — nie.
- Szkic: /tmp/claude-0/-home-user-ac/0bc40d0e-8893-50b3-bc04-721fdb574803/scratchpad/iso-mock/izometria-uklad.png

## 5. Zakres nowych grafik: tylko tam, gdzie dziś nie ma żadnej (zgłoszone 4.11.2026)

„Te nowe elementy dodaj do obszarów, gdzie nie ma jeszcze żadnych grafik.”

- **Bez zmian:** istniejące rysunki zostają (hero: strona główna, 4 filary, `/ubezpieczenia/`, `/rynek-lloyds/`). Nie zastępujemy ich układami scalonymi.
- **Nowe grafiki (izometryczne układy scalone, punkty 3–4) tam, gdzie dziś brak:**
  - 12 kart katalogu (`/ubezpieczenia/*`) — rysunek w nagłówku karty,
  - 8 artykułów bloga i 2 arkusze regulacji (AI Act, PLD) — rysunek w nagłówku,
  - `/ubezpieczenie-ai/ai-w-firmie/`,
  - `/wiedza/` (blog), `/slownik/`, `/kontakt/`, `/o-nas/`, `/zespol/marek-ciesla/`,
  - wszystkie karty-odnośniki do arkuszy (strona główna, „Powiązane”, blog, katalog) — miniatura u góry karty.
- Strony prawne (`/informacje-o-brokerze/`, `/reklamacje/`, `/polityka-prywatnosci/`) — do decyzji przy wdrożeniu; rekomendacja: bez grafiki albo tylko mała, spokojna miniatura.
- **Wdrożone (4.11):** rysunek w nagłówku (obok „W skrócie”) na wszystkich stronach z listy; strony prawne — bez rysunku w nagłówku, na kartach spokojna miniatura bez podpisów. Etykiety z treści strony (moduły z tabeli zakresu, „Wyłączenia”), dla regulacji i `/o-nas/` — `iso` we frontmatterze.

## 6. Tło: delikatnie dryfująca siatka „neuronów” (zgłoszone 4.11.2026)

„Czy w tle może coś latać? Delikatnie, jakby jakaś siatka, à la neurony?”

- Jedna warstwa `<canvas>` pod treścią: punkty (węzły) wolno dryfują, łączą się cienkimi liniami, gdy są blisko; linie grafitowe ~10% krycia, część węzłów w błękicie kreślarskim z delikatnym „pulsem”. Tło nadal białe.
- Czytelność: karty, tabele, formularz i tabliczki mają białe tło, więc siatka nie przechodzi pod tekstem.
- Wydajność i dostępność: skrypt ~1–2 KB, pauza w nieaktywnej karcie i poza ekranem, mniejsza gęstość na telefonie, wyłączona przy `prefers-reduced-motion` i trybie oszczędzania danych; bez wpływu na CSP (osobny plik).
- **Decyzja (4.11):** na całym serwisie, **z reakcją na kursor** (węzły przy kursorze łączą się mocniej i lekko do niego ciążą; na dotyku bez reakcji).
- Szkic (nagranie 8 s): /tmp/claude-0/-home-user-ac/0bc40d0e-8893-50b3-bc04-721fdb574803/scratchpad/net-mock/tlo-siatka-neuronow.mp4
- **Wdrożone (5.11):** `src/scripts/neural-bg.ts` (≈ 1,5 KB gz) na całym serwisie, reakcja na kursor tylko przy myszy; pauza poza kartą, wyłączone przy `prefers-reduced-motion` i oszczędzaniu danych.

## 7. Autor tylko przy artykułach (zgłoszone 4.11.2026)

„Przy opisie rozwiązań ubezpieczeniowych nie podawaj autora. Autor pojawia się przy artykułach.”

- **Bez autora** (tabliczka, JSON-LD `author` zamiast osoby → organizacja): filary (`/oc-cyber-dla-it/`, `/ubezpieczenie-ai/` + „AI w firmie”, `/ubezpieczenie-cyber/`, `/oc-zawodowe/`), 12 kart katalogu, `/ubezpieczenia/`, `/rynek-lloyds/`, `/slownik/` oraz strony firmowe i prawne (tam już nie ma).
- **Z autorem** (Marek Cieśla, link do profilu): artykuły bloga `/wiedza/*` i arkusze regulacji `/regulacje/*` (pokazywane na blogu jak artykuły).
- Nota „Jak powstał ten tekst” (AI) — zostaje przy artykułach; przy rozwiązaniach jako krótka informacja redakcyjna bez osoby.
- **Wdrożone (5.11):** autor (tabliczka + JSON-LD `Person`) tylko na `/wiedza/*` i `/regulacje/*`; pozostałe strony — organizacja jako autor.

## 8. Daty publikacji artykułów: co 2 dni (zgłoszone 4.11.2026)

„Artykuły muszą mieć inną datę publikacji. Zróbmy co 2 dni.”

- Każdy artykuł dostaje własną datę `published`, kolejne co 2 dni (8 artykułów + 2 arkusze regulacji = 10 pozycji ≈ 20 dni).
- **Interpretacja przyjęta do wdrożenia:** harmonogram „w przód” od dnia startu — artykuł z datą w przyszłości nie trafia do serwisu, sitemap, RSS i `llms.txt`, dopóki jego dzień nie nadejdzie; codzienny automatyczny rebuild (Cloudflare: hook wdrożenia + zadanie cron po stronie Cloudflare, bez sekretów w GitHubie) publikuje kolejny artykuł. Nie cofamy dat w przeszłość (daty w danych strukturalnych muszą być prawdziwe).
- Warunek: artykuł zatwierdzony przez autora; niezatwierdzony nie wchodzi do harmonogramu.
- Kolejność do ustalenia przy wdrożeniu (propozycja: najpierw teksty pod frazy „OC dla IT” i „OC/cyber dla AI”: OC programisty B2B → LLMjacking → USA i Kanada → Tech E&O → klient wymaga OC → AI Act a ubezpieczenie → ransomware 2.0 → PLD a software house → regulacje AI Act, PLD).
- **Wdrożone (4.11):** daty od 05.11 do 23.11.2026 w tej kolejności (tabela: `docs/TODO-wlasciciel.md` §3b); jedna reguła publikacji `isLive` (`src/lib/routes.ts`); podgląd z etykietą „Zaplanowano”. Codzienny rebuild: workflow GitHub `daily-publish` (pusty commit na `main` przez `GITHUB_TOKEN`, bez sekretów) zamiast hooka i crona po stronie Cloudflare. Artykuły zostają szkicami do zatwierdzenia.

## 9. Drobne poprawki (zgłoszone 5.11.2026)

„Źródła — mniejsza czcionka. W Kontakcie na samym dole kasujesz @ [e-mail]. Z każdego formularza, jak idzie wiadomość, dopisz znacznik [CYBER] albo [AI_AURA].” Doprecyzowanie: „Zostaw [AI_AURA] albo [CYBER_AURA] — jeśli pytać będą o cyber.”

- **Wdrożone (5.11):**
  - Źródła: drobny druk — nagłówek jak etykieta arkusza (12 px, mono), lista 13 px, nota 12 px.
  - Koperta (symbol e-maila) usunięta z całego serwisu: stopka „Kontakt”, menu na telefonie, blok kontaktu i ikona strony `/kontakt/` mają ikonę formularza (`form`).
  - Temat każdej wiadomości z formularza zaczyna się od znacznika: `[CYBER_AURA]` — formularz ze strony działu cyber (`/ubezpieczenie-cyber/` i artykuły z tego działu) albo wiadomość o cyberryzyku (słowa: cyber, ransomware, phishing, malware, DDoS, haker, zaszyfrowanie, socjotechnika, RODO, wyciek/naruszenie/kradzież danych, incydent bezpieczeństwa, włamanie do systemu/poczty, atak na serwer, przejęcie konta; „incydent medyczny”, „przejęcie kontroli” czy „wyciek wody” — nie); w pozostałych — `[AI_AURA]`. Podsumowanie z konfiguratora nie decyduje (wymienia cały program).

## 10. Dostęp agentów AI do podglądu (zgłoszone 5.11.2026)

„Czy możesz włączyć dostęp do strony podglądu innym agentom AI? Chciałem dokonać samokontroli.”

- **Wdrożone (5.11):** `robots.txt` podglądu wpuszcza agentów pobierających stronę na prośbę użytkownika (ChatGPT-User, Claude-User, Perplexity-User, MistralAI-User, Meta-ExternalFetcher), `Content-Signal: search=no, ai-input=yes, ai-train=no`. Wyszukiwarki i boty treningowe — nadal `Disallow`, cały podgląd nadal `noindex`. Produkcja bez zmian (`src/lib/seo/bots.ts`).

## 11. Rysunki: kilkanaście motywów zamiast procesora (zgłoszone 5.11.2026)

Właściciel (streszczenie): grafiki procesora były tylko przykładem, a teraz „procesor” widać na każdej karcie i w każdym nagłówku — zaplanować kilkanaście innych, logicznie spójnych grafik. Po przedstawieniu planu (`docs/plan-grafik.md`): „wykonaj”.

- Plan: 16 maszyn i mechanizmów w jednym języku szkicownika — jeden temat, jedna maszyna (przekładnia przy OC zawodowym, szafa serwerowa przy cyber, żuraw przy gwarancjach, rury przy przepływach…), wspólna płyta bazowa z przerywanym obrysem ochrony, stałe znaczenie kolorów (tusz — objęte ochroną, błękit — części niosące moduły z tabeli zakresu, czerwień — jedna rzecz poza ochroną).
- Decyzje (rekomendacje planu przyjęte):
  - procesor (układ scalony) znika z całego serwisu — miniatury, nagłówki, role rysunku i style;
  - czerwony podpis to konkretne wyłączenie z tabeli zakresu strony (≤ 28 znaków, np. „Kary umowne”, „Działanie umyślne”), ogólne „Wyłączenia” tylko gdy nic nie pasuje;
  - trzy przenośniki (produkt, PLD, PLD a software house) zostają jedną rodziną „produkt” w trzech wyraźnie różnych wariantach;
  - wszystkie strony przełączone naraz; rysunki ręczne (strona główna, 4 filary, `/ubezpieczenia/`, `/rynek-lloyds/`) bez zmian — te strony dostają tylko nowe miniatury; strony prawne — spokojne miniatury (bez podpisów, błękitu, czerwieni i ruchu), każda inny przedmiot.
- **Wdrożone (5.11):** generator `src/lib/iso/` przebudowany na 16 motywów (kontrakt sceny `scene.ts`, prymitywy `prims.ts`, jeden plik na motyw w `motifs/`, tabela strona → motyw i wariant w `pages.ts`); 38 miniatur i 28 rysunków w nagłówkach, części rozsuwają się raz przy wejściu w widok, czerwona część odsuwa się w bok, przy `prefers-reduced-motion` bez ruchu. Podpisy i czerwone wyłączenia z treści stron (frontmatter `iso`), opisy dostępne po polsku opisują maszynę. Nowa kontrola w CI: `npm run validate:iso` (miniatura każdej strony, brak procesora, brak identycznych sąsiadów w siatkach kart, podpisy ≤ 28 znaków bez liczb, miniatura ≤ 4 KB gz). Opis: `docs/CONVENTIONS.md` §6 „Rysunki izometryczne”, plan i odstępstwa: `docs/plan-grafik.md`.
- **Poprawki po przeglądzie (5.11):** wyłamany ząb przekładni widoczny z przodu, manometr AI Act na pochyłym pulpicie (bez odnośnika przez czerwoną strefę, tarcza ponad połowę miniatury), podpisy obu polis na kołnierzach, jeden uniesiony arkusz w archiwum, prasa tłocznikowa ze słupami i płytą górną, tabliczki znikają poniżej 7 px, „Rozległe awarie zasilania” zamiast „Awarie infrastruktury”, `/o-nas/` w tuszu. Build przerywa się przy podpisie poza kadrem albo dłuższym niż 3 wiersze i przy błędnej linii konstrukcyjnej; walidator nie przechodzi „po cichu” bez konturów znaków (w CI — błąd), ostrzega o ciężkich rysunkach nagłówka i o tym samym rysunku 2–3 karty dalej. Lista: `docs/plan-grafik.md`, „Poprawki po przeglądzie”.

## 12. Start serwisu (zgłoszone 5.11.2026)

„Wypchnij wszystko on-line, a później przepnij domenę.” Artykuły: „Publikuj co 2 dni od dziś” (zatwierdzone wszystkie 10 tekstów).

- **Wdrożone (5.11):** 10 tekstów `draft: false` (daty 05.11–23.11, co 2 dni; dziś „OC programisty na B2B”), scalenie z `main`, wdrożenia produkcyjne Cloudflare Pages włączone, domena `www.auraconsulting.pl` → Pages, apex → 301 na www, Email Obfuscation / Bot Fight Mode / JS Detections / zarządzany robots.txt — Off. Szczegóły i pozostałe kroki: `docs/cloudflare-checklist.md` §2–5.

## 13. Czytelne maile z formularza i pole „Czego dotyczy?” (16.12.2026)

„Wykonaj etap 0.” Etap 0 to zmiany bez AI: czytelny e-mail ze zgłoszeniem i pewniejsze oznaczanie szkód i reklamacji.

Co było nie tak (analiza 16.12): `[SZKODA]` dostawała każda wiadomość ze słowem „szkod…” — także zapytanie o ofertę z linijką „szkody i roszczenia w ostatnich latach: brak” — a prawdziwe szkody bez tego słowa („klient nas pozwał”, „wezwanie do zapłaty”, „ransomware zaszyfrował”) przechodziły bez znacznika. `[REKLAMACJA]` trafiała do opisów ryzyka („reklamacje klientów na błędy w aplikacji”). „Odpowiedz” w Gmailu wysyłało klientowi temat z wewnętrznymi znacznikami, a godzina w e-mailu była w UTC.

- **Wdrożone (16.12):**
  - Formularz: nowe pole „Czego dotyczy?” z 5 opcjami — Nowe ubezpieczenie / oferta (domyślnie), Mam polisę: zmiana lub odnowienie, Szkoda lub roszczenie, Reklamacja, Inne. Na `/reklamacje/` zaznaczona jest „Reklamacja”; link `/kontakt/?dotyczy=reklamacja#formularz` (albo `?dotyczy=szkoda`) zaznacza opcję. Przy „Szkoda lub roszczenie” pod polem pojawia się „Pilne? Zadzwoń: +48 500 502 702” (nic na stronie nie przeskakuje).
  - Temat: `[AI_AURA]` albo `[CYBER_AURA]` zawsze na początku (dotychczasowe filtry działają), potem `[PODGLĄD]` na podglądzie, `[SZKODA]` / `[REKLAMACJA]` według pola, a `[SZKODA?]` / `[REKLAMACJA?]`, gdy treść wygląda na szkodę lub reklamację, a klient wybrał co innego; dalej firma (imię) i tytuł strony. Przykład: `[AI_AURA] [SZKODA] Novatek Software sp. z o.o. (Jan Kowalski) · Kontakt`. Bez „[<tytuł strony>]” na początku i bez „Zapytanie od…”. Reguła `[CYBER_AURA]` bez zmian.
  - Reguły w treści szukają zdarzenia albo zamiaru (zgłaszam szkodę, pozew, wezwanie do zapłaty, zaszyfrowane serwery, składam reklamację), a pomijają warunki („jeśli klient nas pozwie”), przeczenia („nie mieliśmy szkód”) i historię szkodową. Dopisek „Szkoda” / „Reklamacja” z dotychczasowych instrukcji na stronach nadal daje znacznik ze „?”.
  - E-mail: karta zgłoszenia (kto, telefon jako link, firma, czego dotyczy), wiadomość w akapitach z pogrubionymi kwotami i datami, konfigurator jako tabela, czas warszawski. Przy szkodzie czerwona belka i „Zadzwoń” jako pierwszy przycisk; przy reklamacji termin odpowiedzi (30 dni od wpływu). „Odpowiedz” w e-mailu otwiera odpowiedź z czystym tematem, np. „Re: Zapytanie o ubezpieczenie — Novatek Software sp. z o.o.”. Wersja tekstowa ma te same sekcje (wkleja ją alert o odbiciu).
  - `/kontakt/` (rev. B): w „Jak zgłosić szkodę lub roszczenie?” — „w polu „Czego dotyczy?” wybierz „Szkoda lub roszczenie”” zamiast „w wiadomości wpisz „Szkoda””, z linkiem do formularza z zaznaczoną opcją. Linki do formularza na `/reklamacje/` i `/informacje-o-brokerze/` zaznaczają „Reklamację”; tekst tych stron prawnych („w wiadomości wpisz „Reklamacja””) bez zmian — propozycja nowego brzmienia czeka na prawnika (`docs/TODO-wlasciciel.md` §3).
  - Bez zmian: Turnstile, pole-pułapka, limit wysyłek, wysyłka bez JS, Reply-To klienta, tag `zrodlo=formularz` i alert o odbiciach. Zdarzenie GA4 `generate_lead` nadal tylko z `form: 'kontakt'` (rodzaj sprawy nie trafia do GA).
  - Testy: `npm run test:kontakt` (54 grupy przypadków od 16.12 — z poprawkami z pkt 16; w `npm run ci` i w GitHub CI). Do zrobienia po wdrożeniu: filtry poczty pod nowy temat (`docs/TODO-wlasciciel.md` §3a).

## 14. GA4 z banerem zgody — kontrola i poprawki (16.12.2026)

„GA4 – rób jak trzeba, baner i zmiana polityki.” GA4 (`G-GDEW6G7KB0`) działa od 5.11.2026 w trybie zgody podstawowym (punkt z `docs/TODO-wlasciciel.md` §6). 16.12 sprawdziliśmy całość w przeglądarce na buildzie produkcyjnym z prawdziwym CSP: przed — 61 z 81 scenariuszy, po poprawkach — 83 z 83.

- **Sprawdzone i poprawne (bez zmian):** bez zgody przeglądarka nie łączy się z Google i nie ma plików `_ga` (także po „Nie zgadzam się”); Consent Mode v2 startuje z czterema sygnałami „denied”, zgoda włącza tylko `analytics_storage`; `gtag.js` ładuje się raz, `page_view` raz na stronę, a przy prerenderze dopiero po aktywacji; cofnięcie zgody zatrzymuje wysyłkę i usuwa `_ga*`; zdarzenia nie zawierają danych z formularza; baner pyta ponownie po 12 miesiącach; przyciski równorzędne, bez zaznaczonych pól, link do polityki, bez JS ukryty; CSP zgodne z przewodnikami Google (GA4) i Cloudflare (Turnstile); podstawy prawne i odbiorcy w polityce poprawne.
- **Poprawione (16.12):**
  1. Podglądy `*.pages.dev` i lokalne uruchomienia wysyłały dane do produkcyjnej usługi GA po kliknięciu „Zgadzam się”. Teraz GA działa tylko na `www.auraconsulting.pl` / `auraconsulting.pl` i tylko w buildzie produkcyjnym.
  2. Tag: Google Signals i personalizacja reklam wyłączone także w kodzie; pliki cookie ważne 13 miesięcy (było: 2 lata) i oznaczone `Secure`.
  3. Pliki `_ga*` zostawione po odmowie, wygaśnięciu zgody albo zmianie wersji są usuwane przy następnej wizycie.
  4. Cofnięcie zgody działa też w innych otwartych kartach i na stronach przywróconych przyciskiem „Wstecz”.
  5. Baner jest pierwszy w kolejności klawiatury (przed „Przejdź do treści”) — nadal przyklejony u dołu ekranu.
  6. Baner nie zasłania już końca strony ani elementu z fokusem.
  7. „Ustawienia cookies” w stopce nie ustawiają fokusu na „Zgadzam się”; po wyborze fokus wraca do stopki.
  8. Treść banera: pliki cookie `_ga`, odbiorca (Google) i możliwe przekazanie do USA. Wersja zgody 1 → 2, więc wszyscy zobaczą baner jeszcze raz.
  9. Stopka przy 320 px nie wychodzi poza ekran.
  10. `npm run validate:csp` porównuje CSP z dokładną listą źródeł i odrzuca build podglądu z włączonym GA.
- **Polityka prywatności rev. H (16.12):** cookies 13 miesięcy od ostatniej wizyty i co zawierają; adres IP tylko do przybliżonej lokalizacji; dane w usłudze nie dłużej niż 14 miesięcy; zapis wyboru `aura-consent` i ponowne pytanie po 12 miesiącach; Signals i personalizacja reklam wyłączone, dane ze statystyk nie służą reklamie; Turnstile ładowany dopiero przy formularzu; przekazanie treści niedoręczonej wiadomości z formularza na adres wewnętrzny; rodzaj sprawy (pole „Czego dotyczy?”). **Wymaga zatwierdzenia** (rev. F zatwierdzona 5.11).
- Do zrobienia po wdrożeniu (właściciel): sprawdzenie w GA4 Realtime i w konsoli przeglądarki, ustawienia panelu GA4 — `docs/TODO-wlasciciel.md` §6. W tym środowisku prawdziwy `gtag.js` był zastąpiony atrapą (brak dostępu do Google).

## 15. Etap 1: AI w skrzynce (16.12.2026)

„Opracuj etap 1 (to co można, a i tak byłoby zrobione).”

- **Przygotowane, wyłączone (16.12):** po wysłaniu formularza i odpowiedzi dla klienta funkcja może wysłać do skrzynki drugi e-mail w tym samym wątku („Re: <temat pierwszego>”) z notatką AI: rodzaj sprawy i priorytet, streszczenie, fakty (sumy, przychód, USA i Kanada, terminy…), braki do wniosku z gotowymi pytaniami, odpowiedzi na pytania klienta do sprawdzenia i szkic odpowiedzi do skopiowania. Notatkę widzi tylko broker; klient nic od AI nie dostaje, każdą odpowiedź wysyła człowiek.
- Model `claude-opus-5-5`. Do modelu nie trafiają imię, e-mail ani telefon (maskowane także w treści). AI może tylko dodać ostrożność: wybór klienta „Szkoda” / „Reklamacja” zawsze wygrywa, temat i znaczniki pierwszego e-maila się nie zmieniają. Filtr poufności nazwy partnera underwritingowego w tekstach dla klienta, limit dzienny, bezpiecznik po błędach API, limit czasu 25 s.
- Włącza się dopiero po dodaniu w Cloudflare Pages `TRIAGE_ENABLED=1` i sekretu `ANTHROPIC_API_KEY` (najpierw na podglądzie). Bez nich formularz działa dokładnie jak w punkcie 13 — sprawdzają to testy.
- Przed włączeniem: `docs/TODO-wlasciciel.md` §3c (klucz, umowa powierzenia, prawnik, zapis w polityce). Opis, koszty (ok. 0,06 USD za zgłoszenie, ok. 3 USD przy 50 zgłoszeniach miesięcznie), włączanie i wyłączanie: `docs/etap1-ai-triage.md`.
- Testy: `npm run test:triage` (36, bez sieci; w `npm run ci` i w GitHub CI), `npm run eval:triage` (13 fikcyjnych zgłoszeń). Ocena na prawdziwym modelu (`-- --live`, ok. 0,80 USD) jeszcze nie była uruchomiona.

## 16. Poprawki po przeglądzie etapu 0, GA4 i etapu 1 (16.12.2026)

Dwa niezależne przeglądy (kod funkcji i wygląd). Wszystkie potwierdzone usterki poprawione; testy: `test:kontakt` 54/54, `test:triage` 36/36, przeglądarka 57/57 (e2e) i 83/83 (GA4 i baner).

- **Formularz — limit CPU (Workers Free: 10 ms na żądanie).** Pierwsze żądanie po starcie workera zużywało 130–240 ms CPU (reguła szkody z kilkudziesięcioma `\p{L}` — sama kompilacja ok. 80 ms — i tworzenie formatera dat), zanim wyszedł e-mail. Teraz ok. 4–6 ms: reguły działają na małych literach z wąską klasą liter, formatery dat powstają przy starcie, a reguły i szablon e-maila są raz uruchamiane przy starcie skryptu (czas startu nie liczy się do limitu żądania). Do sprawdzenia na podglądzie w metrykach Cloudflare (`docs/TODO-wlasciciel.md` §3a).
- **Reguła szkody i reklamacji** sprawdza każde trafienie w zdaniu, a warunek, przeczenie i historię szkodową — w obrębie członu zdania (przecinek, „ale”, „a”, „bo”…). Łapie teraz m.in. „Nie mieliśmy szkody od lat, ale wczoraj ransomware zaszyfrował…”, „W 2023 r. … ugoda, a w tym tygodniu klient nas pozwał”, żądanie okupu, zgubiony laptop, przelew na obce konto; nie oznacza pytań o zakres („Czy polisa obejmie sytuację, gdy…”, „…kiedy wyciekły dane”, „pozwałby”). Rok historii liczony w Warszawie. 17 nowych zdań w testach.
- **E-mail z formularza:** długie linki (SharePoint, Google Drive, utm), adresy i numery przetargów nie rozpychają już e-maila na telefonie (sprawdzone 390 i 320 px dla każdego pola). Twarde spacje polskiej typografii („z o.o.”, „30 dni”, „i Wspólnicy”, data z godziną). Outlook: chipy i przyciski rozdzielone spacją, przyciski z odstępami dla Outlooka, podziały linii jako `<br>` zamiast `pre-wrap`. Limit HTML 80 KB (zapas do 102 KB Gmaila). „Karta zgłoszenia” / „Karta reklamacji” zamiast „Karta zapytania” przy szkodzie i reklamacji; gdy automat podejrzewa szkodę lub reklamację wbrew wyborowi klienta, przycisk „Odpowiedz” daje neutralny temat „Re: Państwa wiadomość — …”. Pod przyciskami wskazówka: zwykłe „Odpowiedz” w poczcie wyśle klientowi temat ze znacznikami i zacytuje notatki (decyzja właściciela — TODO §3a).
- **Formularz na stronie:** pod polem wiadomości podpowiedź dla wybranej opcji (szkoda: numer polisy, data zdarzenia lub roszczenia, krótki opis; reklamacja: czego dotyczy, czego oczekujesz, czy odpowiedź e-mailem) — bez przeskakiwania pól. Na telefonie „Pilne? Zadzwoń” zaraz pod „Szkoda lub roszczenie”. Przycisk „Wyślij wiadomość”, zgoda „…w sprawie mojej wiadomości”. Usunięte martwe `KIND_BY_PATH` (`/reklamacje/` nie ma formularza; linki używają `?dotyczy=`).
- **Baner zgody na telefonie** niższy (390 px: 277 → 201 px, przycisk „Zleć analizę ryzyka” na stronie głównej znów widoczny; 320 px: 335 → 293 px) — sam wygląd: tytuł tylko dla czytnika ekranu, mniejszy tekst, przyciski równej szerokości w jednej linii napisu. Treść bez zmian (tylko twarde spacje), więc bez nowej wersji zgody. Escape zamyka baner otwarty ze stopki; obrys fokusu do środka; „Spis treści” nad banerem.
- **GA4:** parametr `?dotyczy=` nie trafia do Google (`page_location`, `page_referrer`, `link_url` w `cta_click`) — inaczej Google wiedziałby, że ktoś zgłasza szkodę. Parametry `utm_*` zostają.
- **Polityka prywatności rev. H (projekt):** temat wiadomości z formularza zawiera też imię i nazwisko, nazwę firmy i automatyczne oznaczenia (cyber, możliwa szkoda lub reklamacja) — opisane wprost.
- **Etap 1 (wyłączony):** drugi e-mail (analiza AI) ma Reply-To skrzynki zespołu — w Gmailu „Odpowiedz” pod wątkiem odpowiada na ostatnią wiadomość i cytuje ją, więc klient dostałby priorytet i flagi AI. Przyciski kontaktu z klientem na górze analizy. Bezpiecznik 6 h tylko przy 401/403/404 (typowane błędy SDK), nie przy 400 — jedna wiadomość nie wyłączy analizy dla wszystkich; samotne połówki par surogatów zamieniane na U+FFFD. Maskowanie adresów e-mail: 5000 znaków bez spacji ok. 1 ms (było ok. 14 ms na wywołanie). Filtr poufności łapie też odmianę skrótu bez łącznika i litery cyrylicy/greki podobne do łacińskich.
- **Nie do naprawy w kodzie (TODO właściciela):** lista skrótów strażnika w publicznym repo pozwala odgadnąć nazwę partnera (§5); pomiar zaawansowany GA4 a słowa „przewinięcie strony” w polityce (§6); sprawdzenie CPU na podglądzie i wyglądu w prawdziwym Outlooku (§3a).

