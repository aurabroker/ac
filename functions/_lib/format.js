// Normalizacja danych z formularza do e-maila (bez zależności): telefon, nazwa firmy, czas warszawski, termin reklamacji.

/**
 * Telefon: polskie numery jako „+48 600 123 456” (link tel:+48600123456); inne międzynarodowe — jak wpisano, z linkiem;
 * reszta — jak wpisano, bez linku.
 * @returns {{ display: string, href: string | null } | null}
 */
export function formatPhone(raw) {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  let d = s.replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (/^0\d{9}$/.test(d)) d = d.slice(1); // dawny prefiks międzymiastowy „0 22 …”
  if (/^\d{9}$/.test(d)) d = '+48' + d;
  if (/^48\d{9}$/.test(d)) d = '+' + d;
  if (/^\+48\d{9}$/.test(d)) {
    const n = d.slice(3);
    return { display: `+48 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`, href: d };
  }
  return /^\+\d{7,15}$/.test(d) ? { display: s, href: d } : { display: s, href: null };
}

// formy prawne → zapis kanoniczny; granice słów Unicode, bo \b w JS nie zna polskich liter.
// Skróty bez kropki („SA”, „sc”, „spk”) tylko na końcu nazwy — w środku to częściej słowo albo skrótowiec.
const LEGAL = [
  { re: 'spółka\\s+z\\s+ograniczoną\\s+odpowiedzialnością', val: 'sp. z o.o.' },
  { re: 'sp(?:ółka|\\.)?\\s*z\\s*o\\.?\\s*o\\.?', val: 'sp. z o.o.' },
  { re: 'spółka\\s+komandytowo[-\\s]akcyjna', val: 'S.K.A.' },
  { re: 'spółka\\s+komandytowa', val: 'sp.k.' },
  { re: 'spółka\\s+jawna', val: 'sp.j.' },
  { re: 'spółka\\s+partnerska', val: 'sp.p.' },
  { re: 'prosta\\s+spółka\\s+akcyjna', val: 'P.S.A.' },
  { re: 'spółka\\s+akcyjna', val: 'S.A.' },
  { re: 'spółka\\s+cywilna', val: 's.c.' },
  { re: 's\\.?\\s*k\\.?\\s*a\\.?', val: 'S.K.A.', short: true },
  { re: 'sp\\.?\\s*k\\.?', val: 'sp.k.', short: true },
  { re: 'sp\\.?\\s*j\\.?', val: 'sp.j.', short: true },
  { re: 'sp\\.?\\s*p\\.?', val: 'sp.p.', short: true },
  { re: 'p\\.?\\s*s\\.?\\s*a\\.?', val: 'P.S.A.', short: true },
  { re: 's\\.?\\s*a\\.?', val: 'S.A.', short: true },
  { re: 's\\.?\\s*c\\.?', val: 's.c.', short: true },
];
const LEGAL_RE = new RegExp(LEGAL.map(({ re }) => `(?<![\\p{L}\\d])(${re})(?=$|[\\s,;)])`).join('|'), 'giu');
const SMALL = new Set(['a', 'i', 'o', 'u', 'w', 'z', 'we', 'ze', 'na', 'do', 'od', 'po', 'za', 'pod', 'nad', 'przy', 'oraz', 'dla', 'and', 'of', 'the']);
const ACRONYMS = new Set(['it', 'ai', 'ict', 'hr', 'pr', 'ux', 'ui', 'b2b', 'saas', 'erp', 'crm', 'iot', 'pl', 'eu']);

/** Wielkie litery w nazwie wpisanej CAPSLOCKIEM albo samymi małymi literami (słowa z imienia i nazwiska — jak w polu imienia). */
function recase(s, shouting, known) {
  let first = true;
  return s.replace(/\p{L}[\p{L}\d'’-]*/gu, (w) => {
    const lower = w.toLocaleLowerCase('pl');
    const isFirst = first;
    first = false;
    if (known.has(lower)) return known.get(lower);
    if (ACRONYMS.has(lower)) return lower.toLocaleUpperCase('pl');
    if (!isFirst && SMALL.has(lower)) return lower;
    if (shouting && w.length <= 3) return w; // „IBM”, „PKO” — prawdopodobnie skrótowiec
    return lower[0].toLocaleUpperCase('pl') + lower.slice(1);
  });
}

