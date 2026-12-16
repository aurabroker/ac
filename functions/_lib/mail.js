// Powiadomienie z formularza kontaktowego do skrzynki (HTML + tekst) — bez AI, bez zależności.
// HTML: tabele i style inline (Gmail, Outlook, iOS Mail), max 640 px, jeden akcent (niebieski), czerwony tylko przy
// szkodzie i reklamacji; całość ≤ 80 KB (Gmail obcina wiadomości > 102 KB razem z nagłówkami i kodowaniem
// quoted-printable — zapas; większy HTML → wersja uproszczona).
// Każdy tekst od klienta jest najpierw escapowany (esc), dopiero potem formatowany (akapity, listy, kwoty, daty)
// i dostaje twarde spacje polskiej typografii (nbsp). Długie ciągi bez spacji (linki SharePoint, adresy, numery
// przetargów) łamią się w dowolnym miejscu (WRAP) — e-mail nie jest szerszy niż ekran telefonu.
// Outlook (Word): chipy i przyciski rozdzielone spacją, przyciski z odstępami dla Outlooka (<i> + mso-text-raise),
// podziały linii jako <br> (Outlook ignoruje white-space:pre-wrap).
// Miejsce na blok AI: opts.aiBlock = { html: '<tr>…</tr>', text: '…' } — wstawiany pod nagłówkiem, nad kartą. Etap 1
// (functions/_lib/triage.js) wysyła analizę AI osobnym, drugim e-mailem w tym samym wątku i korzysta z elementów
// eksportowanych niżej (kolory, etykiety, chipy, przyciski, tabela, formatowanie linii).

import { esc, nbsp, plural, truncate } from './text.js';
import { formatPhone, normalizeCompany, warsaw, warsawDatePlus } from './format.js';
import { kindOption } from './kinds.js';
import { TAG_CYBER, TAG_SITE } from './classify.js';

export const SUBJECT_MAX = 200;
export const HTML_MAX_BYTES = 80 * 1024;
export const COMPLAINT_DAYS = 30; // ustawa o rozpatrywaniu reklamacji…, art. 6
/** Pod przyciskami: zwykłe „Odpowiedz” w poczcie wysłałoby klientowi temat ze znacznikami i zacytowało notatki wewnętrzne. */
export const REPLY_HINT =
  'Do klienta pisz przyciskiem „Odpowiedz” powyżej. Zwykłe „Odpowiedz” w poczcie wyśle mu temat ze znacznikami i zacytuje notatki z tej wiadomości.';

export const C = {
  ink: '#16191d',
  ink2: '#3b424c',
  ink3: '#5e6672',
  rule: '#c9d0d8',
  hair: '#e3e7ec',
  inset: '#f7f8fa',
  blue: '#1f4bc2',
  blueWash: '#eef3fc',
  red: '#cc3d0a',
  white: '#ffffff',
};
export const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono','Courier New',monospace";
export const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
/** Łamanie długich ciągów bez spacji (linki, adresy e-mail, identyfikatory) — bez tego e-mail rozpycha się na telefonie. */
export const WRAP = 'overflow-wrap:anywhere;word-break:break-word';
/** Tekst do HTML: escapowanie + twarde spacje (polska typografia). */
export const tx = (s) => nbsp(esc(s));
/** Podziały linii jako <br> (Outlook ignoruje white-space:pre-wrap); tekst escapowany. */
export const lines = (s) => tx(String(s ?? '').replace(/\r\n?/g, '\n')).replace(/\n/g, '<br>');
export const bytes = (s) => new TextEncoder().encode(s).length;
const len = (s) => Array.from(s).length;
/** Znaczniki w temacie należą do nas: nawiasy kwadratowe z tekstu klienta zamieniamy na okrągłe (filtry poczty). */
const unbracket = (s) => String(s).replace(/\[/g, '(').replace(/\]/g, ')');

// ——— osoba i firma ———

function who(f) {
  const company = normalizeCompany(f.company, f.name);
  const name = f.name;
  // JDG ma zwykle imię i nazwisko w nazwie firmy — wtedy nie powtarzamy go w temacie i na karcie
  const nameInCompany = !!company && company.value.toLocaleLowerCase('pl').includes(name.toLocaleLowerCase('pl'));
  return { company, name, nameInCompany, title: company ? company.value : name, line: company && !nameInCompany ? `${company.value} (${name})` : company ? company.value : name };
}

