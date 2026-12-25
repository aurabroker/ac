# Do uzupełnienia przez właściciela

Lista danych i decyzji, których nie da się uzupełnić bez Ciebie. Pozycje oznaczone **[blokuje start]** muszą być gotowe przed publikacją produkcyjną.

## 1. Dane osoby (autor tekstów)

Plik: `src/content/people.yaml` (wpis `id: marek-ciesla`, strona `/zespol/marek-ciesla/`). Imię i nazwisko są już wpisane — artykuły (`/wiedza/*`) i arkusze regulacji (`/regulacje/*`) podpisuje „Marek Cieśla”, a ich JSON-LD zawiera `Person` powiązaną ze spółką. Opisy rozwiązań (filary, karty, katalog, słownik) i strony firmowe nie mają autora — wydawcą jest spółka (decyzja 4.11.2026).

- [ ] **Rola** — dziś: „Aura Consulting sp. z o.o. — broker ubezpieczeniowy”. Doprecyzuj funkcję, jeśli chcesz (np. „prezes zarządu”).
- [x] **Profil LinkedIn** — wpisany (`people.yaml`, `sameAs` w JSON-LD, profil na `/zespol/marek-ciesla/`).
- [ ] Funkcja w spółce do JSON-LD `Person.jobTitle` (pole `jobTitle` w `people.yaml`) — dziś pominięta; opis osoby w JSON-LD pochodzi z pola `bio`. Nie wpisujemy „broker ubezpieczeniowy” jako funkcji osoby bez Twojego potwierdzenia.
- [ ] Opcjonalnie: portret (plik do `public/`, styl grafitowy), doświadczenie, wykształcenie i języki do biogramu `src/content/pages/zespol-wlasciciel.mdx` (lista pytań w komentarzu na początku pliku).
- [ ] **[decyzja]** Biogram: program affinity dla branży beauty jest opisany anonimowo, jako program spółki. Czy możemy podać nazwę programu i partnera (zgoda partnera) i czy jesteś jego autorem osobiście? Czy Life & Health (grupowe życie, opieka medyczna) i CAR/EAR mają wrócić do biogramu jako Twoje doświadczenie — katalog serwisu ich nie obejmuje (BUILD-SPEC D3)?
- [ ] Opcjonalnie: osobisty wpis w rejestrze KNF jako osoby wykonującej czynności brokerskie (bonus wiarygodności; nie jest wymagany).

## 2. Dane spółki

Plik: `src/lib/site.ts`. Sąd rejestrowy i kapitał zakładowy (KSH art. 206) są już wpisane.

- [ ] Potwierdź pozostałe dane: ul. Bolkowska 2A/28, 01-466 Warszawa · KRS 0000426835 · NIP 9562300574 · REGON 341302033 · zezwolenie KNF 1972/13 · rejestr brokerów 00001851/U · tel. +48 500 502 702. Kontakt publiczny to telefon i formularz; `cyber@auraconsulting.pl` nie jest pokazywany w serwisie, ale nadal przyjmuje wiadomości z formularza (`CONTACT_TO`).
- [ ] Profile zewnętrzne do `sameAs` (LinkedIn firmy, Google Business Profile) — `SITE.sameAs` w `src/lib/site.ts`.

## 3. Treści prawne do akceptacji (z prawnikiem)

> Serwis wystartował 5.11.2026 na decyzję właściciela; punkty oznaczone „[blokuje start]” pozostają otwarte i trzeba je domknąć możliwie szybko.

- [ ] **[blokuje start]** Formuły (b), (c), (d) — `src/lib/compliance.ts` — pisemna akceptacja prawnika.
- [ ] **[blokuje start]** `/informacje-o-brokerze/` — akceptacja całej strony (podstawa porady, niezależność, reklamacje), a w szczególności:
  - [x] brak powiązań kapitałowych z zakładami ubezpieczeń — potwierdzone przez właściciela 5.11.2026 („Aura nie ma żadnych udziałów ubezpieczycieli”); strona mówi o tym wprost (w obie strony: ubezpieczyciel w Aurze i Aura w ubezpieczycielu);
  - [ ] **[blokuje start]** opis wynagrodzenia, w tym od partnera underwritingowego (sekcja „Jak jesteśmy wynagradzani?” oraz FAQ „Kto płaci brokerowi za pracę?” na stronie głównej).
