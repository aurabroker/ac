// Cloudflare Pages Function: POST /api/kontakt — formularz kontaktowy → e-mail przez Resend.
// Sekrety i ustawienia (Cloudflare Pages → aura-web → Settings → Variables): RESEND_API_KEY (secret),
// CONTACT_TO, CONTACT_FROM, CONTACT_ENV ("preview" dodaje [PODGLĄD] do tematu), TURNSTILE_SECRET_KEY (secret).
//
// Temat (od 16.12.2026): „[AI_AURA|CYBER_AURA] [PODGLĄD] [SZKODA] [REKLAMACJA] <Firma (imię) albo imię> · <tytuł strony>”.
// Pierwszy znacznik zawsze [AI_AURA] albo [CYBER_AURA] (filtry w skrzynce właściciela). [CYBER_AURA]: formularz ze strony
// działu cyber (pole `topic` ustawiane w buildzie, zapasowo ścieżka strony) albo wiadomość ze słowami o cyberryzyku
// (functions/_lib/classify.js — reguła bez zmian). Podsumowanie z konfiguratora nie decyduje — wymienia cały program.
// [SZKODA] / [REKLAMACJA] pochodzą z pola „Czego dotyczy?” (`kind`, lista dozwolonych wartości: functions/_lib/kinds.js);
// reguły tekstowe (zdarzenie albo intencja, z pominięciem warunków, przeczeń i historii szkodowej) dopisują tylko
// [SZKODA?] / [REKLAMACJA?], gdy treść przeczy wyborowi albo pola brak (stara wersja strony). Reklamacja: w e-mailu termin
// odpowiedzi — 30 dni od wpływu (ustawa o rozpatrywaniu reklamacji, art. 6).
// Treść e-maila: functions/_lib/mail.js (HTML z tabel + tekst, czas warszawski, przycisk „Odpowiedz” z czystym tematem).
// Reply-To = adres klienta; tag Resend zrodlo=formularz (czyta go functions/api/resend-webhook.js — alert o odbiciu).
// Bez JS: odpowiedź 303 na stronę formularza z kotwicą #formularz-wyslano albo #formularz-blad (komunikat w HTML, CSS :target).
// Ochrona przed spamem: pole-pułapka, minimalny czas wypełnienia, sprawdzenie Origin, limit 1 wysyłki / 20 s / IP
// oraz Cloudflare Turnstile (od 9.11.2026): gdy ustawiony jest TURNSTILE_SECRET_KEY, wysyłka bez ważnego tokenu
// `cf-turnstile-response` (action „kontakt”, hostname serwisu) jest odrzucana — także bez JS (komunikat w <noscript>).
// Etap 1 „AI w skrzynce” (functions/_lib/triage.js, docs/etap1-ai-triage.md) — DOMYŚLNIE WYŁĄCZONY: tylko przy
// TRIAGE_ENABLED=1 i sekrecie ANTHROPIC_API_KEY, po udanej wysyłce i odpowiedzi dla klienta, w context.waitUntil
// powstaje drugi e-mail z analizą AI w tym samym wątku. Bez tych zmiennych funkcja działa dokładnie jak w etapie 0.
// Testy: scripts/test-kontakt.mjs (npm run test:kontakt), scripts/test-triage.mjs (npm run test:triage).

import { clean, oneLine } from '../_lib/text.js';
import { kindOption } from '../_lib/kinds.js';
import { classify } from '../_lib/classify.js';
import { buildMail } from '../_lib/mail.js';
import { scheduleTriage } from '../_lib/triage.js';

const ALLOWED_HOSTS = [/^(www\.)?auraconsulting\.pl$/, /(^|\.)aura-web-2s1\.pages\.dev$/, /^localhost(:\d+)?$/, /^127\.0\.0\.1(:\d+)?$/];
const EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[a-z]{2,}$/i;
const RATE_SECONDS = 20;
const TURNSTILE_ACTION = 'kontakt'; // jak w src/lib/turnstile.ts
const TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

function hostAllowed(value) {
  if (!value) return false;
  try {
    const host = new URL(value).host;
    return ALLOWED_HOSTS.some((re) => re.test(host));
  } catch {
    return false;
  }
}

/** Adres strony do linku w e-mailu — tylko http(s) z dozwolonego hosta (pole pageUrl przychodzi od klienta). */
function safePageUrl(value) {
  try {
    const u = new URL(value);
    return /^https?:$/.test(u.protocol) && ALLOWED_HOSTS.some((re) => re.test(u.host)) ? u.href : '';
  } catch {
    return '';
  }
}

/** Siteverify: true = człowiek; false = odrzuć; null = Turnstile niedostępny (błąd sieci/odpowiedzi). */
async function verifyTurnstile(secret, token, ip) {
  if (!token || typeof token !== 'string' || token.length > 2048) return false;
  try {
    const res = await fetch(TURNSTILE_VERIFY, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: ip, idempotency_key: crypto.randomUUID() }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const r = await res.json();
    if (!r.success) return false;
    return r.action === TURNSTILE_ACTION && ALLOWED_HOSTS.some((re) => re.test(String(r.hostname || '')));
  } catch {
    return null;
  }
}

async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return { data: await request.json(), wantsJson: true };
  const form = await request.formData();
  return { data: Object.fromEntries(form.entries()), wantsJson: false };
}

