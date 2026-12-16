#!/usr/bin/env node
// Testy formularza kontaktowego (functions/api/kontakt.js + functions/_lib/*) — Node, bez sieci i bez zależności.
// Resend i Cloudflare Turnstile są atrapami (globalThis.fetch), cache brzegowy Cloudflare — mapą (globalThis.caches).
// Uruchom: npm run test:kontakt  (albo: node scripts/test-kontakt.mjs). Kod wyjścia 1 = coś nie przeszło.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

// ——— atrapy środowiska Cloudflare ———
const cacheStore = new Map();
globalThis.caches = {
  default: {
    match: async (req) => cacheStore.get(req.url),
    put: async (req, res) => void cacheStore.set(req.url, res),
  },
};
/** @type {any[]} */ let sent = [];
/** @type {any[]} */ let verifyCalls = [];
const net = { resend: 'ok', turnstile: 'ok' };
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url === 'https://api.resend.com/emails') {
    if (net.resend === 'throw') throw new TypeError('fetch failed');
    sent.push(JSON.parse(init.body));
    return net.resend === 'fail' ? new Response('{"message":"błąd"}', { status: 500 }) : Response.json({ id: 'test-email-id' });
  }
  if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
    if (net.turnstile === 'throw') throw new TypeError('fetch failed');
    if (net.turnstile === '500') return new Response('', { status: 500 });
    const b = JSON.parse(init.body);
    verifyCalls.push(b);
    const known = ['token-ok', 'token-zla-akcja', 'token-zly-host'].includes(b.response);
    return Response.json({
      success: known,
      action: b.response === 'token-zla-akcja' ? 'inna' : 'kontakt',
      hostname: b.response === 'token-zly-host' ? 'evil.example' : 'www.auraconsulting.pl',
    });
  }
  throw new Error(`Nieoczekiwane żądanie sieciowe w teście: ${url}`);
};

const { onRequestPost, onRequest } = await import('../functions/api/kontakt.js');
const { claimHit, complaintHit, classify, isCyber, TAG_SITE, TAG_CYBER } = await import('../functions/_lib/classify.js');
const { buildMail, buildSubject, parseConfig, HTML_MAX_BYTES, SUBJECT_MAX } = await import('../functions/_lib/mail.js');
const { formatPhone, normalizeCompany, warsaw, warsawDatePlus } = await import('../functions/_lib/format.js');
const { KINDS, KIND_DEFAULT, KIND_PARAM } = await import('../functions/_lib/kinds.js');

// ——— mini-runner ———
let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
  } catch (e) {
    failures.push(name);
    console.error(`✗ ${name}\n  ${String(e && e.message).split('\n').join('\n  ')}`);
  }
}
const reset = () => {
  sent = [];
  verifyCalls = [];
  net.resend = 'ok';
  net.turnstile = 'ok';
};