// ——— temat ———

/**
 * „[AI_AURA|CYBER_AURA] [PODGLĄD] [SZKODA|SZKODA?] [REKLAMACJA|REKLAMACJA?] <Firma (imię) albo imię> · <tytuł strony>”.
 * Znaczniki zawsze w całości na początku (filtry w skrzynce); przy > 200 znakach skracamy najpierw tytuł strony, potem nadawcę.
 */
export function buildSubject({ cyber, preview, tags, sender, pageTitle }) {
  const markers = [cyber ? TAG_CYBER : TAG_SITE, ...(preview ? ['[PODGLĄD]'] : []), ...tags].join(' ');
  const s = unbracket(sender);
  const t = unbracket(pageTitle);
  const room = SUBJECT_MAX - len(markers) - 1;
  let rest = t ? `${s} · ${t}` : s;
  if (len(rest) > room) rest = len(s) + 3 + 12 <= room ? `${s} · ${truncate(t, room - len(s) - 3)}` : truncate(s, room);
  return `${markers} ${rest}`;
}

/**
 * Temat odpowiedzi do klienta — bez znaczników z naszej skrzynki. `unsure`: reguła albo AI podejrzewa szkodę lub
 * reklamację, choć klient wybrał co innego — wtedy temat neutralny („Państwa wiadomość”), bez zgadywania rodzaju.
 */
export function replySubject(kind, company, unsure = false) {
  const base =
    kind === 'szkoda' ? 'Zgłoszenie szkody' : kind === 'reklamacja' ? 'Reklamacja' : unsure ? 'Państwa wiadomość' : 'Zapytanie o ubezpieczenie';
  return `Re: ${base}${company ? ' — ' + company.value : ''}`;
}

/**
 * mailto: z adresem klienta — znaki spoza bezpiecznego zestawu kodowane (bez dopisywania ?cc=, &bcc= z pola e-mail).
 * `body` (opcjonalnie, etap 1: szkic odpowiedzi) — w całości przez encodeURIComponent.
 */
export const mailtoHref = (email, subject, body) =>
  `mailto:${String(email).replace(/[^A-Za-z0-9._+@-]/g, (c) => encodeURIComponent(c))}?subject=${encodeURIComponent(subject)}${
    body ? `&body=${encodeURIComponent(body)}` : ''
  }`;

// ——— drobne elementy HTML ———

export const label = (t, color = C.ink3) =>
  `<span style="font-family:${MONO};font-size:11px;line-height:16px;letter-spacing:0.08em;text-transform:uppercase;color:${color}">${t}</span>`;

export const CHIP = {
  ink: `border:1px solid ${C.ink};color:${C.ink};background:${C.white}`,
  inkFill: `border:1px solid ${C.ink};color:${C.white};background:${C.ink}`,
  blue: `border:1px solid ${C.blue};color:${C.blue};background:${C.blueWash}`,
  red: `border:1px solid ${C.red};color:${C.white};background:${C.red}`,
  redGuess: `border:1px dashed ${C.red};color:${C.red};background:${C.white}`,
  muted: `border:1px dashed ${C.ink3};color:${C.ink3};background:${C.white}`,
};
export const chip = (t, kind = 'ink', margin = 'margin:0 6px 6px 0') =>
  `<span style="display:inline-block;font-family:${MONO};font-size:11px;line-height:16px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;padding:3px 8px;${margin};white-space:nowrap;${CHIP[kind]}">${t}</span>`;
/** Chipy w jednej linii — rozdzielone spacją (Outlook bez niej skleja „NOWE UBEZPIECZENIECYBER”). */
export const chips = (list) => list.join(' ');

/**
 * Przycisk-link. Odstęp wewnętrzny w Outlooku (Word nie zna padding na <a>): <i> z mso-font-width po bokach
 * i mso-text-raise na tekście (technika „good email code”); inne programy używają zwykłego padding.
 */