function reply(wantsJson, status, payload, backTo) {
  if (wantsJson) {
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
    });
  }
  // bez JS: wracamy na stronę formularza; kotwica odsłania komunikat (CSS :target)
  const url = new URL(backTo || '/kontakt/', 'https://www.auraconsulting.pl');
  url.hash = payload.ok ? 'formularz-wyslano' : 'formularz-blad';
  return new Response(null, { status: 303, headers: { location: url.pathname + url.hash, 'cache-control': 'no-store' } });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');
  if (!hostAllowed(origin) && !hostAllowed(referer)) {
    return new Response('Forbidden', { status: 403 });
  }

  let parsed;
  try {
    parsed = await readBody(request);
  } catch {
    return new Response('Bad Request', { status: 400 });
  }
  const { data, wantsJson } = parsed;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return new Response('Bad Request', { status: 400 });
  const pagePath = (() => {
    try {
      return new URL(clean(data.pageUrl, 300) || referer || '/kontakt/').pathname;
    } catch {
      return '/kontakt/';
    }
  })();

  // pułapka na boty i minimalny czas wypełnienia formularza (3 s)
  const started = Number(data.t || 0);
  if (clean(data.website, 200) !== '' || (started && Date.now() - started < 3000)) {
    return reply(wantsJson, 200, { ok: true }, pagePath); // udajemy sukces, nic nie wysyłamy
  }

  const name = oneLine(data.name, 120);
  const email = oneLine(data.email, 200);
  const phone = oneLine(data.phone, 40);
  const company = oneLine(data.company, 160);
  const message = clean(data.message, 5000);
  const config = clean(data.config, 3000);
  const pageTitle = oneLine(data.pageTitle, 120) || 'Kontakt';
  const pageUrl = oneLine(data.pageUrl, 300);
  const consent = ['on', 'true', '1', 'yes', true].includes(data.consent);
  // „Czego dotyczy?”: brak pola = starsza wersja strony (przyjmujemy, temat ze znacznikami „?”); spoza listy = błąd
  const kindRaw = oneLine(data.kind, 40);
  const kind = kindOption(kindRaw)?.value ?? null;

  const errors = {};
  if (name.length < 2) errors.name = 'Podaj imię i nazwisko.';
  if (!EMAIL_RE.test(email)) errors.email = 'Podaj poprawny adres e-mail.';
  if (message.length < 10) errors.message = 'Opisz krótko, w czym możemy pomóc (min. 10 znaków).';
  if (!consent) errors.consent = 'Zaznacz prośbę o kontakt.';
  if (kindRaw && !kind) errors.kind = 'Wybierz, czego dotyczy wiadomość.';
  if (Object.keys(errors).length) return reply(wantsJson, 422, { ok: false, errors }, pagePath);

  const ip = request.headers.get('cf-connecting-ip') || 'unknown';

  if (env.TURNSTILE_SECRET_KEY) {
    const human = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, data['cf-turnstile-response'], ip);
    if (human === null) {
      return reply(wantsJson, 503, { ok: false, errors: { form: 'Nie udało się sprawdzić zabezpieczenia przed spamem. Spróbuj ponownie za chwilę albo zadzwoń: +48 500 502 702.' } }, pagePath);
    }
    if (!human) {
      return reply(wantsJson, 403, { ok: false, errors: { form: 'Nie udało się potwierdzić, że wiadomość wysyła człowiek. Odśwież stronę i spróbuj ponownie albo zadzwoń: +48 500 502 702.' } }, pagePath);
    }
  }

  // prosty limit: 1 wysyłka na 20 s z jednego adresu IP (cache brzegowy Cloudflare)
  const rateKey = new Request(`https://rate-limit.invalid/kontakt/${encodeURIComponent(ip)}`);
  const cache = caches.default;
  if (await cache.match(rateKey)) {
    return reply(wantsJson, 429, { ok: false, errors: { form: 'Wiadomość została już wysłana. Spróbuj ponownie za chwilę.' } }, pagePath);
  }

  if (!env.RESEND_API_KEY) {
    return reply(wantsJson, 503, { ok: false, errors: { form: 'Formularz jest chwilowo niedostępny. Zadzwoń: +48 500 502 702 (pn–pt, 9:00–17:00).' } }, pagePath);
  }

  const now = new Date();
  const c = classify({ kind, topic: clean(data.topic, 20), pagePath, message, now });
  const mail = buildMail({
    sentAt: now,
    kind,
    cyber: c.cyber,
    tags: c.tags,
    claim: c.claim,
    complaint: c.complaint,
    preview: env.CONTACT_ENV === 'preview',
    pageTitle,
    pageUrl: safePageUrl(pageUrl),
    name,
    email,
    phone,
    company,
    message,
    config,
  });

  const from = env.CONTACT_FROM || 'Aura Consulting — formularz <formularz@auraconsulting.pl>';
  const to = env.CONTACT_TO || 'cyber@auraconsulting.pl';
  let res;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        tags: [{ name: 'zrodlo', value: 'formularz' }],
      }),
    });
  } catch {
    res = null;
  }
  if (!res || !res.ok) {
    return reply(wantsJson, 502, { ok: false, errors: { form: 'Nie udało się wysłać wiadomości. Spróbuj ponownie za chwilę albo zadzwoń: +48 500 502 702.' } }, pagePath);
  }

  await cache.put(rateKey, new Response('1', { headers: { 'cache-control': `max-age=${RATE_SECONDS}` } }));
  // etap 1 (domyślnie wyłączony): analiza AI w tle — klient dostaje odpowiedź od razu, drugi e-mail przychodzi później
  scheduleTriage(context, {
    resendResponse: res,
    from,
    to,
    firstSubject: mail.subject,
    f: { sentAt: now, kind, name, email, phone, company, message, config, pageTitle, pagePath, cyber: c.cyber, claim: c.claim, complaint: c.complaint },
  });
  return reply(wantsJson, 200, { ok: true }, pagePath);
}

export function onRequest() {
  return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
}