// ——— żądania ———
const SITE = 'https://www.auraconsulting.pl';
let ipSeq = 0;
const nextIp = () => `10.0.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;
const base = (extra = {}) => ({
  name: 'Jan Testowy',
  email: 'jan@firma-testowa.example',
  phone: '600123456',
  company: 'firma testowa sp z o o',
  message: 'Proszę o ofertę OC zawodowego dla software house (8 osób, klienci w Polsce).',
  consent: 'on',
  pageTitle: 'Kontakt',
  pageUrl: `${SITE}/kontakt/`,
  t: String(Date.now() - 60_000),
  kind: 'oferta',
  ...extra,
});
const envBase = (extra = {}) => ({ RESEND_API_KEY: 're_test_dummy', CONTACT_TO: 'skrzynka@test.example', ...extra });
function jsonReq(body, { origin = SITE, referer, ip = nextIp() } = {}) {
  const headers = { 'content-type': 'application/json', 'cf-connecting-ip': ip };
  if (origin) headers.origin = origin;
  if (referer) headers.referer = referer;
  return new Request(`${SITE}/api/kontakt`, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
}
function formReq(fields, { origin = SITE, ip = nextIp() } = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return new Request(`${SITE}/api/kontakt`, { method: 'POST', headers: { origin, 'cf-connecting-ip': ip }, body: fd });
}
async function post(req, env = envBase()) {
  const res = await onRequestPost({ request: req, env });
  const type = res.headers.get('content-type') || '';
  return { res, status: res.status, body: type.includes('json') ? await res.json() : null };
}
const NOW = new Date('2026-12-16T11:53:07Z'); // śr 16.12.2026, 12:53:07 w Warszawie

// ═══ 1. Reguła szkody: 24 zdania z analizy 16.12.2026 + przypadki z ustaleń ═══
const CLAIM_CASES = [
  [false, 'Szkody i roszczenia w ostatnich latach: brak.'],
  [false, 'Czy polisa obejmuje szkody wynikające z błędów modelu AI (np. błędna odpowiedź chatbota)?'],
  [false, 'Co, jeśli błąd popełni podwykonawca — czy ubezpieczyciel będzie dochodził od niego regresu?'],
  [false, 'Czy wyciek danych klienta z mojej winy jest objęty, czy potrzebuję osobnego cyber?'],
  [false, 'Nie mieliśmy żadnych szkód ani roszczeń od klientów.'],
  [false, 'Co jeśli klient nas pozwie za opóźnienie wdrożenia?'],
  [false, 'W razie wycieku danych potrzebujemy pomocy prawnej i PR.'],
  [false, 'Historia szkodowa: czysta od 2019 r.'],
  [false, 'Dziś chcę zapytać o ofertę cyber, bo boimy się ataku ransomware.'],
  [false, 'W 2023 r. klient pozwał nas o 40 tys. zł — sprawa zakończona ugodą.'],
  [false, 'Nasz największy klient żąda polisy OC z sumą 2 mln zł.'],
  [false, 'Umowa wymaga pokrycia szkód do 1 mln zł, proszę o ofertę OC zawodowego.'],
  [true, 'Dzień dobry, zgłaszam szkodę z polisy OC zawodowego.'],
  [true, 'Klient pozwał nas o 300 tys. zł za błędy we wdrożeniu.'],
  [true, 'Dostaliśmy wezwanie do zapłaty od klienta — 120 tys. zł kary umownej.'],
  [true, 'Wyciek danych wczoraj — ktoś wystawił bazę klientów w sieci.'],
  [true, 'Dziś w nocy ransomware zaszyfrował nam dwa serwery.'],
  [true, 'Otrzymaliśmy od klienta przedsądowe wezwanie do zapłaty.'],
  [true, 'Mamy szkodę: klient twierdzi, że przez nasz błąd stracił dane.'],
  [true, 'Padliśmy ofiarą phishingu, księgowa zrobiła przelew na fałszywe konto.'],
  [true, 'Klient naliczył nam karę umowną za przestój systemu i grozi pozwem.'],
  [true, 'Chciałbym zgłosić roszczenie klienta wobec naszej firmy.'],
  [true, 'Klient domaga się od nas odszkodowania za utracone dane.'],
  [true, 'W piątek ktoś przejął konto pocztowe prezesa i rozesłał faktury.'],
  // dodatkowe: dzisiejsza reguła ich nie łapała albo łapała źle
  [true, 'Dzień dobry, klient nas pozwał za błąd w integracji.'],
  [true, 'Wezwanie do zapłaty od klienta na 50 tys. zł — co robić?'],
  [true, 'Ransomware zaszyfrował nam pliki na serwerze.'],
  [true, 'Szkoda: zalało serwerownię, polisa nr 12/2026.'],
  [true, 'Szkoda z polisy OC nr 12/2026.'],
  [false, 'Szkoda, że nie odpisaliście wcześniej.'],
  [false, 'Jeżeli klient nas pozwie, czy polisa pokryje koszty obrony?'],
  // integracja 16.12: dopisek z dotychczasowej instrukcji na /kontakt/ („wpisz «Szkoda» i numer polisy”)
  [true, 'Szkoda, numer polisy 12/2026.'],
  [true, 'SZKODA polisa OC 12/2026'],
  [true, 'Dzień dobry, szkoda nr polisy 12/2026, klient zgłosił roszczenie.'],
  [false, 'Dzień dobry, szkoda, że tak późno piszę.'],
  // przegląd 16.12: każde trafienie w zdaniu, warunek/przeczenie/historia w obrębie członu, nowe zdarzenia
  [true, 'Nie mieliśmy szkody od lat, ale wczoraj ransomware zaszyfrował nam serwery.'],
  [true, 'W 2023 r. mieliśmy jedną szkodę zakończoną ugodą, a w tym tygodniu klient nas pozwał o 300 000 zł.'],
  [true, 'Jeśli to możliwe, proszę o pilny kontakt, bo dziś w nocy zaszyfrowano nam dane na serwerze.'],
  [true, 'Hakerzy zablokowali nam systemy i żądają okupu w bitcoinach.'],
  [true, 'Pracownik zgubił laptopa z danymi klientów, czy to podlega zgłoszeniu?'],
  [true, 'Ktoś przejął skrzynkę prezesa i wysłał fałszywą fakturę, przelaliśmy 80 000 zł na obce konto.'],
  [true, 'Księgowa zapłaciła fałszywą fakturę na 40 tys. zł.'],
  [true, 'Rano okazało się, że serwery są zaszyfrowane.'],
  [true, 'Wczoraj, gdy księgowa otworzyła załącznik, ransomware zaszyfrował serwery.'],
  [false, 'Czy polisa obejmie sytuację, gdy hakerzy zaszyfrowali dane klienta?'],
  [false, 'Czy polisa pokryje koszty, kiedy wyciekły dane klientów?'],
  [false, 'Czy polisa zadziała, jeśli klient pozwałby nas za opóźnienie?'],
  [false, 'Czy polisa obejmuje sytuację, w której klient nas pozwał?'],
  [false, 'Klient pozwał nas o 40 tys. zł, sprawa zakończona ugodą w 2024 r.'],
  [false, 'W przeszłości mieliśmy jedną szkodę, klient nas pozwał o 20 tys. zł.'],
  [false, 'Jeśli, na przykład, hakerzy zaszyfrowali dane, czy polisa pokryje okup?'],
  [false, 'Czy polisa obejmuje skradziony laptop i przelew na fałszywe konto?'],
];
await test(`reguła szkody: ${CLAIM_CASES.length} zdań (24 z analizy + dodatkowe)`, () => {
  const wrong = CLAIM_CASES.filter(([exp, s]) => !!claimHit(s, NOW) !== exp).map(([exp, s]) => `${exp ? 'nie złapała' : 'fałszywy alarm'}: ${s}`);
  assert.deepEqual(wrong, []);
});

// ═══ 2. Reguła reklamacji ═══
const COMPLAINT_CASES = [
  [true, 'Reklamacja'],
  [true, 'Reklamacja: porównanie ofert było niepełne.'],
  [true, 'Reklamacja dotycząca obsługi polisy.'],
  [true, 'Składam reklamację na sposób obsługi mojej polisy.'],
  [true, 'Chciałbym złożyć reklamację.'],
  [true, 'Proszę o rozpatrzenie mojej reklamacji z 3.11.2026.'],
  [true, 'Proszę traktować tę wiadomość jako reklamację.'],
  [true, 'Jestem niezadowolony z obsługi.'],
  [false, 'Reklamacje klientów na błędy w aplikacji to nasz największy problem.'],
  [false, 'Prowadzimy sklep i obsługujemy reklamacje klientów na błędy w aplikacji.'],
  [false, 'Reklamacji od klientów mamy kilka miesięcznie.'],
  [false, 'Czy OC obejmuje koszty reklamacji klientów?'],
  [false, 'Klient złożył reklamację na nasze oprogramowanie.'],
  [false, 'Jeśli będę chciał złożyć reklamację, jak to zrobić?'],
  [false, 'Nie składam reklamacji, tylko pytam o termin.'],
  // integracja 16.12: dopisek „Reklamacja” po powitaniu w tym samym zdaniu
  [true, 'Dzień dobry, Reklamacja — nie dostałem polisy na czas.'],
  [false, 'Dzień dobry, reklamacje klientów to nasz problem.'],
];
await test('reguły: rok historii szkodowej liczony w Warszawie (1 stycznia 0:30 to już nowy rok)', () => {
  const newYear = new Date('2026-12-31T23:30:00Z'); // pt 01.01.2027, 00:30 w Warszawie
  assert.equal(claimHit('W 2026 r. klient nas pozwał.', newYear), null);
  assert.ok(claimHit('W 2026 r. klient nas pozwał.', new Date('2026-12-31T22:30:00Z')), 'jeszcze 2026 w Warszawie');
});
await test('reguły: CPU — wyrażenia skompilowane przy starcie modułu, wywołanie na 5000 znakach < 15 ms', () => {
  const big = ('Prosimy o ofertę, klient nas pozwał, jeśli w 2023 r. nie mieliśmy szkód. ').repeat(80).slice(0, 5000);
  for (const m of [big, 'a'.repeat(5000), 'mamy '.repeat(1000), 'Szkoda.\n'.repeat(700)]) {
    const t0 = performance.now();
    classify({ kind: null, message: m, now: NOW });
    assert.ok(performance.now() - t0 < 15, `${(performance.now() - t0).toFixed(1)} ms`);
  }
});
await test('reguła reklamacji: intencja, nie samo słowo', () => {
  const wrong = COMPLAINT_CASES.filter(([exp, s]) => !!complaintHit(s, NOW) !== exp).map(([exp, s]) => `${exp ? 'nie złapała' : 'fałszywy alarm'}: ${s}`);
  assert.deepEqual(wrong, []);
});

// ═══ 3. Dział cyber — zachowanie bez zmian (wyniki dzisiejszej reguły, zamrożone 16.12.2026) ═══
const CYBER_FIXTURES = [
  ['', '/kontakt/', 'Proszę o ofertę OC zawodowego dla software house.', false],
  ['cyber', '/kontakt/', 'Proszę o ofertę OC.', true],
  ['', '/ubezpieczenie-cyber/', 'Proszę o ofertę.', true],
  ['', '/ubezpieczenie-cyber/ransomware/', 'Pytanie ogólne.', true],
  ['', '/oc-cyber-dla-it/', 'Interesuje nas polisa Cyber.', true],
  ['', '/kontakt/', 'Mieliśmy atak ransomware w zeszłym tygodniu.', true],
  ['', '/kontakt/', 'Boimy się phishingu i malware.', true],
  ['', '/kontakt/', 'Atak DDoS na sklep.', true],
  ['', '/kontakt/', 'Hakerzy przejęli skrzynkę.', true],
  ['', '/kontakt/', 'Dane klientów zaszyfrowane.', true],
  ['', '/kontakt/', 'Socjotechnika w księgowości.', true],
  ['', '/kontakt/', 'Czy polisa obejmuje kary RODO?', true],
  ['', '/kontakt/', 'Rodos to wyspa.', false],
  ['', '/kontakt/', 'Wyciek danych osobowych klientów.', true],
  ['', '/kontakt/', 'Wyciekły nam dane.', false],
  ['', '/kontakt/', 'Dane mogły wyciec.', false],
  ['', '/kontakt/', 'Naruszenie ochrony danych osobowych.', true],
  ['', '/kontakt/', 'Incydent bezpieczeństwa w firmie.', true],
  ['', '/kontakt/', 'Incydent medyczny w przychodni.', false],
  ['', '/kontakt/', 'Incydent IT w nocy.', true],
  ['', '/kontakt/', 'Kradzież danych logowania.', true],
  ['', '/kontakt/', 'Kradzież samochodu służbowego.', false],
  ['', '/kontakt/', 'Włamanie do systemu księgowego.', true],
  ['', '/kontakt/', 'Włamanie do magazynu.', false],
  ['', '/kontakt/', 'Atak na serwer pocztowy.', true],
  ['', '/kontakt/', 'Atak na rynek konkurencji.', false],
  ['', '/kontakt/', 'Ktoś przejął konto prezesa.', true],
  ['', '/kontakt/', 'Przejęcie kontaktów handlowych.', false],
  ['', '/kontakt/', 'Przejęto nam konta w banku.', true],
  ['', '/kontakt/', 'Szkoda: zalało serwerownię.', false],
  ['', '/reklamacje/', 'Reklamacja dotycząca obsługi.', false],
  ['ai', '/ubezpieczenie-ai/', 'Chatbot halucynuje.', false],
];
await test('dział cyber: wyniki jak w dzisiejszej regule (32 przypadki)', () => {
  const wrong = CYBER_FIXTURES.filter(([topic, pagePath, message, exp]) => isCyber({ topic, pagePath, message }) !== exp);
  assert.deepEqual(wrong, []);
});

// ═══ 4. Temat: znaczniki z pola i z treści ═══
const SUBJECT_CASES = [
  // [opis, pola, oczekiwany temat]
  ['oferta, zwykła treść', {}, '[AI_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['pole: szkoda', { kind: 'szkoda' }, '[AI_AURA] [SZKODA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['pole: reklamacja', { kind: 'reklamacja' }, '[AI_AURA] [REKLAMACJA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['pole: polisa', { kind: 'polisa' }, '[AI_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['pole: inne', { kind: 'inne' }, '[AI_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['oferta, ale treść o pozwie → [SZKODA?]', { message: 'Klient pozwał nas o 300 tys. zł za błędy we wdrożeniu.' }, '[AI_AURA] [SZKODA?] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['szkoda + treść o pozwie → bez „?”', { kind: 'szkoda', message: 'Klient pozwał nas o 300 tys. zł za błędy we wdrożeniu.' }, '[AI_AURA] [SZKODA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['reklamacja + treść o szkodzie', { kind: 'reklamacja', message: 'Zgłaszam szkodę, a ubezpieczyciel od miesiąca nie odpowiada.' }, '[AI_AURA] [SZKODA?] [REKLAMACJA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['szkoda + treść reklamacji', { kind: 'szkoda', message: 'Składam reklamację: zgłoszenie szkody leży od miesiąca.' }, '[AI_AURA] [SZKODA] [REKLAMACJA?] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['oferta, „reklamacje klientów” w opisie ryzyka', { message: 'Obsługujemy reklamacje klientów na błędy w aplikacji, prosimy o ofertę OC.' }, '[AI_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['oferta, „szkody: brak” w zapytaniu', { message: 'Prosimy o ofertę OC. Szkody i roszczenia w ostatnich latach: brak.' }, '[AI_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['brak pola (stara strona), „Reklamacja: …”', { kind: undefined, message: 'Reklamacja: porównanie ofert nie zawierało udziału własnego.' }, '[AI_AURA] [REKLAMACJA?] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['brak pola, zwykła treść', { kind: undefined }, '[AI_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['strona cyber + szkoda', { kind: 'szkoda', pageTitle: 'Ubezpieczenie cyber dla firm', pageUrl: `${SITE}/ubezpieczenie-cyber/` }, '[CYBER_AURA] [SZKODA] Firma Testowa sp. z o.o. (Jan Testowy) · Ubezpieczenie cyber dla firm'],
  ['pole topic=cyber', { topic: 'cyber' }, '[CYBER_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['słowa o cyber w treści', { message: 'Boimy się ataku ransomware, prosimy o ofertę.' }, '[CYBER_AURA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt'],
  ['bez firmy → imię i nazwisko', { company: '' }, '[AI_AURA] Jan Testowy · Kontakt'],
  ['JDG: imię w nazwie firmy → bez powtórzenia', { company: 'JAN TESTOWY USŁUGI IT' }, '[AI_AURA] Jan Testowy Usługi IT · Kontakt'],
];
for (const [desc, fields, expected] of SUBJECT_CASES) {
  await test(`temat (ścieżka JSON): ${desc}`, async () => {
    reset();
    const { status } = await post(jsonReq(base(fields)));
    assert.equal(status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].subject, expected);
  });
}
await test('temat: [PODGLĄD] w podglądzie, zaraz po znaczniku serwisu', async () => {
  reset();
  await post(jsonReq(base({ kind: 'szkoda', topic: 'cyber' })), envBase({ CONTACT_ENV: 'preview' }));
  assert.equal(sent[0].subject, '[CYBER_AURA] [PODGLĄD] [SZKODA] Firma Testowa sp. z o.o. (Jan Testowy) · Kontakt');
});
await test('temat: ≤ 200 znaków, znaczniki przetrwają skracanie, nawiasy z tekstu klienta neutralizowane', () => {
  const s = buildSubject({ cyber: true, preview: true, tags: ['[SZKODA]', '[REKLAMACJA?]'], sender: 'X'.repeat(150) + ' sp. z o.o. (Jan [AI_AURA] Kowalski)', pageTitle: 'T'.repeat(120) });
  assert.ok(Array.from(s).length <= SUBJECT_MAX, `długość ${Array.from(s).length}`);
  assert.ok(s.startsWith('[CYBER_AURA] [PODGLĄD] [SZKODA] [REKLAMACJA?] '), s);
  assert.ok(!s.includes('[AI_AURA]'), 'znacznik z tekstu klienta nie może udawać naszego');
  assert.ok(s.endsWith('…'));
  const t = buildSubject({ cyber: false, preview: false, tags: [], sender: 'Firma', pageTitle: 'T'.repeat(300) });
  assert.ok(t.startsWith('[AI_AURA] Firma · TTT') && Array.from(t).length <= SUBJECT_MAX && t.endsWith('…'));
  assert.equal(TAG_SITE, '[AI_AURA]');
  assert.equal(TAG_CYBER, '[CYBER_AURA]');
});
await test('temat: jedna linia (bez \\r \\n z pól klienta)', async () => {
  reset();
  await post(jsonReq(base({ name: 'Jan\r\nBcc: x@y.example', company: 'A\nB', pageTitle: 'Kontakt\r\nX' })));
  assert.ok(!/[\r\n]/.test(sent[0].subject), sent[0].subject);
});

// ═══ 5. HTML: escapowanie, bezpieczne linki, wstrzyknięcia ═══
await test('HTML: tekst klienta escapowany, linki tylko mailto:/tel:/nasz serwis', async () => {
  reset();
  await post(
    jsonReq(
      base({
        name: '<script>alert(1)</script> Jan',
        company: '"><img src=x onerror=alert(1)>',
        phone: '<b>600</b>',
        message: 'Treść <b onmouseover="x()">pogrubiona</b> i <a href="javascript:alert(1)">link</a>.\n- punkt <img src=x>\n1) <script>x</script>\nKwota: 5 000 zł &#39;k \'k',
        pageTitle: '</title><script>alert(2)</script>',
        pageUrl: 'https://evil.example/phish',
        config: '<script>alert(3)</script>\nPROFIL FIRMY\n- Działalność: <img src=x>',
      }),
      { referer: `${SITE}/kontakt/` },
    ),
  );
  const { html, text } = sent[0];
  assert.ok(!/<script/i.test(html), 'surowy <script> w HTML');
  assert.ok(!/<img/i.test(html), 'surowy <img> w HTML');
  assert.ok(!/<b onmouseover/i.test(html), 'atrybut zdarzenia w HTML');
  assert.ok(!/href="javascript:/i.test(html), 'link javascript:');
  const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  const bad = hrefs.filter((h) => !/^(mailto:|tel:\+\d+$|https:\/\/www\.auraconsulting\.pl\/)/.test(h));
  assert.deepEqual(bad, [], 'niedozwolone linki');
  assert.ok(!html.includes('evil.example'), 'pageUrl spoza serwisu nie może być linkiem');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'imię widoczne jako tekst');
  assert.ok(!/<(?:p|table|tr|td|div|span|b style|a href)[\s>]/i.test(text.replace(/<b onmouseover="x\(\)">|<a href="javascript:alert\(1\)">/g, '')), 'wersja tekstowa bez znaczników z szablonu');
  assert.ok(text.includes('Treść <b onmouseover="x()">pogrubiona</b>'), 'tekst klienta w wersji tekstowej bez zmian (text/plain)');
});
await test('HTML: adres e-mail z „?bcc=” nie dopisuje odbiorców do mailto:', () => {
  const m = buildMail(mailInput({ email: 'jan@firma.example?bcc=obcy.example' }));
  const mailtos = [...m.html.matchAll(/href="(mailto:[^"]*)"/g)].map((x) => x[1]);
  assert.ok(mailtos.length >= 2);
  for (const h of mailtos) {
    const q = h.indexOf('?');
    assert.ok(h.slice(0, q).startsWith('mailto:jan@firma.example%3Fbcc%3Dobcy.example'), h);
    assert.ok(/^\?subject=[^&]*$/.test(h.slice(q)), `tylko parametr subject: ${h}`);
  }
});

// ═══ 6. Normalizacja ═══
await test('telefon: +48 xxx xxx xxx i link tel:', () => {
  const cases = [
    ['600123456', '+48 600 123 456', '+48600123456'],
    ['+48 721-000-456', '+48 721 000 456', '+48721000456'],
    ['0048 600 123 456', '+48 600 123 456', '+48600123456'],
    ['48600123456', '+48 600 123 456', '+48600123456'],
    ['(+48) 698 000 111', '+48 698 000 111', '+48698000111'],
    ['+44 20 7946 0958', '+44 20 7946 0958', '+442079460958'],
    ['600 123 456 wew. 12', '600 123 456 wew. 12', null],
    ['abc', 'abc', null],
  ];
  for (const [raw, display, href] of cases) assert.deepEqual(formatPhone(raw), { display, href }, raw);
  assert.equal(formatPhone(''), null);
});
await test('firma: forma prawna i wielkie litery, wpisany tekst zachowany', () => {
  const cases = [
    ['novatek software sp z o o', 'Novatek Software sp. z o.o.', true],
    ['DATAKRAFT S.A.', 'Datakraft S.A.', true],
    ['Acme Sp. z o.o. Sp. k.', 'Acme sp. z o.o. sp.k.', true],
    ['Acme spółka z ograniczoną odpowiedzialnością', 'Acme sp. z o.o.', true],
    ['IBM POLSKA SP. Z O.O.', 'IBM Polska sp. z o.o.', true],
    ['APTEKA POD ORŁEM S.C.', 'Apteka pod Orłem s.c.', true],
    ['Kowalski i Wspólnicy sp.j.', 'Kowalski i Wspólnicy sp.j.', false],
    ['Sa Solutions', 'Sa Solutions', false],
    ['Nova Tech', 'Nova Tech', false],
    ['ABC SOFTWARE HOUSE SA', 'ABC Software House S.A.', true],
  ];
  for (const [raw, value, changed] of cases) {
    const r = normalizeCompany(raw);
    assert.equal(r.value, value, raw);
    assert.equal(r.changed, changed, raw);
    assert.equal(r.typed, raw);
  }
  assert.equal(normalizeCompany('  '), null);
  assert.equal(normalizeCompany('EWA NOWAK USŁUGI IT', 'Ewa Nowak').value, 'Ewa Nowak Usługi IT', 'słowa z imienia jak w polu imienia');
});
await test('czas warszawski i termin reklamacji (30 dni od wpływu)', () => {
  assert.equal(warsaw(NOW), 'śr 16.12.2026, 12:53');
  assert.equal(warsaw(NOW, true), 'śr 16.12.2026, 12:53:07');
  assert.equal(warsawDatePlus(NOW, 30), 'pt 15.01.2027');
  assert.equal(warsawDatePlus(new Date('2026-12-15T23:30:00Z'), 30), 'pt 15.01.2027', 'dzień wpływu wg Warszawy, nie UTC');
  assert.equal(warsaw(new Date('2026-07-01T22:30:00Z')), 'czw 02.07.2026, 00:30', 'czas letni');
});

// ═══ 7. Treść e-maila ═══
const CONFIG = `Konfiguracja programu z auraconsulting.pl (wynik orientacyjny)