/**
 * Nazwa firmy: forma prawna w zapisie kanonicznym („sp z o o” → „sp. z o.o.”), nazwa CAPSLOCKIEM lub małymi literami
 * → wielkie litery na początku słów. Reszta bez zmian (także to, co jest po formie prawnej).
 * @param {unknown} raw
 * @param {string} [person] imię i nazwisko z formularza — te słowa w nazwie JDG dostają zapis z pola imienia („JAN” → „Jan”)
 * @returns {{ value: string, typed: string, changed: boolean, legal: boolean } | null}
 */
export function normalizeCompany(raw, person = '') {
  const typed = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!typed) return null;
  /** @type {{ text: string, legal: boolean }[]} */
  const parts = [];
  let last = 0;
  for (const m of typed.matchAll(LEGAL_RE)) {
    const form = LEGAL[m.slice(1).findIndex((g) => g !== undefined)];
    if (form.short && !m[0].includes('.') && typed.slice(m.index + m[0].length).trim()) continue;
    if (m.index > last) parts.push({ text: typed.slice(last, m.index), legal: false });
    parts.push({ text: form.val, legal: true });
    last = m.index + m[0].length;
  }
  if (last < typed.length) parts.push({ text: typed.slice(last), legal: false });
  const letters = parts
    .filter((p) => !p.legal)
    .map((p) => p.text)
    .join('')
    .replace(/[^\p{L}]/gu, '');
  const known = new Map(
    (String(person).match(/\p{L}[\p{L}'’-]*/gu) || [])
      .filter((w) => w.length > 1 && w !== w.toLocaleUpperCase('pl') && w !== w.toLocaleLowerCase('pl'))
      .map((w) => [w.toLocaleLowerCase('pl'), w]),
  );
  const shouting = letters.length > 3 && letters === letters.toLocaleUpperCase('pl') && letters !== letters.toLocaleLowerCase('pl');
  const flat = letters.length > 3 && letters === letters.toLocaleLowerCase('pl') && letters !== letters.toLocaleUpperCase('pl');
  const value = parts
    .map((p) => (p.legal || !(shouting || flat) ? p.text : recase(p.text, shouting, known)))
    .join('')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
  return { value, typed, changed: value !== typed, legal: parts.some((p) => p.legal) };
}

// Formatery tworzone raz, przy starcie modułu: pierwsze `new Intl.DateTimeFormat` ładuje dane strefy i języka
// (ok. 13 ms CPU) — w Workers liczy się to do startu skryptu, a nie do limitu CPU żądania klienta.
const WARSAW = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'Europe/Warsaw',
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const UTC_DAY = new Intl.DateTimeFormat('pl-PL', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
WARSAW.formatToParts(new Date(0));
UTC_DAY.formatToParts(new Date(0));

/** Części daty w strefie Europe/Warsaw (z sekundami; warsaw() używa ich tylko na życzenie). */
function warsawParts(date) {
  return Object.fromEntries(WARSAW.formatToParts(date).map((x) => [x.type, x.value]));
}

/** Dzień w Warszawie jako „2026-12-16” (klucze liczników, data w poleceniu dla AI). */
export function warsawISODate(date) {
  const p = warsawParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/** „śr 16.12.2026, 12:53” (czas warszawski; z sekundami: „12:53:07”). */
export function warsaw(date, withSeconds = false) {
  const p = warsawParts(date);
  return `${p.weekday.replace('.', '')} ${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}${withSeconds ? ':' + p.second : ''}`;
}

/**
 * Data `days` dni po dniu wpływu (kalendarz warszawski), np. termin odpowiedzi na reklamację: „pt 15.01.2027”.
 * Dnia wpływu nie liczymy (art. 111 § 2 KC); przesunięcia z dnia wolnego (art. 115 KC) nie stosujemy — odpowiadamy wcześniej.
 */
export function warsawDatePlus(date, days) {
  const p = warsawParts(date);
  const d = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day) + days, 12));
  const q = Object.fromEntries(UTC_DAY.formatToParts(d).map((x) => [x.type, x.value]));
  return `${q.weekday.replace('.', '')} ${q.day}.${q.month}.${q.year}`;
}