- [ ] **[blokuje start]** `/polityka-prywatnosci/` — akceptacja prawnika / IOD, w tym:
  - [ ] potwierdzenie, że IOD nie został wyznaczony (strona tak dziś mówi) — albo dane kontaktowe IOD;
  - [ ] dostawcy poczty (cyber@auraconsulting.pl) i telefonii: nazwy oraz podstawa przekazania poza EOG (DPF/SCC) albo potwierdzenie, że przetwarzają dane tylko w EOG — do wpisania z nazwy.
- [ ] **[blokuje start]** `/reklamacje/` — akceptacja prawnika, w tym: **czy formularz kontaktowy (`/kontakt/#formularz`, z dopiskiem „Reklamacja”) wystarcza jako kanał elektroniczny** wymagany ustawą o rozpatrywaniu reklamacji (art. 3), obok telefonu i pisma — czy trzeba wskazać adres e-mail albo adres do doręczeń elektronicznych. Adresu e-mail do zapytań nie pokazujemy od 4.11.2026.
  - [ ] **[decyzja, z prawnikiem]** Od 16.12.2026 formularz ma pole „Czego dotyczy?” z opcją „Reklamacja”, a linki z `/reklamacje/` i `/informacje-o-brokerze/` otwierają formularz z tą opcją zaznaczoną. Tekst tych stron nadal mówi „w wiadomości wpisz „Reklamacja”” (`/reklamacje/`: „W skrócie”, FAQ, „Jak złożyć reklamację?”; `/informacje-o-brokerze/`: „Jak złożyć reklamację?”) — to wciąż działa (wiadomość dostaje znacznik `[REKLAMACJA?]`), ale prościej będzie: „przez formularz kontaktowy (w polu „Czego dotyczy?” wybierz „Reklamacja”)”. Zmiana treści prawnej = nowa rewizja obu stron — przy akceptacji prawnika.
- [ ] **[decyzja]** `/informacje-o-brokerze/` i stopka: czy przepisy (UŚUDE art. 5 — „adres elektroniczny”, informacje o pośredniku) wymagają publicznego adresu e-mail. Dziś: telefon, formularz i adres siedziby; ewentualnie wystarczy `warszawa@auraconsulting.pl` z polityki prywatności.
- [ ] **[blokuje start]** Pisemna zgoda ubezpieczyciela / partnera underwritingowego na publikację treści o rynku Lloyd's i o programach plasowanych przez partnera (zasady KNF dot. reklamy, umowa z partnerem — TOBA) oraz — dla każdej karty — potwierdzenie `securityConfirmed` (kto jest ubezpieczycielem, jaki udział rynku Lloyd's, dokument). Bez tego karty nie wspominają Lloyd's.
- [ ] **[blokuje start]** **Przegląd i zatwierdzenie każdej publikowanej strony przez autora.** Teksty przygotowały agenty AI (stąd domyślna nota „Jak powstał ten tekst: z pomocą narzędzi AI … przed publikacją sprawdzony ze źródłami” przy artykułach i linia „Opracowanie: Aura Consulting, z pomocą narzędzi AI …” przy filarach i kartach). Nota mówi prawdę dopiero po Twoim przeglądzie: strona główna, 4 filary + `/ubezpieczenie-ai/ai-w-firmie/`, `/ubezpieczenia/` i 12 kart, `/rynek-lloyds/`, `/slownik/`, `/wiedza/`, strony firmowe i prawne. Po przeglądzie strony ustaw w jej frontmatterze `reviewed: RRRR-MM-DD` — dopiero wtedy linia „Opracowanie” na filarach, kartach, `/rynek-lloyds/` i hubach dopisuje „przed publikacją sprawdzone ze źródłami” (dziś: tylko „z pomocą narzędzi AI, na podstawie źródeł wymienionych wyżej”). Możesz też dopisać wpis w `changelog` — rejestr nie jest pokazywany czytelnikom.
- [ ] **[blokuje start]** **Bramka „odcisku palca” (PLAN §7.3)** dla tabel zakresu w filarach i kartach: każdy wiersz zakresu ma mieć podstawę w ≥ 3 wordingach, w tym w publicznych polskich OWU (pole `basis` w `coverage`), albo zostać przeredagowany ogólniej. Dziś żaden wiersz nie ma `basis` — treść opiera się na wcześniej zweryfikowanych stronach i jednym zestawie dokumentów. Najbardziej wrażliwe: `/oc-zawodowe/` (zaległe honorarium, automatyczny okres zgłoszenia), `/oc-cyber-dla-it/` i `/ubezpieczenie-ai/` (definicje przerwy w działalności, błędu operatora, ujawnienia danych przez AI). Przegląd: Ty lub doradca compliance.
- [ ] **[decyzja]** `/regulamin/` (regulamin świadczenia usług drogą elektroniczną, UŚUDE art. 8): serwis nie ma kont ani newslettera, ale formularz kontaktowy jest od 4.11.2026 jedynym kanałem elektronicznym — **potwierdź opinią prawnika**, czy regulamin jest potrzebny, albo zleć budowę strony (`src/content/pages/regulamin.mdx`).