PROFIL FIRMY
- Działalność: Software house
- Klienci: Polska i UE
- AI w produkcie lub usługach: —

ELEMENTY PROGRAMU
1. OC zawodowe (Technology Errors & Omissions, Tech E&O) — Rdzeń programu
2. Ubezpieczenie cyber — Zalecany
3. Cyberprzestępstwa (crime) — Do rozważenia

DO SPRAWDZENIA
- Terytorium
- Kary umowne`;
/** HTML do porównań: bez bloków tylko dla Outlooka (<!--[if mso]>) i z twardymi spacjami jako zwykłymi. */
const view = (html) => html.replace(/<!--\[if mso\]>[\s\S]*?<!\[endif\]-->/g, '').replace(/\u00a0/g, ' ');
function mailInput(extra = {}) {
  const f = {
    sentAt: NOW,
    kind: 'oferta',
    preview: false,
    pageTitle: 'OC zawodowe i ubezpieczenie cyber dla firm IT',
    pageUrl: `${SITE}/oc-cyber-dla-it/`,
    name: 'Tomasz Testowy',
    email: 't.testowy@firma.example',
    phone: '600123456',
    company: 'novatek software sp z o o',
    message: 'Dzień dobry,\nprosimy o ofertę:\n- OC zawodowe — 1 mln PLN\n- cyber — 500 tys. zł\n\nZakres:\n1. błędy w kodzie\n2. utrata danych klienta\n\nObecna polisa kończy się 31.01.2027.\nPozdrawiam\nTomasz',
    config: '',
    ...extra,
  };
  const c = classify({ kind: f.kind, topic: '', pagePath: new URL(f.pageUrl || SITE + '/kontakt/').pathname, message: f.message, now: f.sentAt });
  return { ...f, cyber: c.cyber, tags: c.tags, claim: c.claim, complaint: c.complaint };
}
await test('e-mail: karta, czysty temat odpowiedzi, listy, pogrubione kwoty i daty, czas warszawski', () => {
  const m0 = buildMail(mailInput());
  const m = { ...m0, html: view(m0.html) };
  assert.ok(m.html.includes('Novatek Software sp. z o.o.'));
  assert.ok(m.html.includes('wpisano: novatek software sp z o o'));
  assert.ok(m.html.includes('href="tel:+48600123456"'));
  assert.ok(m.html.includes('+48 600 123 456'));
  const reply = decodeURIComponent(m.html.match(/href="mailto:[^"?]*\?subject=([^"]*)"/)[1]);
  assert.equal(reply, 'Re: Zapytanie o ubezpieczenie — Novatek Software sp. z o.o.');
  assert.ok(!reply.includes('['));
  assert.ok(m.html.includes('<b style="color:#16191d">1 mln PLN</b>'));
  assert.ok(m.html.includes('<b style="color:#16191d">500 tys. zł</b>'));
  assert.ok(m.html.includes('<b style="color:#16191d">31.01.2027</b>'));
  assert.ok(/>01<\/td>/.test(m.html) && />02<\/td>/.test(m.html), 'lista numerowana');
  assert.ok(m.html.includes('śr 16.12.2026, 12:53'));
  assert.ok(m.html.includes('<!-- blok AI (etap 1) -->'), 'miejsce na blok AI');
  assert.ok(!m.html.includes(NOW.toISOString()), 'bez znacznika czasu ISO UTC');
});
await test('e-mail: blok AI wstawiany w zarezerwowane miejsce (etap 1)', () => {
  const m = buildMail(mailInput(), { aiBlock: { html: '<tr><td>BLOK-AI</td></tr>', text: 'BLOK-AI-TEKST' } });
  assert.ok(m.html.indexOf('BLOK-AI') < m.html.indexOf('Karta zapytania'));
  assert.ok(m.text.indexOf('BLOK-AI-TEKST') < m.text.indexOf('KARTA ZAPYTANIA'));
});
await test('e-mail: szkoda — czerwona linia, „Zadzwoń” pierwsze, temat odpowiedzi', () => {
  const m0 = buildMail(mailInput({ kind: 'szkoda', message: 'Zgłaszam szkodę z polisy cyber, serwery stoją.' }));
  const m = { ...m0, html: view(m0.html) };
  assert.ok(m.html.includes('border-top:4px solid #cc3d0a'));
  assert.ok(m.html.includes('Szkoda lub roszczenie: oddzwoń dziś'));
  assert.ok(m.html.indexOf('Zadzwoń +48 600 123 456') < m.html.indexOf('>Odpowiedz</a>'));
  assert.equal(m.replySubject, 'Re: Zgłoszenie szkody — Novatek Software sp. z o.o.');
});
await test('e-mail: reklamacja — termin 30 dni (pt 15.01.2027) w HTML i w tekście', () => {
  const m0 = buildMail(mailInput({ kind: 'reklamacja', message: 'Reklamacja dotycząca porównania ofert z 2.12.2026.' }));
  const m = { ...m0, html: view(m0.html) };
  assert.ok(m.html.includes('najpóźniej do pt 15.01.2027'));
  assert.ok(m.text.includes('najpóźniej do pt 15.01.2027'));
  assert.equal(m.replySubject, 'Re: Reklamacja — Novatek Software sp. z o.o.');
});
await test('e-mail: podejrzenie z treści — znak „?”, cytat zdania, bez czerwonej belki, neutralny temat odpowiedzi', () => {
  const m0 = buildMail(mailInput({ message: 'Dzień dobry,\nklient pozwał nas o 300 tys. zł. Chcemy zmienić brokera.' }));
  const m = { ...m0, html: view(m0.html) };
  assert.equal(m.replySubject, 'Re: Państwa wiadomość — Novatek Software sp. z o.o.', 'bez zgadywania rodzaju w temacie do klienta');
  assert.ok(m.subject.includes('[SZKODA?]'));
  assert.ok(m.html.includes('Treść wygląda na zgłoszenie szkody, choć wybrano „Nowe ubezpieczenie / oferta”: „klient pozwał nas o 300 tys. zł”'));
  assert.ok(!m.html.includes('border-top:4px solid'));
});
await test('e-mail: konfigurator jako tabela (format z src/scripts/configurator.ts)', () => {
  const c = parseConfig(CONFIG);
  assert.equal(c.profile.length, 3);
  assert.deepEqual(c.mods[0], ['1', 'OC zawodowe (Technology Errors & Omissions, Tech E&O)', 'Rdzeń programu']);
  assert.deepEqual(c.checks, ['Terytorium', 'Kary umowne']);
  assert.deepEqual(c.other, []);
  const m = buildMail(mailInput({ config: CONFIG }));
  assert.ok(m.html.includes('Konfigurator programu'));
  assert.ok(m.html.includes('Tech E&amp;O)'));
  assert.ok(m.html.includes('>Software house</td>'));
  assert.ok(m.text.includes('  01  OC zawodowe (Technology Errors & Omissions, Tech E&O) — Rdzeń programu'));
  assert.ok(m.text.includes('Do sprawdzenia: Terytorium · Kary umowne'));
  // konfiguracja w innym formacie (pole przychodzi od klienta) — jako zwykły tekst
  const g = buildMail(mailInput({ config: 'coś zupełnie innego\n<b>x</b>' }));
  assert.ok(g.html.includes('coś zupełnie innego<br>&lt;b&gt;x&lt;/b&gt;'), 'podziały linii jako <br> (Outlook)');
});
await test('e-mail: tekst ma tę samą kolejność sekcji co HTML', () => {
  const m = buildMail(mailInput({ config: CONFIG }));
  const order = ['FORMULARZ · śr 16.12.2026, 12:53', 'KARTA ZAPYTANIA', 'E-mail:   t.testowy@firma.example', 'Telefon:  +48 600 123 456', 'WIADOMOŚĆ', 'KONFIGURATOR PROGRAMU', 'Wysłano śr 16.12.2026, 12:53:07'];
  const idx = order.map((s) => m.text.indexOf(s));
  assert.ok(idx.every((i) => i >= 0), JSON.stringify(idx));
  assert.deepEqual([...idx].sort((a, b) => a - b), idx);
});
await test('e-mail: długa wiadomość (5000 znaków) mieści się w limicie Gmaila', () => {
  const prose = ('Prowadzimy software house, przychód 2 mln zł, klienci w Polsce i w Niemczech. ').repeat(70).slice(0, 5000);
  const a = buildMail(mailInput({ message: prose, config: CONFIG }));
  assert.ok(Buffer.byteLength(a.html) <= HTML_MAX_BYTES, `${Buffer.byteLength(a.html)} B`);
  assert.ok(!a.html.includes('white-space:pre-wrap;word-wrap:break-word">Prowadzimy'), 'zwykła treść — pełne formatowanie');
  // najgorszy przypadek: 1600 punktów listy z kwotami → wersja uproszczona (pre-wrap), nadal ≤ limit
  const list = '- 1 zł\n'.repeat(800).slice(0, 5000);
  const b = buildMail(mailInput({ message: list, config: CONFIG.repeat(5).slice(0, 3000) }));
  assert.ok(Buffer.byteLength(b.html) <= HTML_MAX_BYTES, `${Buffer.byteLength(b.html)} B`);
  assert.ok(view(b.html).includes('- 1 zł<br>- 1 zł'), 'wersja uproszczona (tekst z <br>)');
  assert.ok(!b.html.includes('white-space:pre-wrap'), 'bez pre-wrap (Outlook go ignoruje)');
  assert.ok(b.subject.startsWith('[AI_AURA]'));
});

await test('e-mail: długie ciągi bez spacji łamią się (telefon), typografia, karta wg rodzaju, wskazówka przy przyciskach', () => {
  const link = 'https://firma.sharepoint.com/sites/IT/Shared%20Documents/Forms/AllItems.aspx?id=%2Fsites%2FIT%2FShared%20Documents%2Fumowa_ramowa_2026_final_v7.pdf&parent=%2Fsites';
  const m = buildMail(mailInput({ kind: 'reklamacja', company: 'Kowalski i Wspólnicy sp. z o.o.', message: `Reklamacja: umowa w załączniku ${link}\nOdpowiedź w ciągu 30 dni — proszę e-mailem.`, email: 'bardzo.dlugi.adres.kontaktowy.dzialu.zakupow@przyklad-firmy-z-dluga-domena.example' }));
  for (const re of [/<p style="[^"]*overflow-wrap:anywhere[^"]*"><strong>Reklamacja:<\/strong> umowa/, /font-size:22px[^"]*overflow-wrap:anywhere/, /text-decoration:none;overflow-wrap:anywhere/]) assert.match(m.html, re);
  assert.ok(m.html.includes('Kowalski i\u00a0Wspólnicy sp.\u00a0z\u00a0o.o.'), 'twarde spacje: „i”, „sp. z o.o.”');
  assert.ok(m.html.includes('30\u00a0dni\u00a0— proszę'), 'liczba + słowo, spacja przed myślnikiem');
  assert.ok(m.html.includes('16.12.2026,\u00a012:53'), 'data i godzina razem');
  assert.ok(view(m.html).includes('Karta reklamacji') && m.text.includes('KARTA REKLAMACJI'));
  assert.ok(view(buildMail(mailInput({ kind: 'szkoda' })).html).includes('Karta zgłoszenia'));
  assert.ok(view(m.html).includes('Zwykłe „Odpowiedz” w poczcie wyśle mu temat ze znacznikami'), 'wskazówka przy przyciskach (zwykłe Odpowiedz cytuje notatki)');
  assert.ok(m.text.includes('Zwykłe „Odpowiedz” w poczcie'));
  assert.ok(!/white-space:pre-wrap/.test(m.html));
  // Outlook: chipy i przyciski rozdzielone spacją, odstęp przycisków przez mso-text-raise
  assert.match(buildMail(mailInput({ config: CONFIG, message: 'Boimy się ataku ransomware.' })).html, /<\/span> <span style="display:inline-block;font-family:/);
  assert.match(m.html, /<\/a> <a href="tel:/);
  assert.ok(m.html.includes('mso-text-raise'));
  // wersja tekstowa bez twardych spacji
  assert.ok(!m.text.includes('\u00a0'));
});
await test('tekst z formularza: samotne połówki par surogatów → U+FFFD (inaczej API może odrzucić żądanie)', async () => {
  const { clean } = await import('../functions/_lib/text.js');
  assert.equal(clean('a\ud800b\udc00c😀', 100), 'a\ufffdb\ufffdc😀');
  assert.equal(clean('😀😀', 3), '😀\ufffd', 'cięcie w środku pary nie zostawia samotnej połówki');
  reset();
  const r = await post(jsonReq(base({ message: 'Proszę o ofertę \ud800 OC zawodowego dla firmy IT.' })));
  assert.equal(r.status, 200);
  assert.ok(!/[\ud800-\udfff](?![\udc00-\udfff])/.test(sent[0].text.replace(/[\ud800-\udbff][\udc00-\udfff]/g, '')));
});

// ═══ 8. Ścieżki funkcji: JSON, multipart, 303, ochrona przed spamem ═══
await test('JSON: 200, Resend dostaje Reply-To klienta, tag zrodlo=formularz, HTML i tekst', async () => {
  reset();
  const { status, body } = await post(jsonReq(base({ config: CONFIG })));
  assert.equal(status, 200);
  assert.deepEqual(body, { ok: true });
  const e = sent[0];
  assert.deepEqual(e.to, ['skrzynka@test.example']);
  assert.equal(e.reply_to, 'jan@firma-testowa.example');
  assert.equal(e.from, 'Aura Consulting — formularz <formularz@auraconsulting.pl>');
  assert.deepEqual(e.tags, [{ name: 'zrodlo', value: 'formularz' }]);
  assert.ok(e.html.startsWith('<!doctype html>') && e.html.includes('Karta zapytania'));
  assert.ok(e.text.includes('KARTA ZAPYTANIA') && e.text.includes('jan@firma-testowa.example'), 'tekst samowystarczalny (alert z resend-webhook wkleja go w całości)');
  assert.ok(e.html.includes(`href="${SITE}/kontakt/"`), 'link do strony z formularza');
});
await test('multipart (bez JS): 303 na #formularz-wyslano tej samej strony; błąd → #formularz-blad', async () => {
  reset();
  const ok = await post(formReq(base({ pageUrl: `${SITE}/ubezpieczenie-cyber/`, kind: 'szkoda' })));
  assert.equal(ok.status, 303);
  assert.equal(ok.res.headers.get('location'), '/ubezpieczenie-cyber/#formularz-wyslano');
  assert.equal(sent[0].subject.split(' ').slice(0, 2).join(' '), '[CYBER_AURA] [SZKODA]');
  const bad = await post(formReq(base({ name: '' })));
  assert.equal(bad.status, 303);
  assert.equal(bad.res.headers.get('location'), '/kontakt/#formularz-blad');
});
await test('walidacja: 422 z błędami przy polach (bez zmian) i nowy błąd pola kind', async () => {
  reset();
  const r = await post(jsonReq(base({ name: 'J', email: 'zly', message: 'krótko', consent: '' })));
  assert.equal(r.status, 422);
  assert.deepEqual(Object.keys(r.body.errors).sort(), ['consent', 'email', 'message', 'name']);
  const k = await post(jsonReq(base({ kind: 'pilne' })));
  assert.equal(k.status, 422);
  assert.deepEqual(Object.keys(k.body.errors), ['kind']);
  assert.equal(sent.length, 0);
});
await test('pole-pułapka i zbyt szybkie wypełnienie: udany wynik, nic nie wysłane', async () => {
  reset();
  const a = await post(jsonReq(base({ website: 'http://spam.example' })));
  const b = await post(jsonReq(base({ t: String(Date.now() - 500) })));
  assert.deepEqual([a.status, a.body, b.status, b.body], [200, { ok: true }, 200, { ok: true }]);
  assert.equal(sent.length, 0);
});
await test('Origin: obcy origin bez referera → 403; obcy origin z refererem serwisu → przyjęte (bez zmian)', async () => {
  reset();
  const a = await post(jsonReq(base(), { origin: 'https://evil.example' }));
  assert.equal(a.status, 403);
  const b = await post(jsonReq(base(), { origin: 'https://evil.example', referer: `${SITE}/kontakt/` }));
  assert.equal(b.status, 200);
});
await test('limit: druga wysyłka z tego samego IP w 20 s → 429; po błędzie Resend limit nie blokuje', async () => {
  reset();
  const ip = '192.0.2.10';
  assert.equal((await post(jsonReq(base(), { ip }))).status, 200);
  assert.equal((await post(jsonReq(base(), { ip }))).status, 429);
  const ip2 = '192.0.2.11';
  net.resend = 'fail';
  assert.equal((await post(jsonReq(base(), { ip: ip2 }))).status, 502);
  net.resend = 'throw';
  assert.equal((await post(jsonReq(base(), { ip: ip2 }))).status, 502);
  net.resend = 'ok';
  assert.equal((await post(jsonReq(base(), { ip: ip2 }))).status, 200);
});
await test('brak RESEND_API_KEY → 503', async () => {
  reset();
  const r = await post(jsonReq(base()), { CONTACT_TO: 'x@test.example' });
  assert.equal(r.status, 503);
});
await test('Turnstile z kluczem: bez tokenu / zły / zła akcja / zły host → 403; awaria → 503; dobry → 200', async () => {
  const env = envBase({ TURNSTILE_SECRET_KEY: 'ts-secret-dummy' });
  reset();
  assert.equal((await post(jsonReq(base()), env)).status, 403);
  assert.equal(verifyCalls.length, 0, 'bez tokenu nie pytamy Cloudflare');
  for (const token of ['token-zly', 'token-zla-akcja', 'token-zly-host']) {
    assert.equal((await post(jsonReq(base({ 'cf-turnstile-response': token })), env)).status, 403, token);
  }
  net.turnstile = '500';
  assert.equal((await post(jsonReq(base({ 'cf-turnstile-response': 'token-ok' })), env)).status, 503);
  net.turnstile = 'throw';
  assert.equal((await post(jsonReq(base({ 'cf-turnstile-response': 'token-ok' })), env)).status, 503);
  net.turnstile = 'ok';
  assert.equal(sent.length, 0);
  const ok = await post(jsonReq(base({ 'cf-turnstile-response': 'token-ok' }), { ip: '192.0.2.50' }), env);
  assert.equal(ok.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(verifyCalls.at(-1).secret, 'ts-secret-dummy');
  assert.equal(verifyCalls.at(-1).remoteip, '192.0.2.50');
  // ścieżka multipart (bez JS) z kluczem i bez tokenu → 303 na #formularz-blad
  const mp = await post(formReq(base()), env);
  assert.equal(mp.status, 303);
  assert.equal(mp.res.headers.get('location'), '/kontakt/#formularz-blad');
});
await test('Turnstile bez klucza: zachowanie jak dotąd (token niewymagany)', async () => {
  reset();
  assert.equal((await post(jsonReq(base()))).status, 200);
  assert.equal((await post(formReq(base()))).status, 303);
  assert.equal(verifyCalls.length, 0);
  assert.equal(sent.length, 2);
});
await test('zły JSON → 400; inne metody → 405', async () => {
  assert.equal((await post(jsonReq('{nie-json'))).status, 400);
  assert.equal((await post(jsonReq('null'))).status, 400);
  const r = onRequest();
  assert.equal(r.status, 405);
  assert.equal(r.headers.get('allow'), 'POST');
});

// ═══ 9. Kontrakty z kodem strony ═══
await test('lista „Czego dotyczy?”: wartości, domyślna opcja, podpowiedzi, parametr linku', () => {
  assert.deepEqual(KINDS.map((k) => k.value), ['oferta', 'polisa', 'szkoda', 'reklamacja', 'inne']);
  assert.deepEqual(KINDS.map((k) => k.label), ['Nowe ubezpieczenie / oferta', 'Mam polisę: zmiana lub odnowienie', 'Szkoda lub roszczenie', 'Reklamacja', 'Inne']);
  assert.equal(KIND_DEFAULT, 'oferta');
  assert.ok(KINDS.every((k) => k.hint.length > 10), 'podpowiedź pod polem wiadomości dla każdej opcji');
  assert.equal(KIND_PARAM, 'dotyczy');
  const ga = read('src/lib/analytics.ts');
  assert.ok(ga.includes(`GA4_DROP_PARAMS: readonly string[] = ['${KIND_PARAM}']`), 'parametr ?dotyczy= nie trafia do GA4');
});
await test('formularz: fieldset/legend, radio z listy, podpowiedź przy szkodzie (CSS), generate_lead bez zmian', () => {
  const astro = read('src/components/ContactForm.astro');
  assert.ok(astro.includes("from '../../functions/_lib/kinds.js'"), 'formularz bierze listę z functions/_lib/kinds.js');
  assert.ok(/<fieldset[^>]*cform__kind/.test(astro) && astro.includes('<legend>Czego dotyczy?</legend>'));
  assert.ok(astro.includes('type="radio"') && astro.includes('name="kind"'));
  assert.ok(astro.includes('Pilne? Zadzwoń:'));
  assert.ok(astro.includes(".cform:has(input[name='kind'][value='szkoda']:checked) .cform__kindhint"));
  for (const k of KINDS) assert.ok(astro.includes(`.cform:has(input[name='kind'][value='${k.value}']:checked) .cform__kindmsg--${k.value}`), `reguła CSS podpowiedzi: ${k.value}`);
  assert.ok(astro.includes('data-turnstile') && astro.includes('<noscript>'), 'Turnstile i <noscript> zachowane');
  const ts = read('src/scripts/contact-form.ts');
  assert.equal(ts.split("track('generate_lead', { form: 'kontakt' })").length - 1, 1, 'zdarzenie generate_lead bez zmian');
  assert.ok(ts.includes("const TS_FIELD = 'cf-turnstile-response'"));
});
await test('alert o odbiciach: tag zrodlo=formularz wspólny z resend-webhook.js', () => {
  const hook = read('functions/api/resend-webhook.js');
  const kontakt = read('functions/api/kontakt.js');
  assert.ok(hook.includes("tagValue(data?.tags, 'zrodlo')") && hook.includes("src === 'formularz'"));
  assert.ok(kontakt.includes("tags: [{ name: 'zrodlo', value: 'formularz' }]"));
});

// ——— wynik ———
const total = passed + failures.length;
if (failures.length) {
  console.error(`\ntest:kontakt — ${failures.length} z ${total} nie przeszło.`);
  process.exit(1);
}
console.log(`test:kontakt — ${passed}/${total} OK (temat, reguły szkody/reklamacji/cyber, HTML, normalizacja, ścieżki funkcji, Turnstile).`);