export const button = (href, text, kind = 'primary') => {
  const s = {
    primary: `background:${C.ink};color:${C.white};border:1px solid ${C.ink}`,
    outline: `background:${C.white};color:${C.ink};border:1px solid ${C.ink}`,
    blue: `background:${C.white};color:${C.blue};border:1px solid ${C.blue}`,
  }[kind] || `background:${C.white};color:${C.ink};border:1px solid ${C.ink}`;
  return `<a href="${esc(href)}" style="display:inline-block;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;text-decoration:none;padding:10px 16px;margin:0 8px 8px 0;mso-padding-alt:0;${s}"><!--[if mso]><i style="mso-font-width:-100%;mso-text-raise:15pt" hidden>&emsp;&emsp;</i><span style="mso-text-raise:8pt"><![endif]-->${text}<!--[if mso]></span><i style="mso-font-width:-100%" hidden>&emsp;&emsp;&#8203;</i><![endif]--></a>`;
};
/** Przyciski w jednym rzędzie — rozdzielone spacją (zawijają się na wąskim ekranie). */
export const buttons = (list) => `<div>${list.filter(Boolean).join(' ')}</div>`;
export const spacer = (h) => `<div style="height:${h}px;line-height:${h}px;font-size:1px">&nbsp;</div>`;
const td = (i, extra) => `valign="top" style="${i ? `border-top:1px solid ${C.hair};` : ''}${extra}"`;

export const kvTable = (rows, labelWidth = 84) =>
  `<table ${TABLE} style="border-collapse:collapse">${rows
    .map(
      ([k, v], i) =>
        `<tr><td width="${labelWidth}" ${td(i, `width:${labelWidth}px;padding:7px 12px 7px 0`)}>${label(k)}</td><td ${td(i, `padding:6px 0;font-family:${SANS};font-size:15px;line-height:22px;color:${C.ink};${WRAP}`)}>${v}</td></tr>`,
    )
    .join('')}</table>`;

// ——— treść wiadomości: akapity, listy, „Etykieta: wartość”, kwoty i daty pogrubione ———

const NUM = '(?:\\d{1,3}(?:[ \\u00a0]\\d{3})+|\\d+)(?:[.,]\\d+)?';
const AMOUNT = new RegExp(
  `(?<![\\p{L}\\d])(${NUM}(?:\\s?[–-]\\s?${NUM})?(?:\\s?(?:mln|mld|tys\\.?|k)(?:\\s?(?:zł|pln|eur|usd|€))?|\\s?(?:zł|pln|eur|usd|€)))(?![\\p{L}\\d])`,
  'giu',
);
const DATE = /(?<![\d.])(\d{1,2}\.\d{2}\.\d{4}|\d{4}-\d{2}-\d{2})(?![\d])/g;
const GREETING = /^(?:dzień dobry|witam|witaj|szanowni państwo|szanown\p{L}* pan\p{L}*|hej|cześć)(?![\p{L}])/iu;
const SIGNOFF = /^(?:pozdrawiam|pozdrowienia|z poważaniem|serdecznie pozdrawiam|z wyrazami szacunku|dziękuję|dzięki)(?![\p{L}])/iu;
const P = `font-family:${SANS};font-size:15px;line-height:24px;color:${C.ink};margin:0 0 12px;${WRAP}`;
const BOLD = `<b style="color:${C.ink}">$1</b>`;

/** Jedna linia: escapowanie i typografia, potem pogrubienia (na escapowanym tekście — encje nie zawierają kwot ani dat). */
export function inline(line) {
  let h = tx(line);
  const lab = h.match(/^([\p{Lu}][^:?,]{1,38}):\s+(?=\S)/u);
  if (lab && lab[1].trim().split(/\s+/).length <= 6) h = `<strong>${lab[1]}:</strong> ${h.slice(lab[0].length)}`;
  return h.replace(AMOUNT, BOLD).replace(DATE, BOLD);
}

export function messageStats(msg) {
  const items = msg.split('\n').filter((l) => /^\s*\d{1,2}[.)]\s+/.test(l));
  const questions = items.filter((l) => /\?\s*$/.test(l)).length || (msg.match(/\?/g) || []).length;
  return { chars: Array.from(msg).length, questions };
}