## 3a. Formularz kontaktowy (Resend)

- [ ] Prawnik / IOD: akceptacja sekcji „Jak działa formularz kontaktowy?” w `/polityka-prywatnosci/` (odbiorcy: Cloudflare, Resend; przekazanie poza EOG; okres przechowywania).
- [ ] Potwierdź zaakceptowane umowy powierzenia (DPA) z Cloudflare i Resend.
- [ ] **Nowy temat wiadomości z formularza (od 16.12.2026) — popraw filtry w poczcie.** Temat ma teraz postać:
  `[AI_AURA] [PODGLĄD] [SZKODA] [REKLAMACJA] Firma (imię) · tytuł strony`, np. `[AI_AURA] [SZKODA] Novatek Software sp. z o.o. (Jan Kowalski) · Kontakt`.
  - `[AI_AURA]` albo `[CYBER_AURA]` jest zawsze na początku — filtry na te znaczniki działają bez zmian. `[CYBER_AURA]`: formularz ze strony działu cyber albo w treści np. „cyber”, „ransomware”, „phishing”, „wyciek danych”, „incydent bezpieczeństwa”, „przejęcie konta” (reguła bez zmian).
  - `[SZKODA]` i `[REKLAMACJA]` pochodzą z pola „Czego dotyczy?” (wybór klienta). `[SZKODA?]` i `[REKLAMACJA?]` (ze znakiem zapytania) dopisuje automat, gdy treść wygląda na szkodę lub reklamację, a klient wybrał co innego — sprawdź sam.
  - **Filtr na dokładny tekst „[SZKODA]” nie złapie „[SZKODA?]”.** W Gmailu użyj wyszukiwania `subject:SZKODA` (łapie oba) i `subject:REKLAMACJA`; ustaw dla nich etykietę lub gwiazdkę. Reklamacja: odpowiedź najpóźniej w 30 dni od wpływu — e-mail podaje termin.
  - Nie ma już „[<tytuł strony>]” na początku ani „Zapytanie od …” — **filtr na „Zapytanie od” trzeba zmienić** (np. na `[AI_AURA]`).
  - Przycisk „Odpowiedz” w treści e-maila otwiera odpowiedź do klienta z czystym tematem (bez znaczników). Zwykłe „Odpowiedz” w Gmailu nadal bierze temat ze znacznikami — lepiej używać przycisku z e-maila.
  - Po wdrożeniu wyślij próbne wiadomości z podglądu (temat ma `[PODGLĄD]`): po jednej dla „Nowe ubezpieczenie / oferta” i „Szkoda lub roszczenie” — sprawdź, że filtry zadziałały.
- [ ] **[decyzja] Zwykłe „Odpowiedz” w poczcie na powiadomienie z formularza.** Wysyła klientowi temat ze znacznikami (`[SZKODA?]`, `[PODGLĄD]`…) i cytuje całą wiadomość, razem z notatkami dla Ciebie (np. „Treść wygląda na zgłoszenie szkody… — sprawdź”). Przycisk „Odpowiedz” w treści tego nie robi; od 16.12 pod przyciskami jest o tym wskazówka. Reply-To zostaje adresem klienta — inaczej zwykłe „Odpowiedz” w ogóle nie trafiałoby do klienta. Zatwierdź taki układ albo zdecyduj inaczej (np. Reply-To na skrzynkę zespołu i odpowiedzi tylko przyciskiem).
- [ ] **[decyzja] Zmiany w formularzu i e-mailu po przeglądzie (16.12, `docs/kolejka-zmian.md` pkt 16)** — widoczne dla klientów, do akceptacji:
  - podpowiedź pod polem wiadomości zależna od „Czego dotyczy?” (teksty w `functions/_lib/kinds.js`, pole `hint`); dotychczasowa podpowiedź w polu (o firmie, klientach, umowach) jest teraz podpowiedzią dla „Nowe ubezpieczenie / oferta”;
  - przycisk „Wyślij wiadomość” (było „Wyślij zapytanie”) i zgoda „Proszę o kontakt w sprawie mojej wiadomości” (było „…mojego zapytania”) — pasują też do szkody i reklamacji;
  - w e-mailu do Ciebie: „Karta zgłoszenia” / „Karta reklamacji”; temat odpowiedzi do klienta „Re: Państwa wiadomość — …”, gdy automat podejrzewa szkodę lub reklamację wbrew wyborowi klienta.
