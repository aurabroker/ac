#!/usr/bin/env node
// Zgodność HTML z CSP z public/_headers (script-src 'self'; style-src 'self'):
//  - brak inline <script> (poza type="application/ld+json"), brak <style>, brak atrybutów style= i on*=,
//  - skrypty i arkusze tylko z tej samej domeny (ścieżki /…),
//  - brak javascript: w linkach.
// Do tego: _headers ma ≤ 100 reguł i zawiera Content-Security-Policy, a CSP reguły `/*` ma DOKŁADNIE dyrektywy
// i źródła z EXPECTED_CSP (nic szerszego, bez 'unsafe-*' i gołych schematów). Zewnętrzne źródła są tylko dwa:
//  - Google Analytics 4 (ładowany wyłącznie po zgodzie, src/lib/analytics.ts) — lista wg przewodnika Google
//    „Use a Content Security Policy” dla GA4, zawężona do www.googletagmanager.com (gtag.js);
//  - Cloudflare Turnstile w formularzu (src/lib/turnstile.ts) — script-src i frame-src wg dokumentacji Cloudflare.
// Nowe źródło = świadoma zmiana: public/_headers + EXPECTED_CSP + polityka prywatności (odbiorcy danych).
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { outDir, walk, read, report } from './lib/dist.mjs';

const GA4 = { script: 'https://www.googletagmanager.com', collect: ['https://*.google-analytics.com', 'https://*.analytics.google.com'] };
const TURNSTILE = 'https://challenges.cloudflare.com';
const EXPECTED_CSP = {
  'default-src': ["'self'"],
  'script-src': ["'self'", GA4.script, TURNSTILE],
  'frame-src': [TURNSTILE],
  'style-src': ["'self'"],
  'img-src': ["'self'", 'data:', 'https://*.google-analytics.com', GA4.script],
  'font-src': ["'self'"],
  'connect-src': ["'self'", ...GA4.collect, GA4.script],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
  'manifest-src': ["'self'"],
  'upgrade-insecure-requests': [],
};

/** Porównuje CSP z EXPECTED_CSP: brakujące/nadmiarowe dyrektywy i źródła, zakazane wartości. */
function checkCsp(value, errors) {
  const got = new Map();
  for (const part of value.split(';').map((s) => s.trim()).filter(Boolean)) {
    const [name, ...sources] = part.split(/\s+/);
    if (got.has(name)) errors.push(`CSP: dyrektywa ${name} powtórzona`);
    got.set(name, sources);
  }
  for (const [name, want] of Object.entries(EXPECTED_CSP)) {
    const have = got.get(name);
    if (!have) {
      errors.push(`CSP: brak dyrektywy ${name}`);
      continue;
    }
    const extra = have.filter((s) => !want.includes(s));
    const missing = want.filter((s) => !have.includes(s));
    if (extra.length) errors.push(`CSP ${name}: źródła spoza listy ${extra.join(' ')} (scripts/validate-csp.mjs, EXPECTED_CSP)`);
    if (missing.length) errors.push(`CSP ${name}: brak ${missing.join(' ')}`);
  }
  for (const name of got.keys()) if (!(name in EXPECTED_CSP)) errors.push(`CSP: nieoczekiwana dyrektywa ${name}`);
  for (const [name, sources] of got) {
    for (const s of sources) {
      if (/^'unsafe-|^'strict-dynamic'$|^\*$|^https?:$|^http:\/\//.test(s)) errors.push(`CSP ${name}: zakazane źródło ${s}`);
    }
  }
}

const root = outDir();
const errors = [];
let files = 0;
// Build PREVIEW (podgląd gałęzi) nie może włączać GA4: baner ma wtedy data-ga="off" (ConsentBanner.astro).
const preview = existsSync(join(root, '_headers')) && /^# PREVIEW/m.test(read(join(root, '_headers')));

for (const file of walk(root, new Set(['_astro', 'og']))) {
  if (!file.endsWith('.html')) continue;
  files++;
  const rel = file.slice(root.length);
  const html = read(file);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const attrs = m[1];
    if (/type="application\/ld\+json"/.test(attrs)) continue;
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1];
    if (!src) errors.push(`${rel}: inline <script> (zabronione przez CSP)`);
    else if (!src.startsWith('/') || src.startsWith('//')) errors.push(`${rel}: zewnętrzny skrypt ${src}`);
  }
  if (/<style[\s>]/.test(html)) errors.push(`${rel}: inline <style> (zabronione przez CSP)`);
  for (const m of html.matchAll(/<[a-z][^>]*\sstyle="[^"]*"/gi)) errors.push(`${rel}: atrybut style= (${m[0].slice(0, 60)}…)`);
  for (const m of html.matchAll(/<[a-z][^>]*\son[a-z]+="/gi)) errors.push(`${rel}: atrybut on*= (${m[0].slice(0, 60)}…)`);
  if (/href="javascript:/i.test(html)) errors.push(`${rel}: link javascript:`);
  for (const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"/g)) {
    if (!m[1].startsWith('/') || m[1].startsWith('//')) errors.push(`${rel}: zewnętrzny arkusz ${m[1]}`);
  }
  if (preview && /data-ga="on"/.test(html)) errors.push(`${rel}: GA4 włączony w buildzie PREVIEW (data-ga="on")`);
}

const headersFile = join(root, '_headers');
if (!existsSync(headersFile)) errors.push('_headers: brak pliku');
else {
  const h = read(headersFile);
  const rules = h.split('\n').filter((l) => l && !/^\s/.test(l) && !l.startsWith('#')).length;
  if (rules > 100) errors.push(`_headers: ${rules} reguł (limit 100)`);
  if (!/Content-Security-Policy:/.test(h)) errors.push('_headers: brak Content-Security-Policy');
  // CSP tylko w regule `/*` (w PREVIEW build dopisuje drugą regułę `/*` z X-Robots-Tag) — dokładnie EXPECTED_CSP
  const cspLines = h.split('\n').filter((l) => /^\s+Content-Security-Policy:/.test(l));
  const starCsp = [...h.matchAll(/^\/\*\n((?:[ \t]+.*(?:\n|$))+)/gm)]
    .map((m) => /^\s+Content-Security-Policy:\s*(.+)$/m.exec(m[1])?.[1])
    .filter(Boolean);
  if (cspLines.length !== 1 || starCsp.length !== 1) errors.push(`_headers: Content-Security-Policy ma być raz, w regule /* (jest: ${cspLines.length}, w /*: ${starCsp.length})`);
  if (starCsp[0]) checkCsp(starCsp[0], errors);
  if (!/^\/\*\.md$/m.test(h)) errors.push('_headers: brak reguły /*.md');
}
if (!existsSync(join(root, '_redirects'))) errors.push('_redirects: brak pliku');

report('CSP/nagłówki', errors, `${files} plików HTML`);