/** Bloki wiadomości: akapity i listy (numerowane / punktowane). */
function blocks(msg) {
  const out = [];
  for (const block of msg.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim());
    for (const l of lines) {
      const ol = l.match(/^\s*(\d{1,2})[.)]\s+(.*)$/);
      const ul = l.match(/^\s*[-–•*]\s+(.*)$/);
      const type = ol ? 'ol' : ul ? 'ul' : 'p';
      const item = ol ? { n: ol[1], t: ol[2] } : ul ? { n: '–', t: ul[1] } : { n: '', t: l.trim() };
      const last = out[out.length - 1];
      if (last && last.type === type && !last.closed) last.items.push(item);
      else out.push({ type, items: [item] });
    }
    if (out.length) out[out.length - 1].closed = true;
  }
  return out;
}

export function renderMessage(msg) {
  const segs = blocks(msg);
  return segs
    .map((seg, i) => {
      if (seg.type === 'p') {
        const lastLine = seg.items[seg.items.length - 1].t;
        const listNext = segs[i + 1] && segs[i + 1].type !== 'p';
        const leadIn = listNext && /:\s*$/.test(lastLine) && lastLine.length <= 60;
        let signed = false; // po „Pozdrawiam” reszta akapitu to podpis
        const html = seg.items
          .map(({ t }, j) => {
            if (SIGNOFF.test(t)) signed = true;
            if (signed || (j === 0 && GREETING.test(t))) return `<span style="color:${C.ink3}">${tx(t)}</span>`;
            return leadIn && j === seg.items.length - 1 ? `<strong>${tx(t)}</strong>` : inline(t);
          })
          .join('<br>');
        return `<p style="${P}${listNext ? ';margin-bottom:6px' : ''}">${html}</p>`;
      }
      return `<table ${TABLE} style="border-collapse:collapse;margin:0 0 14px">${seg.items
        .map(
          (it, k) =>
            `<tr><td width="30" ${td(k, `width:30px;padding:7px 6px 7px 0;font-family:${MONO};font-size:13px;line-height:22px;color:${C.blue};font-weight:600`)}>${
              seg.type === 'ol' ? esc(it.n.padStart(2, '0')) : '–'
            }</td><td ${td(k, `padding:6px 0;font-family:${SANS};font-size:15px;line-height:23px;color:${C.ink};${WRAP}`)}>${inline(it.t)}</td></tr>`,
        )
        .join('')}</table>`;
    })
    .join('\n');
}

/** Wersja uproszczona (za duży HTML): cała treść jako tekst z <br>, bez formatowania. */
const plainBlock = (s) => `<p style="${P}">${lines(s)}</p>`;

// ——— podsumowanie z konfiguratora (format: src/scripts/configurator.ts, summary()) ———

const SECTIONS = { 'PROFIL FIRMY': 'profile', 'ELEMENTY PROGRAMU': 'mods', 'DO SPRAWDZENIA': 'checks' };
const STATUS_CHIP = { 'Rdzeń programu': 'inkFill', Zalecany: 'blue', 'Do rozważenia': 'muted' };

/** @returns {{ profile: string[][], mods: string[][], checks: string[], other: string[] }} */
export function parseConfig(cfg) {
  const r = { profile: [], mods: [], checks: [], other: [] };
  let cur = null;
  for (const raw of String(cfg).replace(/\r\n?/g, '\n').split('\n')) {
    const l = raw.trim();
    if (!l || /^Konfiguracja programu z auraconsulting\.pl/i.test(l)) continue;
    if (SECTIONS[l]) {
      cur = SECTIONS[l];
      continue;
    }
    const kv = cur === 'profile' && l.match(/^-\s*([^:]{1,80}):\s*(.*)$/);
    const mod = cur === 'mods' && l.match(/^(\d{1,2})\.\s*(.+)\s+—\s+(.+)$/);
    const check = cur === 'checks' && l.match(/^-\s*(.+)$/);
    if (kv) r.profile.push([kv[1], kv[2] || '—']);
    else if (mod) r.mods.push([mod[1], mod[2], mod[3]]);
    else if (check) r.checks.push(check[1]);
    else r.other.push(l);
  }
  return r;
}