- [ ] **Po wdrożeniu podglądu: CPU funkcji formularza.** Cloudflare → Workers & Pages → `aura-web` → Functions (metryki) albo `npx wrangler pages deployment tail`: zaraz po wdrożeniu wyślij 2–3 formularze (pierwsze żądanie trafia na „zimny” worker) i sprawdź czas CPU oraz brak „Exceeded CPU”. W Node pierwsze żądanie to teraz ok. 4–6 ms (przed poprawką 130–240 ms), start skryptu ok. 50 ms (nie liczy się do limitu 10 ms na żądanie). Gdyby limit przerywał wysyłkę — Workers Paid (5 USD/mies.).
- [ ] Jeśli ktoś w firmie czyta pocztę w Outlooku na komputerze: wyślij próbne zgłoszenie z podglądu i sprawdź wygląd (przyciski, odstępy, podziały linii). Sprawdziliśmy Gmail, telefon (390 i 320 px) i przybliżenie Outlooka, nie prawdziwy Outlook.
- [ ] Sprawdź w panelu Resend region domeny nadawcy (`CONTACT_FROM`, domena `auraconsulting.pl`). Jeśli to region UE (eu-west-1), możemy dopisać w `/polityka-prywatnosci/`, że wysyłka odbywa się z UE — dziś polityka tego nie twierdzi.

## 3b. Harmonogram artykułów (co 2 dni)

- [x] 5.11.2026: właściciel zatwierdził wszystkie 10 tekstów (publikacja co 2 dni, 05.11–23.11). Kolejne teksty: **zatwierdź artykuł do harmonogramu (zmień `draft: false`).** Przejrzyj tekst i w jego pliku zmień `draft: true` na `draft: false`. Zatwierdzony artykuł wchodzi na stronę rano w dniu z tabeli. **Po terminie: najpierw przenieś na nowy termin** — `node scripts/publish-today.mjs --reschedule` (podgląd zmian: `--dry-run`; od dnia startu: `--from=RRRR-MM-DD`) przesuwa szkice po terminie na kolejne wolne dni co 2 dni, z zachowaniem kolejności. Krok CI `publish-today --check` odrzuci zatwierdzenie z datą wsteczną (dzień commita z `draft: false`, na `main` — dzień scalenia, późniejszy niż `published`).
- [ ] **Arkusze regulacji i artykuły o przepisach** (`legalStateAsOf`): zatwierdzenie = ponowne sprawdzenie przepisów w dniu zatwierdzenia; ustaw `legalStateAsOf` (i daty dostępu zmienionych źródeł) na dzień sprawdzenia — nie później niż `published`. `--check` ostrzega, gdy stan prawny jest starszy niż 14 dni w dniu publikacji.

