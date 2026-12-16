// Klasyfikacja zgłoszenia z formularza (bez AI, bez zależności): dział cyber oraz podejrzenie szkody lub reklamacji
// w treści. Rodzaj sprawy wybiera klient w polu „Czego dotyczy?” (functions/_lib/kinds.js); reguły tekstowe tylko
// dopisują do tematu znacznik ze znakiem zapytania ([SZKODA?], [REKLAMACJA?]), gdy treść przeczy wyborowi.
//
// Wydajność (Workers Free: 10 ms CPU na żądanie): reguły działają na tekście zamienionym na małe litery, z flagą `u`
// bez `i`, a „litera” to wąska klasa [a-z + łacińskie z polskimi] zamiast \p{L}. Kilkadziesiąt \p{L} z flagą `iu`
// kosztowało ok. 80 ms CPU przy pierwszym użyciu wyrażenia (kompilacja w V8). Dodatkowo na końcu pliku reguły są raz
// uruchamiane przy starcie modułu — w Workers to czas startu skryptu, nie CPU żądania klienta.

import { warsawISODate } from './format.js';

// ——— litery i granice słów ———
// \b w JS nie zna polskich liter („zaszyfrował\b” nie trafia) — zamieniamy na granice z klasy LET.
const LET = 'a-z\\u00df-\\u024f';
/** \p{L} → wąska klasa liter (także wewnątrz klasy znaków: [\p{L}\d]). */
const letters = (src) => src.replace(/\[\\p\{L\}/g, `[${LET}`).replace(/\\p\{L\}/g, `[${LET}]`);
/** Źródło reguły (pisane z \p{L} i \b dla czytelności) → RegExp na tekst małymi literami. */
const rx = (src, flags = 'u') =>
  new RegExp(letters(src.replace(/\\b(?=[a-zß-ɏ(\[])/g, `(?<![${LET}\\d])`).replace(/\\b/g, `(?![${LET}\\d])`)), flags);
/** Małe litery bez zmiany długości tekstu (indeksy trafień w tekście małymi literami = indeksy w oryginale). */
const lower = (s) => {
  const str = String(s ?? '');
  const l = str.toLowerCase();
  return l.length === str.length ? l : Array.from(str, (c) => (c.toLowerCase().length === c.length ? c.toLowerCase() : c)).join('');
};

// ——— dział cyber (zachowanie bez zmian od 5.11.2026) ———
// [CYBER_AURA] zamiast [AI_AURA]: formularz ze strony działu cyber (pole `topic` ustawiane w buildzie, zapasowo ścieżka
// strony) albo wiadomość ze słowami o cyberryzyku. Podsumowanie z konfiguratora nie decyduje — wymienia cały program.

export const TAG_SITE = '[AI_AURA]'; // znacznik każdej wiadomości z formularzy serwisu (filtry w skrzynce właściciela)
export const TAG_CYBER = '[CYBER_AURA]'; // zamiast TAG_SITE, gdy zapytanie dotyczy cyber
export const CYBER_PAGE = /^\/ubezpieczenie-cyber\//;
// słowa o cyberryzyku (bez ogólnych: „incydent” tylko z dopowiedzeniem — „incydent medyczny” to nie cyber);
// test na tekście małymi literami (isCyber robi to sam). \b — granica słowa ASCII, jak w regule z 5.11.2026.
export const CYBER_WORDS = new RegExp(
  [
    'cyber',
    'ransomware',
    'phishing',
    'malware',
    'ddos',
    'haker',
    'zaszyfrow',
    'socjotechni',
    '\\brodo\\b',
    'wyciek\\p{L}*\\s+(?:\\p{L}+\\s+)?(?:danych|informacji)',
    'dane\\s+(?:\\p{L}+\\s+)?wyciek',
    'naruszeni\\p{L}*\\s+(?:ochrony\\s+)?danych',
    'incydent\\p{L}*\\s+(?:bezpieczeństwa|informatyczn|teleinformatyczn|it\\b)',
    'kradzie\\p{L}*\\s+(?:danych|kluczy|haseł|tożsamości)',
    'włama\\p{L}*\\s+(?:do|na)\\s+(?:system|sieć|sieci|serwer|skrzynk|kont|poczt|aplikacj)',
    'atak\\p{L}*\\s+na\\s+(?:system|serwer|sieć|sieci|stronę|skrzynk|poczt)',
    'przej(?:ęci\\p{L}*|ął|ęli|ęła|ęto)\\s+(?:\\p{L}+\\s+)?kont(?:a|o|em|om|ach)?(?![\\p{L}])',
  ]
    .join('|')
    .replace(/\[\\p\{L\}/g, `[${LET}`)
    .replace(/\\p\{L\}/g, `[${LET}]`),
  'u',
);

/** @param {{ topic?: string, pagePath?: string, message?: string }} f */
export const isCyber = ({ topic = '', pagePath = '', message = '' }) =>
  topic === 'cyber' || CYBER_PAGE.test(pagePath) || CYBER_WORDS.test(lower(message));

// ——— szkoda i reklamacja w treści ———
// Szukamy ZDARZENIA albo INTENCJI („zgłaszam szkodę”, „klient nas pozwał”, „dostaliśmy wezwanie do zapłaty”,
// „ransomware zaszyfrował”, „żądają okupu”, „przelaliśmy pieniądze na obce konto”, „składam reklamację”), a nie samego
// słowa: „szkody i roszczenia w ostatnich latach: brak” to historia szkodowa w zapytaniu o ofertę, a „reklamacje
// klientów na błędy w aplikacji” — opis ryzyka klienta.
// Sprawdzamy KAŻDE trafienie w zdaniu, w obrębie jego członu (przecinek, średnik, myślnik, „ale”, „a”, „bo”…):
// trafienie pomijamy, gdy w tym członie przed nim jest warunek (jeśli, w razie, gdy, kiedy, w której…), przeczenie
// („nie mieliśmy”, „brak”) albo tryb przypuszczający („pozwałby”), oraz gdy człon to historia szkodowa („w 2023 r.”,
// „w ostatnich latach”, „ugoda”). Historia w innym członie tego samego zdania wyłącza trafienie, chyba że jego człon
// mówi o teraźniejszości („wczoraj”, „w tym tygodniu”) albo zaczyna się od „ale”, „lecz”, „jednak”.

const W = '(?:\\p{L}+[,]?\\s+)'; // jedno słowo przerwy
const G = '(?:[\\p{L}\\d][\\p{L}\\d.,]*\\s+)'; // jedno słowo albo liczba przerwy („80 000 zł”)
const TIME =
  '(?:wczoraj|przedwczoraj|dziś|dzisiaj|w\\s+nocy|rano|przed\\s+chwilą|w\\s+weekend|w\\s+(?:poniedziałek|wtorek|środę|czwartek|piątek|sobotę|niedzielę))';
// powitanie w tym samym zdaniu przed dopiskiem „Szkoda” / „Reklamacja” („Dzień dobry, Reklamacja — …”)
const GREET = '(?:(?:dzień\\s+dobry|witam|szanowni\\s+państwo)[,!.]?\\s+)?';
const DEVICE = '(?:laptop|komputer|telefon|smartfon|tablet|dysk|pendrive|nośnik|serwer|teczk|segregator)';

export const CLAIM = rx(
  [
    // zgłoszenie wprost
    `\\bzgłasza(?:m|my)\\s+${W}{0,2}?(?:szkod|roszcz|incydent|wyciek|atak|kradzie)`,
    `\\b(?:chc\\p{L}*|chciał\\p{L}*|musz\\p{L}*|prosz\\p{L}*\\s+o\\s+pomoc\\s+w)\\s+${W}{0,1}?zgło(?:sić|szeniu|szenie)\\s+${W}{0,2}?(?:szkod|roszcz|incydent)`,
    `^\\s*zgłoszenie\\s+(?:szkody|roszczenia|incydentu)`,
    // „Szkoda: …”, „Szkoda z polisy nr …” na początku zdania (dawna instrukcja na /kontakt/: „w wiadomości wpisz
    // «Szkoda»”); bez „Szkoda, że…” (przecinek = zwrot „szkoda, że”); „Szkoda, numer polisy …” / „SZKODA polisa …” — tak
    `^\\s*${GREET}szkoda\\s*(?:[:\\-–—.!]|$)`,
    `^\\s*${GREET}szkoda,?\\s+(?:z\\s+polisy|nr\\b|numer|w\\s+ramach\\s+polisy|polis\\p{L}*|do\\s+polisy)`,
    // mamy szkodę / doszło do…
    `\\b(?:mamy|mieliśmy|miałem|miałam|ponieśliśmy|powstała)\\s+${W}{0,2}?(?:szkod\\p{L}*|incydent|wyciek|włamani)`,
    `\\b(?:doszło|dochodzi)\\s+do\\s+${W}{0,1}?(?:szkody|wycieku|ataku|włamania|incydentu|naruszenia)`,
    `\\b(?:nastąpił\\p{L}*|miał\\p{L}*\\s+miejsce)\\s+${W}{0,1}?(?:wyciek|atak|włamanie|incydent|naruszenie)`,
    // pozwy, wezwania, kary, żądania
    `\\bpozwał\\p{L}*|\\bpozwali\\b|\\bzłożył\\p{L}*\\s+${W}{0,1}?pozew`,
    `\\b(?:mamy|dosta\\p{L}*|otrzyma\\p{L}*|wpłyn\\p{L}*|przysz\\p{L}*|przysła\\p{L}*|doręcz\\p{L}*)\\s+${W}{0,3}?(?:pozew|wezwani\\p{L}*\\s+(?:przedsądow\\p{L}*\\s+)?do\\s+zapłaty|przedsądow\\p{L}*\\s+wezwani|not\\p{L}*\\s+obciążeniow|żądani\\p{L}*\\s+(?:zapłaty|odszkodowania))`,
    `^\\s*(?:przedsądowe\\s+)?wezwanie\\s+do\\s+zapłaty`,
    `\\bklient\\p{L}*\\s+${W}{0,2}?(?:(?:żąda|domaga\\s+się)\\s+${W}{0,2}?(?:zapłaty|odszkodowania|zwrotu|kary|pokrycia|naprawienia)|grozi\\s+(?:nam\\s+)?(?:pozwem|sądem)|zarzuca\\s+nam|naliczył|obciążył|wystąpił\\s+z\\s+roszczeniem|zgłosił\\s+roszczenie)`,
    `\\bnaliczył\\p{L}*\\s+${W}{0,2}?kar`,
    // incydent cyber, który już się wydarzył
    `\\b(?:zaszyfrowa(?:ł|ła|li|ło|no)|wyciekł\\p{L}*|włamał\\p{L}*|włamano|zhakowa\\p{L}*|wykradzion\\p{L}*|wykradli|zainfekowa\\p{L}*)\\b`,
    `\\b(?:są|były|był|była|było|został\\p{L}*|zostały)\\s+${W}{0,1}?zaszyfrowan`,
    `\\b(?:padliśmy|padła|padł|staliśmy\\s+się)\\s+ofiarą`,
    `\\bprzej(?:ęto|ęli|ął|ęła)\\s+${W}{0,1}?(?:kont|skrzynk|poczt|profil|domen)`,
    `\\b(?:wyciek|atak|włamanie|incydent)\\p{L}*\\s+${W}{0,2}?${TIME}`,
    `${TIME}\\s+${W}{0,2}?(?:wyciek|atak|włamanie|incydent)`,
    // okup, blokada systemów
    `\\b(?:żąda\\p{L}*|zażąda\\p{L}*|domaga\\p{L}*\\s+się|chcą)\\s+${G}{0,3}?okup`,
    `\\bzapłaci(?:ł|ła|li)\\p{L}*\\s+${G}{0,3}?okup`,
    `\\bzablokowa(?:ł|ła|li|no)\\s+${W}{0,2}?(?:system|serwer|dostęp|komputer|plik|dan|sieć|sieci|kont)`,
    // fałszywa faktura, przelew na obce konto, podmieniony numer konta
    `\\b(?:przela(?:ł|ła|li)\\p{L}*|zapłaci(?:ł|ła|li)\\p{L}*|opłaci(?:ł|ła|li)\\p{L}*|wysła(?:ł|ła|li)\\p{L}*|(?:zrobi|wykona)(?:ł|ła|li)\\p{L}*\\s+przelew\\p{L}*)\\s+${G}{0,5}?(?:na\\s+(?:obce|fałszywe|podmienione|podstawione|niewłaściwe|złe|cudze|inne)\\s+(?:konto|rachunek)|(?:fałszyw|podrobion|podmienion|podstawion)\\p{L}*\\s+faktur)`,
    `\\bpodmieni(?:ł|ła|li|ono)\\b`,
    // zgubiony lub skradziony sprzęt i dokumenty
    `\\b(?:zgubi(?:ł|ła|li)\\p{L}*|ukra(?:dł|dła|dli)|skradziono|ukradziono|zgin(?:ął|ęła|ęły|ęło)|zaginął|zaginęła)\\s+${W}{0,3}?${DEVICE}`,
    `${DEVICE}\\p{L}*\\s+${W}{0,4}?(?:został\\p{L}*|zostały|był\\p{L}*)\\s+(?:skradzion|ukradzion|zgubion)`,
    `${DEVICE}\\p{L}*\\s+${W}{0,3}?(?:zgin(?:ął|ęła|ęły|ęło)|zaginął|zaginęła)`,
    // sprawa już w likwidacji
    `\\b(?:numer|nr)\\s+szkody\\b|\\blikwidator\\p{L}*`,
  ].join('|'),
  'gu',
);

export const COMPLAINT = rx(
  [
    // „Reklamacja”, „Reklamacja: …”, „Reklamacja dotycząca …” na początku zdania (instrukcja na /reklamacje/);
    // l.mn. („Reklamacje klientów…”) i inne przypadki („Reklamacji od klientów…”) nie trafiają
    `^\\s*${GREET}reklamacj[ai](?:\\s*(?:[:\\-–—.!]|$)|\\s+(?:dotycząc\\p{L}*|w\\s+sprawie|dot\\.|do\\s+(?:umowy|polisy|oferty|usług)))`,
    // składam / chcę złożyć / zgłaszam / wnoszę reklamację lub skargę (1. osoba — „klient złożył reklamację” to ryzyko klienta)
    `\\b(?:składa(?:m|my)|złoży(?:ć|łem|łam|liśmy)|zgłasza(?:m|my)|zgłosić|wnosz[ęe]|wnosimy|wnieść|przesyłam|przesyłamy)\\s+${W}{0,2}?(?:reklamacj|skarg[ęia])`,
    `\\breklamuj(?:ę|emy)\\b`,
    `\\bprosz\\p{L}*\\s+o\\s+(?:przyjęcie|rozpatrzenie|uwzględnienie)\\s+${W}{0,1}?reklamacj`,
    `\\bjako\\s+(?:formaln\\p{L}*\\s+)?reklamacj`,
    `\\b(?:moj|nasz)(?:a|ej|ą)\\s+reklamacj`,
    `\\bniezadowolon\\p{L}*\\s+z\\s+(?:obsługi|usług|współpracy|waszej|pana|pani|państwa)`,
  ].join('|'),
  'gu',
);

// warunek przed trafieniem w tym samym członie (także „gdy”, „kiedy”, „w której” — pytanie o zakres polisy)
const HYPOTHETICAL = rx(
  '\\b(?:jeśli|jeżeli|gdyby|gdy|kiedy|o\\s+ile|w\\s+razie|na\\s+wypadek|w\\s+któr\\p{L}*|ewentualn\\p{L}*|np\\.|na\\s+przykład|hipotetyczn\\p{L}*|załóżmy|co\\s+(?:jeśli|gdy|w\\s+sytuacji))',
);
const NEGATED = rx('(?:\\bnie|\\bbrak|\\bżadn\\p{L}*|\\bnigdy)\\s+(?:\\p{L}+\\s+)?$');
// tryb przypuszczający w samym trafieniu: „pozwałby”, „zaszyfrowaliby”
const CONDITIONAL = rx('(?:ł|li)(?:by|aby|oby|yby)\\b|liby\\b');
const HISTORY = rx(
  '\\b(?:w\\s+(?:ostatnich|poprzednich|minionych)\\s+(?:\\d+\\s+)?(?:lat|latach)|w\\s+przeszłości|lata\\s+temu|histori\\p{L}*\\s+szkod|szkodowość|ugod\\p{L}*|umorzon\\p{L}*|oddalon\\p{L}*|spraw\\p{L}*\\s+(?:została\\s+)?zakończon)',
);
const YEAR = /(?<![a-zß-ɏ\d])we?\s+(?:roku\s+)?((?:19|20)\d\d)(?!\d)/gu;
// człon mówi o teraźniejszości — historia z innego członu zdania go nie wyłącza
const NOW = rx(`(?:${TIME}|\\bteraz\\b|\\bwłaśnie\\b|\\bobecnie\\b|\\bniedawno\\b|\\bw\\s+tym\\s+(?:tygodniu|miesiącu)\\b|\\bdzisiejsz)`);
const CONTRAST = rx('^\\s*(?:ale|lecz|jednak|natomiast|tymczasem|zaś)\\b');
const RESET = rx('^\\s*(?:ale|a|lecz|jednak|natomiast|tymczasem|zaś|bo|ponieważ|gdyż|więc)\\b');
// granice członów: przecinek, średnik, nawias, myślnik (ze spacjami albo — –), spójnik przeciwstawny lub przyczynowy
const BOUNDARY = rx('[,;()]|\\s[-—–]+\\s|[—–]|\\s(?=(?:ale|a|lecz|bo|jednak|natomiast|ponieważ|gdyż|tymczasem|zaś|więc)\\s)', 'gu');

/** Zdania: koniec zdania + wielka litera albo nowa linia (na oryginale — potem małe litery). */
const sentences = (message) => String(message ?? '').split(/(?<=[.!?…])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ])|\n+/u);

/** Człony zdania (tekst małymi literami): [{ start, text }]. */
function clauses(s) {
  const out = [];
  let start = 0;
  for (const b of s.matchAll(BOUNDARY)) {
    const text = s.slice(start, b.index);
    if (text.trim()) out.push({ start, text }); // „, ale” — dwie granice obok siebie: bez pustego członu
    start = b.index + b[0].length;
  }
  out.push({ start, text: s.slice(start) });
  return out;
}

const pastYear = (text, year) => [...text.matchAll(YEAR)].some((x) => Number(x[1]) < year);
const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;

/**
 * Pierwsze zdanie, w którym `re` trafia w zdarzenie lub intencję (bez warunku, przeczenia i historii szkodowej).
 * @returns {{ match: string, sentence: string } | null}
 */
function firstHit(re, message, now) {
  const year = Number(warsawISODate(now).slice(0, 4)); // rok w Warszawie (1 stycznia 0:30 to już nowy rok)
  for (const original of sentences(message)) {
    const s = lower(original);
    re.lastIndex = 0;
    const hits = [...s.matchAll(re)];
    if (!hits.length) continue;
    const parts = clauses(s);
    const sentenceHistory = HISTORY.test(s) || pastYear(s, year);
    for (const m of hits) {
      const i = parts.findLastIndex((p) => p.start <= m.index);
      const part = parts[i];
      const before = s.slice(part.start, m.index);
      if (HYPOTHETICAL.test(before) || NEGATED.test(before) || CONDITIONAL.test(m[0])) continue;
      // „Jeśli, na przykład, hakerzy zaszyfrowali…” — warunek w krótkim członie tuż przed
      const prev = parts[i - 1];
      if (prev && words(prev.text) <= 3 && HYPOTHETICAL.test(prev.text) && !RESET.test(part.text)) continue;
      if (HISTORY.test(part.text) || pastYear(part.text, year)) continue;
      if (sentenceHistory && !NOW.test(part.text) && !CONTRAST.test(part.text)) continue;
      return { match: original.slice(m.index, m.index + m[0].length).trim(), sentence: original.trim() };
    }
  }
  return null;
}

/** Czy treść wygląda na zgłoszenie szkody lub roszczenia? */
export const claimHit = (message, now = new Date()) => firstHit(CLAIM, message, now);
/** Czy treść wygląda na reklamację? */
export const complaintHit = (message, now = new Date()) => firstHit(COMPLAINT, message, now);

/**
 * Znaczniki rodzaju sprawy do tematu, w stałej kolejności: najpierw szkoda, potem reklamacja.
 * Pewne ([SZKODA], [REKLAMACJA]) pochodzą z pola „Czego dotyczy?”; ze znakiem zapytania — z reguł tekstowych,
 * tylko gdy pole mówi co innego (także gdy pola brak: stara wersja strony w cache przeglądarki).
 * @param {string | null} kind
 * @param {{ claim: unknown, complaint: unknown }} hits
 */
export function typeTags(kind, hits) {
  const tags = [];
  if (kind === 'szkoda') tags.push('[SZKODA]');
  else if (hits.claim) tags.push('[SZKODA?]');
  if (kind === 'reklamacja') tags.push('[REKLAMACJA]');
  else if (hits.complaint) tags.push('[REKLAMACJA?]');
  return tags;
}

/**
 * Cała klasyfikacja zgłoszenia.
 * @param {{ kind: string | null, topic?: string, pagePath?: string, message: string, now?: Date }} f
 */
export function classify({ kind, topic = '', pagePath = '', message, now = new Date() }) {
  const claim = kind === 'szkoda' ? null : claimHit(message, now);
  const complaint = kind === 'reklamacja' ? null : complaintHit(message, now);
  const cyber = isCyber({ topic, pagePath, message });
  return { cyber, claim, complaint, tags: typeTags(kind, { claim, complaint }) };
}

// Rozgrzewka przy starcie modułu: V8 kompiluje wyrażenia regularne przy pierwszym i ponownie (do kodu maszynowego) przy
// kolejnym użyciu. Robimy to tu, w czasie startu skryptu, a nie w pierwszym żądaniu klienta (limit CPU na żądanie).
for (let i = 0; i < 2; i++) {
  classify({
    kind: null,
    message:
      'Dzień dobry, w 2023 r. nie mieliśmy szkód, ale wczoraj ransomware zaszyfrował serwery, jeśli to możliwe. Składam reklamację.\nSzkoda: klient nas pozwał',
    now: new Date(0),
  });
}