function renderConfig(cfg, simple) {
  const c = parseConfig(cfg);
  const parsed = c.profile.length + c.mods.length + c.checks.length > 0;
  const head = `<p style="margin:0 0 8px">${label('Konfigurator programu', C.ink2)} <span style="font-family:${SANS};font-size:12px;color:${C.ink3}">· wynik orientacyjny, wybrany przez klienta</span></p>`;
  let body;
  if (simple || !parsed) {
    body = `<p style="margin:0;font-family:${SANS};font-size:14px;line-height:21px;color:${C.ink};${WRAP}">${lines(cfg)}</p>`;
  } else {
    const profile = c.profile.length
      ? `<table ${TABLE} style="border-collapse:collapse">${c.profile
          .map(
            ([k, v], i) =>
              `<tr><td ${td(i, `padding:5px 10px 5px 0;font-family:${SANS};font-size:13px;line-height:19px;color:${C.ink3};${WRAP}`)}>${tx(k)}</td><td align="right" ${td(i, `padding:5px 0;text-align:right;font-family:${SANS};font-size:14px;line-height:19px;font-weight:600;color:${C.ink};${WRAP}`)}>${tx(v)}</td></tr>`,
          )
          .join('')}</table>`
      : '';
    const mods = c.mods.length
      ? `<p style="margin:14px 0 2px">${label('Elementy programu')}</p><table ${TABLE} style="border-collapse:collapse">${c.mods
          .map(
            ([n, name, st], i) =>
              `<tr><td width="30" ${td(i, `width:30px;padding:8px 6px 4px 0;font-family:${MONO};font-size:13px;line-height:22px;color:${C.ink3}`)}>${esc(n.padStart(2, '0'))}</td><td ${td(i, `padding:7px 0 2px;font-family:${SANS};font-size:15px;line-height:22px;color:${C.ink};${WRAP}`)}>${tx(name)} &nbsp;${chip(esc(st), STATUS_CHIP[st] || 'ink', 'margin:0 0 4px 0;vertical-align:1px')}</td></tr>`,
          )
          .join('')}</table>`
      : '';
    const checks = c.checks.length ? `<p style="margin:12px 0 6px">${label('Do sprawdzenia')}</p><div>${chips(c.checks.map((x) => chip(esc(x))))}</div>` : '';
    const other = c.other.length
      ? `<p style="margin:12px 0 0;font-family:${SANS};font-size:13px;line-height:19px;color:${C.ink2};${WRAP}">${lines(c.other.join('\n'))}</p>`
      : '';
    body = profile + mods + checks + other;
  }
  return `<tr><td class="x" style="padding:4px 24px 20px">
<table ${TABLE} style="background:${C.inset};border:1px solid ${C.rule}"><tr><td style="padding:14px 16px">
${head}${body}
</td></tr></table></td></tr>`;
}

function configText(cfg) {
  const c = parseConfig(cfg);
  if (!(c.profile.length + c.mods.length + c.checks.length)) return cfg.trim();
  return [
    ...(c.profile.length ? ['Profil firmy', ...c.profile.map(([k, v]) => `  ${k}: ${v}`)] : []),
    ...(c.mods.length ? ['Elementy programu', ...c.mods.map(([n, name, st]) => `  ${n.padStart(2, '0')}  ${name} — ${st}`)] : []),
    ...(c.checks.length ? [`Do sprawdzenia: ${c.checks.join(' · ')}`] : []),
    ...c.other,
  ].join('\n');
}

// ——— cały e-mail ———

/**
 * @param {{
 *   sentAt: Date, kind: string | null, cyber: boolean, tags: string[],
 *   claim: { sentence: string } | null, complaint: { sentence: string } | null, preview: boolean,
 *   pageTitle: string, pageUrl: string, name: string, email: string, phone: string, company: string,
 *   message: string, config: string,
 * }} f  pageUrl — tylko adres z dozwolonego hosta albo '' (sprawdza functions/api/kontakt.js)
 * @param {{ aiBlock?: { html: string, text: string }, simple?: boolean }} [opts]
 * @returns {{ subject: string, html: string, text: string, preheader: string, replySubject: string }}
 */
export function buildMail(f, opts = {}) {
  const mail = render(f, opts);
  // za duży HTML (np. setki punktów listy) → treść i konfiguracja jako zwykły tekst; temat i karta bez zmian
  return !opts.simple && bytes(mail.html) > HTML_MAX_BYTES ? render(f, { ...opts, simple: true }) : mail;
}