| Publikacja | Artykuł | Plik |
|---|---|---|
| czw. 05.11.2026 | OC programisty na B2B | `src/content/wiedza/oc-programisty-b2b.mdx` |
| sob. 07.11.2026 | LLMjacking | `src/content/wiedza/llmjacking.mdx` |
| pon. 09.11.2026 | USA i Kanada w polisie | `src/content/wiedza/usa-kanada-w-polisie.mdx` |
| śr. 11.11.2026 | Tech E&O a OC zawodowe | `src/content/wiedza/tech-eo-a-oc-zawodowe.mdx` |
| pt. 13.11.2026 | Klient wymaga OC od kontraktora | `src/content/wiedza/klient-wymaga-oc-od-kontraktora.mdx` |
| niedz. 15.11.2026 | AI Act a ubezpieczenie | `src/content/wiedza/ai-act-a-ubezpieczenie.mdx` |
| wt. 17.11.2026 | Ransomware 2.0 | `src/content/wiedza/ransomware-2-0.mdx` |
| czw. 19.11.2026 | PLD a software house | `src/content/wiedza/pld-a-oc-software-house.mdx` |
| sob. 21.11.2026 | AI Act (regulacje) | `src/content/regulations/ai-act.mdx` |
| pon. 23.11.2026 | Dyrektywa PLD (regulacje) | `src/content/regulations/pld.mdx` |
| pon. 28.12.2026 | OC informatyka | `src/content/wiedza/oc-informatyka.mdx` |
| śr. 30.12.2026 | OC pentestera i specjalisty cyberbezpieczeństwa | `src/content/wiedza/oc-pentestera.mdx` |
| pt. 01.01.2027 | OC developera Java | `src/content/wiedza/oc-java-developera.mdx` |
| niedz. 03.01.2027 | OC developera Node.js | `src/content/wiedza/oc-node-js-developera.mdx` |
| wt. 05.01.2027 | OC data scientista i inżyniera AI | `src/content/wiedza/oc-data-scientista-i-inzyniera-ai.mdx` |
| czw. 07.01.2027 | OC konsultanta IT, analityka i kierownika projektu | `src/content/wiedza/oc-konsultanta-it.mdx` |
| sob. 09.01.2027 | OC DevOps i administratora chmury | `src/content/wiedza/oc-devops.mdx` |
| pon. 11.01.2027 | OC testera oprogramowania | `src/content/wiedza/oc-testera-oprogramowania.mdx` |
| śr. 13.01.2027 (szkic) | NIS2 a ubezpieczenie cyber | `src/content/wiedza/nis2-a-ubezpieczenie-cyber.mdx` |

- Seria „OC dla ról w IT”: właściciel zatwierdził wszystkie osiem tekstów 22.12.2026 (publikacja co 2 dni, 28.12–11.01). Po publikacji całości dodaj linki do nich w tabeli ról w `oc-programisty-b2b.mdx` (dziś są tylko w „Powiązane”, bo treść nie może linkować do tekstów, które jeszcze nie wyszły).

- Data publikacji ma być prawdziwa. Dziś (5.11) pierwsza pozycja ma termin dziś, a wdrożenia produkcyjne są wyłączone do startu — **w dniu startu, przed zatwierdzeniem, uruchom `node scripts/publish-today.mjs --reschedule --from=<dzień startu>`** i przepisz tabelę (`--list`). Gałąź scalona z `main` po terminie nie opublikuje wpisów z wsteczną datą: CI (`--check`, pełna historia git) zatrzyma takie scalenie.
- Podgląd gałęzi pokazuje wszystkie artykuły: przyszłe z etykietą „Zaplanowano: dd.mm.rrrr”, niezatwierdzone z „SZKIC”. Cały plan ze stanami: `node scripts/publish-today.mjs --list`.
- Publikację uruchamia codziennie o 6:05 i 11:05 (latem 7:05 i 12:05) workflow GitHub `daily-publish`: w dniu z tabeli — albo później, jeśli dzień minął bez nowego commita na `main` (np. GitHub pominął uruchomienie) — wypycha na `main` pusty commit „Publikacja: <tytuł>”, a Cloudflare Pages buduje produkcję od nowa; drugie uruchomienie nic nie robi, gdy publikacja już poszła. Działa dopiero po scaleniu z `main` w dniu startu (GitHub uruchamia harmonogramy tylko z gałęzi domyślnej) i przy włączonych wdrożeniach produkcyjnych.

## 3c. Etap 1 „AI w skrzynce” — przed włączeniem (dziś WYŁĄCZONY)

Kod jest gotowy i przetestowany bez sieci; nic nie działa, dopóki nie dodasz zmiennych w Cloudflare. Opis, koszty, włączanie i wyłączanie: `docs/etap1-ai-triage.md` (§ 5, § 9, § 10).

