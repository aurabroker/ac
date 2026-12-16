/**
 * Wspólny stan zgody i wysyłka zdarzeń GA4. Zdarzenia wysyłamy WYŁĄCZNIE po udzieleniu zgody —
 * nic nie trafia do kolejki dataLayer wcześniej (żeby nie wysłać danych sprzed zgody po jej udzieleniu).
 * Parametry zdarzeń: tylko etykiety interfejsu (tekst linku, pytanie FAQ, nazwa formularza) — nigdy dane
 * wpisane przez odwiedzającego (imię, e-mail, telefon, treść).
 */
import { GA4_CONFIG, GA4_DROP_PARAMS, GA4_ID } from '../lib/analytics.ts';

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

const DISABLE = `ga-disable-${GA4_ID}`;
const win = window as unknown as Record<string, unknown>;

/** GA4 dozwolony w tym buildzie i na tym hoście (ustawia initGtag). */
let enabled = false;
let granted = false;
let loaded = false;

export function initGtag(allowed: boolean): void {
  enabled = allowed;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    // gtag.js oczekuje obiektu `arguments`, nie tablicy
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer.push(arguments);
    };
  }
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
}

/** Ładuje gtag.js po aktywacji strony (prerender nie liczy się jako odsłona). `config` wysyła page_view raz. */
function load(): void {
  if (loaded) return;
  loaded = true;
  const go = () => {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`;
    document.head.appendChild(s);
    window.gtag('js', new Date());
    const referrer = scrub(document.referrer);
    window.gtag('config', GA4_ID, { ...GA4_CONFIG, page_location: scrub(location.href), ...(referrer ? { page_referrer: referrer } : {}) });
  };
  const doc = document as Document & { prerendering?: boolean };
  if (doc.prerendering) document.addEventListener('prerenderingchange', go, { once: true });
  else go();
}

/**
 * Adres bez parametrów z GA4_DROP_PARAMS (np. ?dotyczy=szkoda — rodzaj sprawy z linku do formularza nie trafia
 * do Google); pozostałe parametry (np. utm_*) zostają. Pusty albo zły adres → ''.
 */
function scrub(href: string): string {
  if (!href) return '';
  try {
    const u = new URL(href);
    for (const p of GA4_DROP_PARAMS) u.searchParams.delete(p);
    return u.href;
  } catch {
    return '';
  }
}

export function isGranted(): boolean {
  return granted;
}

export function grant(): void {
  if (granted) return;
  granted = true;
  if (!enabled) return; // podgląd / dev: wybór zapisany, ale bez połączenia z Google
  win[DISABLE] = false;
  window.gtag('consent', 'update', { analytics_storage: 'granted' });
  load();
}

export function revoke(): void {
  const was = granted;
  granted = false;
  if (loaded) win[DISABLE] = true; // gtag.js już działa na tej stronie — żadnych trafień, także bez cookies
  if (was && enabled) window.gtag('consent', 'update', { analytics_storage: 'denied' });
  clearGaCookies();
}

/**
 * Usuwa pliki cookie GA (_ga, _ga_<ID>) dla wszystkich wariantów domeny: host-only, bieżący host
 * i domeny nadrzędne (www.auraconsulting.pl → auraconsulting.pl). Wywoływane przy odmowie, cofnięciu zgody
 * i przy każdej wizycie bez ważnej zgody (np. po wygaśnięciu po 12 miesiącach) — bez zgody nie zostają resztki.
 */
export function clearGaCookies(): void {
  const names = document.cookie
    .split(';')
    .map((c) => c.split('=')[0]?.trim() ?? '')
    .filter((n) => /^_ga(_|$)/.test(n));
  if (!names.length) return;
  const labels = location.hostname.split('.');
  const domains = [''];
  for (let i = 0; i < labels.length - 1; i++) domains.push(labels.slice(i).join('.'));
  for (const name of names) {
    for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
  }
}

/** Zdarzenie GA4 — tylko przy udzielonej zgodzie i załadowanym GA. */
export function track(name: string, params: Record<string, string | number> = {}): void {
  if (!granted || !loaded) return;
  window.gtag('event', name, params);
}