function render(f, { aiBlock, simple = false }) {
  const sent = f.sentAt;
  const w = who(f);
  const phone = formatPhone(f.phone);
  const opt = kindOption(f.kind);
  const urgentKind = f.kind === 'szkoda' || f.kind === 'reklamacja';
  const deadline = warsawDatePlus(sent, COMPLAINT_DAYS);
  const subject = buildSubject({ cyber: f.cyber, preview: f.preview, tags: f.tags, sender: w.line, pageTitle: f.pageTitle });
  const unsure = (f.kind !== 'szkoda' && !!f.claim) || (f.kind !== 'reklamacja' && !!f.complaint);
  const reSubject = replySubject(f.kind, w.company, unsure);
  const cardLabel = f.kind === 'szkoda' ? 'Karta zgłoszenia' : f.kind === 'reklamacja' ? 'Karta reklamacji' : 'Karta zapytania';
  const replyHref = mailtoHref(f.email, reSubject);
  const stats = messageStats(f.message);
  const firstLine = f.message.split('\n').map((l) => l.trim()).find((l) => l && !GREETING.test(l)) || '';
  const preheader = truncate(`${f.name}${phone ? ' · ' + phone.display : ''} · ${firstLine}`, 140);
  const quote = (hit) => truncate(hit.sentence.replace(/[.!…\s]+$/u, ''), 160);
  const chosen = opt ? `wybrano „${opt.label}”` : 'pole „Czego dotyczy?” puste (starsza wersja strony)';

  // ——— instrukcje (jedno zdanie każda) ———
  /** @type {{ text: string, strong: boolean }[]} */
  const notes = [];
  if (f.kind === 'szkoda') {
    notes.push({ text: `Szkoda lub roszczenie: ${phone && phone.href ? 'oddzwoń' : 'odpowiedz'} dziś i bez zwłoki przekaż zgłoszenie ubezpieczycielowi.`, strong: true });
  } else if (f.claim) {
    notes.push({ text: `Treść wygląda na zgłoszenie szkody, choć ${chosen}: „${quote(f.claim)}” — sprawdź i w razie potrzeby ${phone && phone.href ? 'oddzwoń' : 'odpowiedz'} dziś.`, strong: false });
  }
  if (f.kind === 'reklamacja') {
    notes.push({ text: `Reklamacja: odpowiedz na piśmie (e-mailem, jeśli klient o to prosi) najpóźniej do ${deadline} — ${COMPLAINT_DAYS} dni od wpływu.`, strong: true });
  } else if (f.complaint) {
    notes.push({ text: `Treść wygląda na reklamację, choć ${chosen}: „${quote(f.complaint)}” — jeśli to reklamacja, termin odpowiedzi: ${deadline}.`, strong: false });
  }

  // ——— HTML ———
  const chipRow = chips([
    opt ? chip(esc(opt.chip), urgentKind ? 'red' : 'ink') : chip('Rodzaj: nie wybrano', 'muted'),
    ...(f.kind !== 'szkoda' && f.claim ? [chip('Szkoda?', 'redGuess')] : []),
    ...(f.kind !== 'reklamacja' && f.complaint ? [chip('Reklamacja?', 'redGuess')] : []),
    ...(f.cyber ? [chip('Cyber', 'blue')] : []),
    ...(f.config ? [chip('Konfigurator')] : []),
    ...(f.preview ? [chip('Podgląd', 'muted')] : []),
  ]);
  const noteHtml = notes
    .map((n) => `<p style="margin:2px 0 8px;font-family:${SANS};font-size:14px;line-height:20px;color:${C.red};${WRAP}${n.strong ? ';font-weight:600' : ''}">${tx(n.text)}</p>`)
    .join('');
  const pageLink = f.pageUrl
    ? `<a href="${esc(f.pageUrl)}" style="color:${C.blue};text-decoration:underline">${tx(f.pageTitle)}</a>`
    : tx(f.pageTitle);

  const band = `<tr><td class="x" style="padding:14px 24px 12px;border-bottom:1px solid ${C.ink};${urgentKind ? `border-top:4px solid ${C.red};` : ''}">
<p style="margin:0">${label('Formularz')} ${label('· ' + tx(warsaw(sent)), C.ink2)}</p>
<div style="margin:10px 0 2px">${chipRow}</div>
${noteHtml}<p style="margin:0;font-family:${SANS};font-size:13px;line-height:19px;color:${C.ink3};${WRAP}">Ze strony: ${pageLink}</p>
</td></tr>`;

  const facts = [
    ['E-mail', `<a href="${esc(replyHref)}" style="font-family:${MONO};font-size:14px;color:${C.blue};text-decoration:none;${WRAP}">${esc(f.email).replace('@', '<wbr>@')}</a>`],
    [
      'Telefon',
      phone
        ? phone.href
          ? `<a href="tel:${phone.href}" style="font-family:${MONO};font-size:14px;color:${C.blue};text-decoration:none;white-space:nowrap">${esc(phone.display)}</a>`
          : esc(phone.display)
        : `<span style="color:${C.ink3}">nie podano</span>`,
    ],
    ...(w.company
      ? [['Firma', `${tx(w.company.value)}${w.company.changed ? `<br><span style="font-size:12px;color:${C.ink3}">wpisano: ${tx(w.company.typed)}</span>` : ''}`]]
      : []),
    ['Dotyczy', opt ? `${tx(opt.label)} <span style="font-size:12px;color:${C.ink3};white-space:nowrap">· wybór klienta</span>` : `<span style="color:${C.ink3}">nie wybrano</span>`],
  ];
  const subline = w.company
    ? w.nameInCompany
      ? w.company.legal
        ? ''
        : `${tx(w.name)} · prawdopodobnie JDG`
      : tx(w.name)
    : '';
  const call = phone && phone.href ? button(`tel:${phone.href}`, `Zadzwoń ${esc(phone.display)}`, f.kind === 'szkoda' ? 'primary' : 'outline') : '';
  const reply = button(replyHref, 'Odpowiedz', f.kind === 'szkoda' && call ? 'outline' : 'primary');

  const card = `<tr><td class="x" style="padding:18px 24px 8px">
<p style="margin:0 0 2px">${label(cardLabel)}</p>
<p style="margin:0;font-family:${SANS};font-size:22px;line-height:28px;font-weight:700;color:${C.ink};${WRAP}">${tx(w.title)}</p>
${subline ? `<p style="margin:2px 0 0;font-family:${SANS};font-size:15px;line-height:22px;color:${C.ink2};${WRAP}">${subline}</p>` : ''}
${spacer(12)}
${kvTable(facts)}
${spacer(14)}
${buttons(f.kind === 'szkoda' && call ? [call, reply] : [reply, call])}
<p style="margin:2px 0 0;font-family:${SANS};font-size:12px;line-height:17px;color:${C.ink3}">${tx(REPLY_HINT)}</p>
</td></tr>`;

  const message = `<tr><td class="x" style="padding:10px 24px 8px">
<table ${TABLE} style="border-bottom:1px solid ${C.ink}"><tr>
<td valign="bottom" style="padding:0 0 6px">${label('Wiadomość', C.ink2)}</td>
<td valign="bottom" align="right" style="padding:0 0 6px;text-align:right">${label(
    `${stats.chars} ${plural(stats.chars, 'znak', 'znaki', 'znaków')}${stats.questions ? ` · ${stats.questions} ${plural(stats.questions, 'pytanie', 'pytania', 'pytań')}` : ''}`,
  )}</td>
</tr></table>
${spacer(14)}
${simple ? plainBlock(f.message) : renderMessage(f.message)}
</td></tr>`;

  const footer = `<tr><td class="x" style="padding:12px 24px 14px;border-top:1px solid ${C.rule};background:${C.inset}">
<p style="margin:0;font-family:${SANS};font-size:12px;line-height:18px;color:${C.ink3};${WRAP}">${tx(
    `Klient zaznaczył w formularzu na auraconsulting.pl prośbę o kontakt. Wysłano ${warsaw(sent, true)} czasu warszawskiego. Przycisk „Odpowiedz” wyżej pisze na ${f.email} z tematem „${reSubject}”.`,
  )}</p>
</td></tr>`;

  const html = `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><style>@media (max-width:480px){.o{padding:0!important}.x{padding-left:16px!important;padding-right:16px!important}}</style><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.inset};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
<table ${TABLE} style="background:${C.inset}"><tr><td class="o" align="center" style="padding:16px 8px">
<!--[if mso]><table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table ${TABLE} style="max-width:640px;background:${C.white};border:1px solid ${C.rule};text-align:left">
${band}
${aiBlock ? aiBlock.html : '<!-- blok AI (etap 1) -->'}
${card}
${message}
${f.config ? renderConfig(f.config, simple) : ''}
${footer}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;

  // ——— tekst (ta sama kolejność sekcji) ———
  const rule = '—'.repeat(32);
  const text = [
    `FORMULARZ · ${warsaw(sent)}`,
    `${[opt ? opt.chip : 'rodzaj: nie wybrano', ...(f.kind !== 'szkoda' && f.claim ? ['szkoda?'] : []), ...(f.kind !== 'reklamacja' && f.complaint ? ['reklamacja?'] : []), ...(f.cyber ? ['cyber'] : []), ...(f.config ? ['konfigurator'] : []), ...(f.preview ? ['podgląd'] : [])].join(' · ')}`,
    ...notes.map((n) => `${n.strong ? '!!! ' : '? '}${n.text}`),
    `Ze strony: ${f.pageTitle}${f.pageUrl ? ` — ${f.pageUrl}` : ''}`,
    ...(aiBlock ? ['', aiBlock.text] : []),
    '',
    cardLabel.toLocaleUpperCase('pl'),
    w.title,
    ...(subline ? [w.nameInCompany ? `${w.name} · prawdopodobnie JDG` : w.name] : []),
    `E-mail:   ${f.email}`,
    `Telefon:  ${phone ? phone.display : 'nie podano'}`,
    ...(w.company ? [`Firma:    ${w.company.value}${w.company.changed ? ` (wpisano: ${w.company.typed})` : ''}`] : []),
    `Dotyczy:  ${opt ? `${opt.label} (wybór klienta)` : 'nie wybrano'}`,
    '',
    `WIADOMOŚĆ · ${stats.chars} ${plural(stats.chars, 'znak', 'znaki', 'znaków')}${stats.questions ? ` · ${stats.questions} ${plural(stats.questions, 'pytanie', 'pytania', 'pytań')}` : ''}`,
    rule,
    f.message.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(),
    ...(f.config ? ['', 'KONFIGURATOR PROGRAMU · wynik orientacyjny, wybrany przez klienta', rule, configText(f.config)] : []),
    '',
    rule,
    `Klient zaznaczył w formularzu na auraconsulting.pl prośbę o kontakt. Wysłano ${warsaw(sent, true)} czasu warszawskiego.`,
    `Odpowiedź do klienta: ${f.email} — temat bez znaczników: „${reSubject}”.`,
    REPLY_HINT,
  ].join('\n');

  return { subject, html, text, preheader, replySubject: reSubject };
}

// Rozgrzewka przy starcie modułu (jak w classify.js i format.js): pierwsze użycie wyrażeń regularnych z \p{L}
// i toLocaleLowerCase kosztuje kilka ms CPU; w Workers liczy się to do startu skryptu, a nie do żądania klienta.
for (let i = 0; i < 2; i++) {
  buildMail({
    sentAt: new Date(0),
    kind: 'reklamacja',
    cyber: true,
    tags: ['[SZKODA?]'],
    claim: { sentence: 'Klient nas pozwał.' },
    complaint: null,
    preview: true,
    pageTitle: 'Kontakt',
    pageUrl: '',
    name: 'Jan Kowalski',
    email: 'jan@example.com',
    phone: '600 123 456',
    company: 'JAN KOWALSKI USŁUGI IT SP Z O O',
    message: 'Dzień dobry,\nZakres: 1 mln zł i 500 tys. zł do 31.01.2027.\n- punkt\n1. pytanie?\nPozdrawiam\nJan',
    config: 'PROFIL FIRMY\n- Działalność: IT\nELEMENTY PROGRAMU\n1. OC zawodowe — Rdzeń programu\nDO SPRAWDZENIA\n- Terytorium',
  });
}