- [ ] **Prawnik / IOD:** akceptacja zapisu o przekazaniu treści zapytania do Anthropic (projekt w `docs/etap1-ai-triage.md` § 10) i dopisanie go do polityki prywatności (nowa rewizja) — **przed** włączeniem na produkcji. Do potwierdzenia w aktualnych dokumentach Anthropic: podmiot (Anthropic Ireland / PBC), umowa powierzenia z SCC, okres przechowywania danych (30 dni albo zerowy), brak trenowania na danych z API. Do decyzji: podstawa prawna i sposób sprzeciwu klienta (telefon czy pole w formularzu).
- [ ] **Umowa powierzenia (DPA) z Anthropic** — zaakceptuj w Claude Console (warunki komercyjne API).
- [ ] **Klucz API:** w Claude Console osobny workspace (np. „formularz-www”), klucz API, miesięczny limit wydatków (np. 20 USD) i powiadomienia. Klucz wpisz tylko w Cloudflare: Pages → `aura-web` → Settings → Variables and Secrets → `ANTHROPIC_API_KEY` (typ **Secret**).
- [ ] **Włączenie — najpierw podgląd:** w środowisku Preview `ANTHROPIC_API_KEY`, `TRIAGE_ENABLED` = `1`, `TRIAGE_DAILY_LIMIT` = `5`, ponowne wdrożenie gałęzi; wyślij 2–3 próbne zgłoszenia i sprawdź drugi e-mail („Re: …”) oraz logi `[triage]`. Dopiero potem Production.
- [ ] Opcjonalnie przed włączeniem: ocena na prawdziwym modelu — `ANTHROPIC_API_KEY=… npm run eval:triage -- --live --out <katalog>` (ok. 0,80 USD; próg: 85% i 0 twardych błędów).
- [ ] Opcjonalnie: klucz Resend z uprawnieniem **Full access** (wtedy drugi e-mail ma nagłówki wątku; z kluczem „Sending access” wątek łączy tylko temat).
- [ ] Plan Cloudflare: na darmowym planie Workers (10 ms CPU na żądanie) drugi e-mail może czasem nie dojść — zwłaszcza pierwszy po wdrożeniu (pierwsza analiza na „zimnym” workerze to w Node ok. 150 ms CPU, głównie ładowanie SDK). Pierwszy e-mail jest wysłany wcześniej i od analizy nie zależy. Workers Paid usuwa to ryzyko.
- Od 16.12: odpowiedź na drugi e-mail (analizę AI) zwykłym „Odpowiedz” trafia do skrzynki zespołu, nie do klienta (Reply-To = `CONTACT_TO`) — do klienta piszesz przyciskami na górze analizy.
- Wyłączenie w każdej chwili: wyłącz klucz w Claude Console (natychmiast) albo usuń `TRIAGE_ENABLED` / ustaw `TRIAGE_DAILY_LIMIT` = `0` i wdróż ponownie.

## 4. Cloudflare

Nic do zrobienia przed startem — projekt **`aura-web`** w Cloudflare Pages jest utworzony i połączony z GitHubem (bez sekretów; integracja GitHub była już na koncie). Podglądy gałęzi `claude/*` budują się automatycznie.

- [x] Start 5.11.2026: wdrożenia produkcyjne włączone, domena `www.auraconsulting.pl` w projekcie, przekierowanie apex → www, ustawienia botów AI (checklista `docs/cloudflare-checklist.md`).
- [ ] Wyłącz GitHub Pages w repo (Settings → Pages → Source: None) — stara strona nie jest już pod domeną.
- [ ] Po 24 h stabilności: sitemapa w Google Search Console i Bing Webmaster Tools.
- [ ] Opcjonalnie: Cloudflare Access na adresach podglądu `*.aura-web-2s1.pages.dev` (podglądy i tak mają `noindex`).

## 5. Repozytorium — rekomendacje (nie wykonujemy ich automatycznie)

