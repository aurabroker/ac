/**
 * Google Analytics 4 — konfiguracja (decyzja właściciela 5.11.2026: przywrócenie usługi GA4 ze starej strony).
 *
 * Tryb zgody „podstawowy” (Consent Mode v2, basic): skrypt Google ładujemy dopiero po kliknięciu
 * „Zgadzam się” w banerze (src/components/ConsentBanner.astro, logika: src/scripts/consent.ts).
 * Bez zgody przeglądarka nie łączy się z Google. Zgoda dotyczy tylko statystyk (analytics_storage);
 * ad_storage, ad_user_data i ad_personalization zostają „denied”, Google Signals i personalizacja reklam
 * są wyłączone w konfiguracji tagu (GA4_CONFIG) — niezależnie od ustawień w panelu GA.
 *
 * GA4 działa tylko w buildzie produkcyjnym (nie w `astro dev` ani z PREVIEW=1) i tylko na hostach z GA4_HOSTS
 * — podglądy *.pages.dev i localhost nie wysyłają danych do usługi produkcyjnej.
 *
 * Zmiana zakresu (np. reklamy, remarketing, inne cookies) albo treści banera = nowa wersja zgody
 * (CONSENT_VERSION), aktualizacja polityki prywatności (src/content/pages/polityka-prywatnosci.mdx)
 * i CSP w public/_headers (oczekiwane źródła pilnuje scripts/validate-csp.mjs).
 */
export const GA4_ID = 'G-GDEW6G7KB0';

/** Hosty, na których GA4 może się załadować (www i domena bez www; zgodne z SITE.url w src/lib/site.ts). */
export const GA4_HOSTS: readonly string[] = ['www.auraconsulting.pl', 'auraconsulting.pl'];

/** Ważność plików cookie _ga i _ga_<ID>: 13 miesięcy (395 dni) zamiast domyślnych 2 lat. */
export const GA4_COOKIE_MAX_AGE_S = 395 * 24 * 60 * 60;

/** Parametry `gtag('config', …)`. Polityka prywatności opisuje dokładnie te ustawienia. */
export const GA4_CONFIG = {
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
  cookie_expires: GA4_COOKIE_MAX_AGE_S,
  cookie_flags: 'SameSite=Lax;Secure',
} as const;

/**
 * Parametry adresu usuwane z page_location i page_referrer przed wysłaniem do GA4. `dotyczy` (KIND_PARAM w
 * functions/_lib/kinds.js) zaznacza opcję formularza — „?dotyczy=szkoda” mówiłby Google, że ktoś zgłasza szkodę.
 */
export const GA4_DROP_PARAMS: readonly string[] = ['dotyczy'];

/** Klucz w localStorage z wyborem odwiedzającego: { v: wersja, choice: 'granted' | 'denied', ts: ms }. */
export const CONSENT_KEY = 'aura-consent';

/**
 * Podnieś, gdy zmienia się zakres zgody albo informacja w banerze — wtedy baner pokaże się ponownie wszystkim.
 * 2 (16.12.2026): baner podaje pliki cookie, odbiorcę (Google) i przekazanie do USA; cookies 13 mies.
 */
export const CONSENT_VERSION = 2;

/** Po tylu dniach pytamy ponownie (także po odmowie). */
export const CONSENT_MAX_AGE_DAYS = 365;
