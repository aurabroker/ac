// Wspólne drobiazgi tekstowe dla Pages Functions (bez zależności). Katalog functions/_lib nie zawiera tras:
// pliki nie eksportują onRequest*, więc Cloudflare Pages ich nie wystawia — importują je funkcje z functions/api.

/**
 * Usuwa znaki sterujące (poza \t, \n, \r) i samotne połówki par surogatów (toWellFormed: „\ud800” z JSON-a → U+FFFD —
 * inaczej API modelu albo Resend może odrzucić żądanie), przycina i skraca do `max` znaków (bez cięcia pary surogatów).
 */
export const clean = (v, max) =>
  wellFormed(
    wellFormed(String(v ?? ''))
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
      .trim()
      .slice(0, max),
  );

/** String.prototype.toWellFormed (Workers, Node ≥ 20); zapasowo ręczna zamiana samotnych surogatów na U+FFFD. */
const wellFormed = (s) =>
  typeof s.toWellFormed === 'function' ? s.toWellFormed() : s.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '�');

/** Jak clean(), ale w jednej linii (nagłówki, temat, pola jednowierszowe). */
export const oneLine = (v, max) => clean(v, max).replace(/[\r\n]+/g, ' ');

/** Escapowanie HTML — każdy tekst od klienta przechodzi przez nie, zanim trafi do szablonu. */
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Polska typografia w HTML e-maila (na tekście już escapowanym, przed wstawieniem znaczników): twarda spacja (U+00A0)
 * po jednoliterowych słowach („w”, „z”, „i”), przed myślnikiem, w „sp. z o.o.”, między liczbą a słowem lub jednostką
 * („30 dni”, „500 tys. zł”), między dniem tygodnia a datą i między datą a godziną. Dzięki temu na telefonie nie zostaje
 * „z” na końcu linii ani „dni” sama na początku następnej. Wersja tekstowa e-maila zostaje ze zwykłymi spacjami.
 */
export const nbsp = (html) =>
  String(html)
    .replace(/sp\.\s+z\s+o\.o\./giu, 'sp. z o.o.')
    .replace(/(?<![\p{L}\d&#])([aiouwzAIOUWZ])[ \t]+(?=[^\s—–-])/gu, '$1 ')
    .replace(/(?<=\S)[ \t]+(?=[—–](?:\s|$))/gu, ' ')
    .replace(/(\d)[ \t]+(?=[\p{L}%€$])/gu, '$1 ')
    .replace(/(tys\.|mln|mld)[ \t]+(?=(?:zł|pln|eur|usd)(?![\p{L}]))/giu, '$1 ')
    .replace(/(?<![\p{L}])(pon|wt|śr|czw|pt|sob|niedz)\.?[ \t]+(?=\d{1,2}\.\d{2})/giu, (m) => m.trimEnd() + ' ')
    .replace(/(\d{4}),[ \t]+(?=\d{1,2}:\d{2})/gu, '$1, ');

/** Odmiana liczebnika: 1 pytanie, 2 pytania, 5 pytań. */
export const plural = (n, one, few, many) => {
  const t = n % 100;
  const u = n % 10;
  return n === 1 ? one : u >= 2 && u <= 4 && (t < 12 || t > 14) ? few : many;
};

/** Skraca tekst do `max` znaków (z „…”), nie tnąc w środku pary surogatów. */
export function truncate(s, max) {
  const chars = Array.from(String(s ?? ''));
  if (chars.length <= max) return chars.join('');
  return chars.slice(0, Math.max(0, max - 1)).join('').trimEnd() + '…';
}