- [ ] **[blokuje start] Czyszczenie historii (K1).** `node scripts/guard.mjs --git-history` wykrywa w historii obecnego repo (stare wersje `index.html`, commity osiągalne z `main`, `_posts` i gałęzi roboczej) dane, które nie powinny być publiczne. Bieżące drzewo i `dist/` są czyste. Kroki: (1) nowe **prywatne** repo z czystą historią (sam bieżący stan plików, jeden commit), (2) przełączenie deployu i domeny na nowe repo, (3) usunięcie starego repo po przełączeniu, (4) prośba do GitHub Support o usunięcie cache i referencji PR (`refs/pull/*`), (5) wnioski o usunięcie kopii z Wayback Machine i Common Crawl. **Nie wypychaj tej gałęzi do nowych miejsc, dopóki niesie starą historię.** Workflow `.github/workflows/guard-history.yml` (uruchamiany ręcznie) sprawdza całą historię — w obecnym repo będzie czerwony do czasu czyszczenia; w nowym repo można mu dodać harmonogram.
- [ ] **Widoczność repo:** rekomendujemy repozytorium **prywatne** (wystarczy darmowy plan GitHub — jeden autor, bez wymaganych recenzji). Historia obecnego repo `aurabroker/ac` zawiera wcześniejsze wersje strony z danymi, które nie powinny być publiczne (strażnik poufności wykrywa je w historii: `node scripts/guard.mjs --git-history`). Rozważ: nowe prywatne repo z czystą historią (np. `aura-web`), a stare — po przełączeniu domeny — usunięcie oraz prośbę do GitHub Support o usunięcie cache i referencji PR.
- [ ] **Lista skrótów strażnika pozwala odgadnąć nazwę partnera underwritingowego.** `scripts/guard-hashes.json` (i kopia w `functions/_lib/guard-hashes.js`) to sha256(jawna sól + słowo). Krótkie słowa da się odgadnąć w kilka sekund, więc w publicznym repo nazwa jest w praktyce jawna (przegląd 16.12 to potwierdził, bez wypisywania nazwy). Rozwiązanie: repozytorium prywatne (punkt wyżej) albo HMAC z tajnym kluczem w sekretach GitHub Actions i Cloudflare (wtedy strażnik lokalnie działa tylko z kluczem). Do decyzji razem z widocznością repo.
- [ ] Gałąź `main` (dziś GitHub Pages) zostaje nietknięta do czasu przełączenia na Cloudflare. Po przełączeniu: wyłącz GitHub Pages, usuń plik/ustawienie domeny, zweryfikuj domenę w ustawieniach GitHub Pages organizacji (ochrona przed przejęciem).
- [ ] Opcjonalnie: ochrona gałęzi `main` (wymagane statusy `ci / guard`, `ci / build`, `ci / links`), jeśli plan repozytorium ją obejmuje. Niezależnie od tego build w Cloudflare uruchamia strażnika poufności przed każdym wdrożeniem.

## 6. Decyzje otwarte

- [ ] Arkusz `/regulacje/pld/` i artykuł `/wiedza/pld-a-oc-software-house/` (szkice): przed publikacją potwierdź datę publikacji projektu polskiej ustawy wdrażającej PLD (Ministerstwo Sprawiedliwości) i dodaj źródło — usunęliśmy niezweryfikowany link do artykułu prasowego i datę „wrzesień 2026 r.”.
- [ ] Kanał RSS ma dziś 0 pozycji (wszystkie artykuły są szkicami); link do RSS w `<head>` i w `llms.txt` pojawi się automatycznie po publikacji pierwszego arkusza. Pozycje zawierają skrót („W skrócie”) i link — pełna treść w RSS (PLAN §2.6) to zadanie na czas publikacji artykułów.

- [x] **Analityka — GA4 za zgodą (decyzja 5.11.2026: przywrócić usługę `G-GDEW6G7KB0` ze starej strony).** Kod: `src/lib/analytics.ts`, `src/scripts/consent.ts`, `src/components/ConsentBanner.astro`; CSP w `public/_headers`; polityka prywatności rev. F. Zatwierdzone przez właściciela 5.11.2026 (polityka, baner, ustawienia GA4):
  - [x] IOD/prawnik zatwierdza politykę prywatności rev. F i treść banera (`ConsentBanner.astro`).
  - [x] Panel GA4 → Administracja → Gromadzenie i modyfikacja danych → **Przechowywanie danych: 14 miesięcy** (tak opisuje polityka; inny okres = poprawka polityki).
  - [x] Panel GA4 → **Google Signals: wyłączone**, personalizacja reklam wyłączona (polityka mówi, że nie są włączone).
  - [x] Panel GA4 → Zdarzenia: oznacz `generate_lead` jako **kluczowe zdarzenie** (było na starej stronie); jeśli konto Google Ads importuje konwersje z GA4 — sprawdź, że import wskazuje `generate_lead`.
  - [x] Zdarzenia z nowej strony: `generate_lead` (wysłany formularz, param. `form`), `click_to_call`, `cta_click` (link do /kontakt/, param. `cta`, `link_url`), `faq_open` (param. `question`). Ze starej strony nie wracają: `click_to_mail` (brak mailto, decyzja 4.11), wirtualne `page_view` paneli.
  - [x] Tryb zgody „podstawowy”: przed zgodą brak żadnych żądań do Google (brak modelowania konwersji). Zmiana na tryb „zaawansowany” wymaga decyzji IOD i zmiany polityki.
