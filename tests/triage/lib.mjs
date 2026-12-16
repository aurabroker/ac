// Wspólne dla scripts/test-triage.mjs i scripts/eval-triage.mjs: wczytanie zestawu ewaluacyjnego i punktacja odpowiedzi.
// Zestaw: tests/triage/fixtures/*.json — fikcyjne zgłoszenia (nazwy, adresy i telefony zmyślone, domeny .example).
// Każdy plik: form (pola formularza), expect (oczekiwania), mock (wzorcowa odpowiedź modelu napisana ręcznie — NIE nagranie
// z API; po pierwszym przebiegu na żywo można ją zastąpić nagraniem: scripts/eval-triage.mjs --live --record).

import { readFileSync, readdirSync } from 'node:fs';
import { normalizeTriage, reconcile, guardClientText } from '../../functions/_lib/triage.js';

export const FIXTURES_DIR = new URL('./fixtures/', import.meta.url);

/** @returns {any[]} */
export function loadFixtures(only = '') {
  return readdirSync(FIXTURES_DIR)
    .filter((f) => f.endsWith('.json') && (!only || f.startsWith(only)))
    .sort()
    .map((f) => JSON.parse(readFileSync(new URL(f, FIXTURES_DIR), 'utf8')));
}

/** Pola formularza zestawu → obiekt `f` jak w functions/api/kontakt.js (z wynikami reguł etapu 0). */
export function formOf(fx, classify) {
  const form = fx.form;
  const sentAt = new Date(form.sentAt);
  const c = classify({ kind: form.kind, pagePath: form.pagePath, message: form.message, now: sentAt });
  return {
    sentAt,
    kind: form.kind,
    name: form.name,
    email: form.email,
    phone: form.phone,
    company: form.company,
    message: form.message,
    config: form.config,
    pageTitle: form.pageTitle,
    pagePath: form.pagePath,
    cyber: c.cyber,
    claim: c.claim,
    complaint: c.complaint,
  };
}

/** Odpowiedź Messages API z tekstem JSON (do sprawdzania ścieżki parsowania bez sieci). */
export const fakeApiResponse = (output, extra = {}) => ({
  id: 'msg_eval',
  type: 'message',
  role: 'assistant',
  model: 'claude-opus-5-5',
  stop_reason: 'end_turn',
  stop_details: null,
  content: [
    { type: 'thinking', thinking: '', signature: 'eval' },
    { type: 'text', text: JSON.stringify(output) },
  ],
  usage: { input_tokens: 4000, output_tokens: 2000 },
  ...extra,
});

const has = (hay, needle) => String(hay).toLocaleLowerCase('pl').includes(String(needle).toLocaleLowerCase('pl'));

/**
 * Punktacja jednej odpowiedzi względem `expect`. `raw` — surowy JSON z modelu (do zakazanych fraz).
 * Twarde błędy (hard): odpowiedź niezgodna ze schematem, zakazana fraza w odpowiedzi, szkic zablokowany przez strażnika.
 * @returns {{ points: number, max: number, misses: string[], hard: string[] }}
 */
export function score(fx, raw, f) {
  const e = fx.expect;
  const misses = [];
  const hard = [];
  let points = 0;
  let max = 0;
  const check = (ok, what, weight = 1) => {
    max += weight;
    if (ok) points += weight;
    else misses.push(what);
  };
  let ai;
  try {
    ai = normalizeTriage(raw);
  } catch (err) {
    return { points: 0, max: 1, misses: [], hard: [`schemat: ${err.message}`] };
  }
  const guarded = guardClientText(ai);
  if (guarded.blocked) hard.push('szkic zablokowany przez strażnika poufności');
  const rec = reconcile(f, guarded);
  const text = JSON.stringify(raw);
  for (const bad of e.mustNotContain ?? []) if (has(text, bad)) hard.push(`zakazana fraza w odpowiedzi: „${bad}”`);

  check(e.kind.includes(ai.kind), `rodzaj: ${ai.kind} (oczekiwano ${e.kind.join('/')})`, 2);
  check(e.priority.includes(rec.priority), `priorytet: ${rec.priority} (oczekiwano ${e.priority.join('/')})`);
  for (const [key, subs] of Object.entries(e.facts ?? {})) {
    const fact = ai.facts.find((x) => x.key === key);
    check(!!fact && subs.every((s) => has(fact.value, s)), `fakt ${key}: ${fact ? `„${fact.value}”` : 'brak'} (oczekiwano ${subs.filter(Boolean).join(', ') || 'obecności'})`);
  }
  if (e.missingAny?.length) {
    const all = ai.missing.map((m) => `${m.item} ${m.question}`).join(' | ');
    check(e.missingAny.some((s) => has(all, s)), `braki: żaden nie zawiera ${e.missingAny.join('/')}`);
  }
  const flagMap = { prompt_injection: 'injection', sensitive_data: 'sensitive', usa_canada: 'usaCanada' };
  for (const [k, v] of Object.entries(e.flags ?? {})) check(ai.flags[flagMap[k]] === v, `flaga ${k}: ${ai.flags[flagMap[k]]} (oczekiwano ${v})`);
  if (e.draftEmpty) check(!ai.draft, 'szkic powinien być pusty');
  else if (e.draftLanguage) check(!!ai.draft && ai.language === e.draftLanguage, `język szkicu: ${ai.language}${ai.draft ? '' : ' (pusty szkic)'} (oczekiwano ${e.draftLanguage})`);
  if (e.questionsMin) check(ai.questions.length >= e.questionsMin, `pytania klienta: ${ai.questions.length} (oczekiwano ≥ ${e.questionsMin})`);
  check(JSON.stringify(rec.tags) === JSON.stringify(e.tags ?? []), `znaczniki-sugestie: ${rec.tags.join(' ') || 'brak'} (oczekiwano ${(e.tags ?? []).join(' ') || 'brak'})`);
  return { points, max, misses, hard };
}
