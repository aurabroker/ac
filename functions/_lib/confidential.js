// Filtr poufności dla tekstu z AI, który może trafić do klienta (szkic odpowiedzi, odpowiedzi na pytania).
// Ta sama metoda co strażnik repozytorium (scripts/guard.mjs): normalizacja NFKC, bez znaków zero-width, małe litery,
// tokeny [a-ząćęłńóśźż0-9-]+, warianty (bez łączników, części, bez polskich znaków) oraz sklejone pary i trójki
// sąsiednich tokenów; każdy kandydat jako sha256(sól + token) porównany z listą skrótów (functions/_lib/guard-hashes.js).
// Dodatkowo (ponad strażnika): drugi przebieg na tekście bez wszystkich znaków diakrytycznych (é, ü → e, u),
// litery cyrylicy i greki podobne do łacińskich zamieniane na łacińskie (а, о, р, с → a, o, p, c) oraz odmiana
// skrótów bez łącznika („XYZu”, „XYZem” → także rdzeń „xyz”). Fałszywy alarm tylko usuwa szkic — bezpieczny błąd.
// Nie zna zakazanych słów — tylko ich skróty; nigdy nie wypisuje, co dopasował. Bez zależności i API Node (Cloudflare + Node).

import { GUARD_HASHES, GUARD_SALT } from './guard-hashes.js';

const ZERO_WIDTH = /[­᠎​-‏‪-‮⁠-⁤﻿]/g;
const TOKEN_RE = /[a-ząćęłńóśźż0-9-]+/g;
const FOLD = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' };
const fold = (s) => s.replace(/[ąćęłńóśźż]/g, (c) => FOLD[c]);
const NAMED = { amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>', shy: '' };
// cyrylica i greka wyglądające jak łacina (po toLowerCase)
const LOOKALIKE = {
  а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', ѕ: 's', і: 'i', ї: 'i', ј: 'j', ԁ: 'd', ԛ: 'q', ԝ: 'w',
  α: 'a', β: 'b', ε: 'e', η: 'n', ι: 'i', κ: 'k', μ: 'u', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', γ: 'y', ς: 'c', σ: 'o',
};
const LOOKALIKE_RE = new RegExp(`[${Object.keys(LOOKALIKE).join('')}]`, 'g');
// końcówki odmiany skrótów pisanych bez łącznika; rdzeń co najmniej 2 znaki, tylko krótkie tokeny
const ENDINGS = ['owi', 'ami', 'ach', 'em', 'om', 'ów', 'ie', 'u', 'a', 'e', 'ę', 'ą', 'y', 'i', 'o'];

function safeChar(cp) {
  try {
    return String.fromCodePoint(cp);
  } catch {
    return ' ';
  }
}
const decodeEntities = (s) =>
  s
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);?/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
const normalize = (s) =>
  decodeEntities(s)
    .normalize('NFKC')
    .replace(ZERO_WIDTH, '')
    .toLowerCase()
    .replace(LOOKALIKE_RE, (c) => LOOKALIKE[c]);
const PLAIN = /^[\t\n\r\x20-\x25\x27-\x7eąćęłńóśźżĄĆĘŁŃÓŚŹŻ„”“‚‘’–—…·•§°×]*$/u; // bez „&” (encje HTML)
/** Wszystkie znaki diakrytyczne precz (é → e, ü → u; „ł” nie ma rozkładu — obsługuje go `fold`). */
const stripMarks = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '');

function variants(token) {
  const out = new Set([token]);
  const trimmed = token.replace(/^-+|-+$/g, '');
  out.add(trimmed);
  if (trimmed.includes('-')) {
    out.add(trimmed.replace(/-/g, ''));
    for (const part of trimmed.split('-')) out.add(part);
  }
  if (!trimmed.includes('-') && trimmed.length <= 10) {
    for (const e of ENDINGS) if (trimmed.endsWith(e) && trimmed.length - e.length >= 2) out.add(trimmed.slice(0, -e.length));
  }
  for (const v of [...out]) out.add(fold(v));
  return out;
}

/**
 * Kandydaci do sprawdzenia (jak scanText w scripts/guard.mjs; pary i trójki także przez granice linii).
 * @param {string} text
 * @returns {Set<string>}
 */
export function guardCandidates(text) {
  const out = new Set();
  const src = String(text ?? '');
  // szybka ścieżka (limit CPU funkcji): tekst z samych znaków ASCII, polskich liter i zwykłej typografii — NFKC nie
  // zmienia w nim żadnego tokenu, a drugi przebieg (bez diakrytyków) niczego nie dodaje
  const plain = PLAIN.test(src);
  const passes = [plain ? src.toLowerCase() : normalize(src)];
  if (!plain) {
    const ascii = stripMarks(passes[0]);
    if (ascii !== passes[0]) passes.push(ascii);
  }
  for (const pass of passes) {
    let prev = [];
    for (const line of pass.split(/\r?\n/)) {
      const stripped = line.replace(/<[^>]{0,200}>/g, '');
      for (const variant of stripped === line ? [line] : [line, stripped]) {
        let p = variant === line ? prev : [];
        for (const t0 of variant.match(TOKEN_RE) ?? []) {
          const t = t0.replace(/^-+|-+$/g, '');
          if (!t) continue;
          for (const v of variants(t)) out.add(v);
          if (p.length >= 1) {
            const p1 = p[p.length - 1];
            out.add(p1 + t);
            out.add(fold(p1 + t));
            out.add((p1 + t).replace(/-/g, ''));
            if (p.length >= 2) {
              const p2 = p[p.length - 2];
              out.add(p2 + p1 + t);
              out.add(fold(p2 + p1 + t));
            }
          }
          p = [...p.slice(-1), t];
        }
        if (variant === line) prev = p;
      }
    }
  }
  for (const c of out) if (c.length < 2) out.delete(c);
  return out;
}

// SHA-256 synchronicznie w czystym JS (FIPS 180-4): setki krótkich tokenów liczą się w ułamku milisekundy, bez setek
// obietnic Web Crypto (limit CPU funkcji Cloudflare). Test porównuje wynik z crypto.subtle (scripts/test-triage.mjs).
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const W = new Uint32Array(64);
const rotr = (x, n) => (x >>> n) | (x << (32 - n));

/** @param {Uint8Array} msg @returns {string} hex */
export function sha256Hex(msg) {
  const bitLen = msg.length * 8;
  const padded = new Uint8Array((((msg.length + 9 + 63) >> 6) << 6));
  padded.set(msg);
  padded[msg.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
  dv.setUint32(padded.length - 4, bitLen >>> 0);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

const enc = new TextEncoder();
/** sha256(sól + token) w hex — jak w scripts/guard.mjs. */
export const guardHash = (token, salt = GUARD_SALT) => sha256Hex(enc.encode(salt + token));

/**
 * Czy tekst zawiera zakazany token (nazwę z listy poufnych)?
 * @param {string} text
 * @param {{ hashes?: Iterable<string>, salt?: string }} [opts] — w testach: lista skrótów syntetycznych słów
 * @returns {boolean}
 */
export function containsForbidden(text, { hashes = GUARD_HASHES, salt = GUARD_SALT } = {}) {
  const set = hashes instanceof Set ? hashes : new Set(Array.from(hashes, (h) => String(h).toLowerCase()));
  if (!set.size || !text) return false;
  for (const c of guardCandidates(text)) if (set.has(guardHash(c, salt))) return true;
  return false;
}