- [ ] **GA4 po kontroli 16.12.2026 — polityka prywatności rev. H i nowa treść banera** (`docs/kolejka-zmian.md` pkt 14). Kod jest gotowy; panel GA4 musi zgadzać się z polityką:
  - [ ] **[decyzja]** Właściciel / IOD zatwierdza rev. H i nową treść banera (pliki cookie `_ga`, odbiorca Google, przekazanie do USA). Wersja zgody rośnie z 1 do 2 — po wdrożeniu wszyscy odwiedzający zobaczą baner jeszcze raz.
  - [ ] **[decyzja — przed zatwierdzeniem rev. H]** Google Ads: rev. H mówi „danych ze statystyk nie używamy do reklamy”. Jeśli konto Google Ads importuje `generate_lead` jako konwersję (punkt z 5.11 wyżej) albo GA4 jest połączone z Google Ads, to jest użycie do reklamy — wymaga osobnej zgody (`ad_storage`, `ad_user_data`), nowej wersji zgody, zmian CSP i polityki. Rekomendacja: odłączyć (GA4 → Administracja → Połączenia z usługami: Google Ads, Search Ads 360, Display & Video 360, AdSense, Merchant Center) i wyłączyć import konwersji.
  - [ ] GA4 → Administracja → Gromadzenie i modyfikacja danych → **Przechowywanie danych: rekomendacja 2 miesiące** (minimalizacja danych; standardowe raporty zbiorcze się nie zmieniają). Polityka mówi „nie dłużej niż 14 miesięcy”, więc 2 i 14 miesięcy są zgodne z polityką — inny okres niż te dwa wymaga poprawki polityki. Tamże: wyłącz „Resetuj dane użytkownika przy nowej aktywności”.
  - [ ] GA4 → **Google Signals: wyłączone** (potwierdź; tag i tak wymusza wyłączenie).
  - [ ] GA4 → Administracja → Strumienie danych → strumień www → **Pomiar zaawansowany**: rev. H wymienia „przewinięcie strony” wśród mierzonych działań — to prawda tylko przy włączonym pomiarze przewijania (domyślnie włączony). Jeśli go wyłączysz, trzeba usunąć te słowa z polityki. Pozostałe przełączniki (kliknięcia wychodzące, wyszukiwanie w witrynie, interakcje z formularzem, filmy, pobrania plików) nie wysyłają treści formularza.
  - [ ] rev. H opisuje od 16.12 także zawartość tematu wiadomości z formularza (imię i nazwisko, firma, rodzaj sprawy, tytuł strony, automatyczne oznaczenia) — część tej samej akceptacji.
  - [ ] GA4 → Administracja → Ustawienia konta → **udostępnianie danych**: wyłącz „Produkty i usługi Google” oraz „Modelowanie / statystyki biznesowe”. Opcjonalnie: wyłącz szczegółowe dane o lokalizacji i urządzeniu.
  - [ ] **Po wdrożeniu (5 minut):** na `https://www.auraconsulting.pl` kliknij „Zgadzam się” → w GA4 Realtime (albo DebugView) widać `page_view`; w konsoli przeglądarki (F12) brak błędów „Refused to …” (CSP); plik cookie `_ga` ma Secure i wygasa za ok. 13 miesięcy. Potem „Ustawienia cookies” → „Nie zgadzam się” — `_ga` znika. Prawdziwego skryptu Google nie dało się uruchomić w środowisku testowym.
- [ ] Negocjacja `Accept: text/markdown` na adresach HTML i log botów — wymaga małego Workera (ADR `docs/adr/001-negocjacja-markdown.md`).
- [ ] Lokalna lista jawnych fraz dla strażnika: `.guard/forbidden.local.txt` (plik poza Git, po jednej frazie w linii) — przekaż maintainerowi bezpiecznym kanałem, jeśli ma być używana lokalnie.
