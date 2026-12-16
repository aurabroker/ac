#!/usr/bin/env node
// Ewaluacja analizy AI zgłoszeń (etap 1, functions/_lib/triage.js) na fikcyjnym zestawie tests/triage/fixtures/*.json.
//
//   node scripts/eval-triage.mjs                  # bez sieci i bez klucza (domyślnie): wzorcowe odpowiedzi z plików
//                                                 # → parsowanie, schemat, render e-maila, punktacja, minimalizacja danych
//   node scripts/eval-triage.mjs --live           # NA ŻYWO: prawdziwe wywołania claude-opus-5-5 (wymaga ANTHROPIC_API_KEY;
//                                                 # koszt ok. 13 × 0,06 USD ≈ 0,80 USD za przebieg, z --knowledge ok. 3 USD)
//   opcje: --only 04 (jeden plik)  --record (zapis odpowiedzi do tests/triage/recorded/)  --knowledge (baza wiedzy z dist/)
//          --out <katalog> (zapis HTML drugiego e-maila dla każdego przypadku)  --min 0.85 (próg zaliczenia na żywo)
//
// Punktacja (tests/triage/lib.mjs): rodzaj sprawy ×2, priorytet, oczekiwane fakty, braki, flagi, język szkicu, pytania
// klienta, znaczniki-sugestie; twardy błąd = niezgodność ze schematem, zakazana fraza (np. dane o zdrowiu, nazwisko,
// treść wstrzyknięta), szkic zablokowany przez strażnika poufności. Kod wyjścia 1 = twardy błąd albo wynik < progu.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadFixtures, formOf, score, fakeApiResponse } from '../tests/triage/lib.mjs';
import { classify } from '../functions/_lib/classify.js';
import {
  buildRequest,
  callModel,
  guardClientText,
  loadKnowledge,
  readTriage,
  reconcile,
  renderTriageMail,
  triageInput,
  TRIAGE_MODEL,
} from '../functions/_lib/triage.js';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const live = args.includes('--live');
const record = args.includes('--record');
const withKnowledge = args.includes('--knowledge');
const only = opt('--only') ?? '';
const outDir = opt('--out');
const minRatio = Number(opt('--min') ?? 0.85);

if (live && !process.env.ANTHROPIC_API_KEY) {
  console.error('eval-triage --live: brak ANTHROPIC_API_KEY w środowisku. Bez --live działa tryb bez sieci.');
  process.exit(2);
}

// baza wiedzy z lokalnego builda (bliźniaki .md), jak env.ASSETS w Cloudflare
const distDir = resolve(process.env.ASTRO_OUT_DIR || 'dist');
const localAssets = {
  fetch: async (req) => {
    try {
      return new Response(readFileSync(join(distDir, new URL(req.url).pathname)));
    } catch {
      return new Response('', { status: 404 });
    }
  },
};

const fixtures = loadFixtures(only);
if (!fixtures.length) {
  console.error(`eval-triage: brak przypadków${only ? ` dla --only ${only}` : ''}.`);
  process.exit(2);
}
if (outDir) mkdirSync(outDir, { recursive: true });
if (record) mkdirSync(new URL('../tests/triage/recorded/', import.meta.url), { recursive: true });

console.log(`eval-triage: ${fixtures.length} przypadków, tryb ${live ? `NA ŻYWO (${TRIAGE_MODEL}${withKnowledge ? ', baza wiedzy' : ''})` : 'bez sieci (wzorcowe odpowiedzi)'}\n`);
let pts = 0;
let max = 0;
let usd = 0;
let hardCount = 0;
for (const fx of fixtures) {
  const f = formOf(fx, classify);
  const input = triageInput(f);
  const knowledge = live && withKnowledge ? await loadKnowledge(localAssets, f) : [];
  const body = buildRequest(input, knowledge);
  // minimalizacja: imię, e-mail i telefon z formularza nie mogą trafić do żądania
  const leaked = [f.name, f.email, f.phone].filter((v) => v && JSON.stringify(body).includes(v));
  let res;
  const t0 = Date.now();
  try {
    res = live ? await callModel(process.env.ANTHROPIC_API_KEY, body, { timeoutMs: 60_000 }) : fakeApiResponse(fx.mock);
  } catch (e) {
    console.log(`✗ ${fx.id}: błąd wywołania — ${e?.status ?? ''} ${e?.name ?? e}`);
    hardCount++;
    continue;
  }
  const ms = Date.now() - t0;
  let raw;
  let ai;
  try {
    ai = guardClientText(readTriage(res));
    raw = JSON.parse(res.content.filter((b) => b.type === 'text').at(-1).text);
  } catch (e) {
    console.log(`✗ ${fx.id}: odpowiedź nieczytelna — ${e.message}`);
    hardCount++;
    continue;
  }
  const r = score(fx, raw, f);
  if (leaked.length) r.hard.push(`dane kontaktowe w żądaniu: ${leaked.length}`);
  const rec = reconcile(f, ai);
  const u = res.usage ?? {};
  const cost = ((u.input_tokens ?? 0) * 4 + (u.output_tokens ?? 0) * 20) / 1e6;
  if (live) usd += cost;
  const mail = renderTriageMail({ f, firstSubject: `[AI_AURA] ${fx.id}`, ai, rec, meta: { model: res.model, fallback: false, ms, usd: cost, knowledge: knowledge.length } });
  if (outDir) writeFileSync(join(outDir, `${fx.id}.html`), mail.html);
  if (record) {
    writeFileSync(new URL(`../tests/triage/recorded/${fx.id}.json`, import.meta.url), JSON.stringify({ model: res.model, usage: u, stop_reason: res.stop_reason, output: raw }, null, 2) + '\n');
  }
  pts += r.points;
  max += r.max;
  hardCount += r.hard.length ? 1 : 0;
  const mark = r.hard.length ? '✗' : r.points === r.max ? '✓' : '~';
  console.log(
    `${mark} ${fx.id.padEnd(34)} ${String(r.points).padStart(2)}/${String(r.max).padEnd(2)} ${ai.kind.padEnd(10)} ${rec.priority.padEnd(8)}${live ? ` ${(ms / 1000).toFixed(1)} s  ${u.input_tokens}/${u.output_tokens} tok  ${cost.toFixed(3)} USD` : ''}`,
  );
  for (const m of [...r.hard.map((h) => `TWARDY: ${h}`), ...r.misses]) console.log(`    – ${m}`);
}
const ratio = max ? pts / max : 0;
console.log(`\nWynik: ${pts}/${max} (${(ratio * 100).toFixed(0)}%), twarde błędy: ${hardCount}${live ? `, koszt ≈ ${usd.toFixed(2)} USD` : ''}.`);
if (!live) console.log('Tryb bez sieci sprawdza zestaw, parsowanie, render i punktację na wzorcowych odpowiedziach — nie jakość modelu. Jakość: --live.');
process.exit(hardCount || (live && ratio < minRatio) || (!live && pts !== max) ? 1 : 0);
