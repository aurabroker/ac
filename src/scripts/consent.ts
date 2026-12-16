/**
 * Baner zgody na statystyki (src/components/ConsentBanner.astro) i zdarzenia GA4 z interakcji.
 * Bez JS baner i przycisk w stopce zostają ukryte, a GA4 się nie ładuje.
 *
 * Zapis wyboru (localStorage, CONSENT_KEY): { v: wersja zgody, choice, ts } — niezbędny do zapamiętania decyzji,
 * nie trafia do nas ani do Google. Bez ważnego zapisu (brak, starszy niż 12 mies., inna wersja) pytamy ponownie
 * i usuwamy ewentualne resztki cookies _ga. Wybór zmieniony w innej karcie albo przy powrocie z bfcache
 * (pageshow.persisted) stosujemy od razu — strona z pamięci nie może dalej wysyłać danych po cofnięciu zgody.
 *
 * Zdarzenia (tylko po zgodzie): click_to_call (link tel:), cta_click (link do /kontakt/),
 * faq_open (rozwinięcie pytania w FAQ). generate_lead wysyła formularz (src/scripts/contact-form.ts).
 */
import { CONSENT_KEY, CONSENT_MAX_AGE_DAYS, CONSENT_VERSION, GA4_HOSTS } from '../lib/analytics.ts';
import { grant, initGtag, isGranted, revoke, track } from './analytics.ts';

type Choice = 'granted' | 'denied';
interface Stored {
  v: number;
  choice: Choice;
  ts: number;
}

function readChoice(): Choice | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<Stored>;
    if (s.v !== CONSENT_VERSION || (s.choice !== 'granted' && s.choice !== 'denied') || typeof s.ts !== 'number') return null;
    if (Date.now() - s.ts > CONSENT_MAX_AGE_DAYS * 864e5) return null;
    return s.choice;
  } catch {
    return null;
  }
}

function saveChoice(choice: Choice): void {
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ v: CONSENT_VERSION, choice, ts: Date.now() } satisfies Stored));
  } catch {
    /* tryb prywatny / zablokowany storage — wybór obowiązuje do końca wizyty na tej stronie */
  }
}

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 100);

function init(): void {
  const banner = document.querySelector<HTMLElement>('[data-consent]');
  if (!banner) return;
  initGtag(banner.dataset.ga === 'on' && GA4_HOSTS.includes(location.hostname));

  const root = document.documentElement;
  const openers = [...document.querySelectorAll<HTMLButtonElement>('[data-consent-open]')];
  let opener: HTMLElement | null = null;

  // miejsce pod treścią na widoczny baner (CSS: --consent-space w ConsentBanner.astro)
  const space = () => {
    const h = banner.hidden ? 0 : Math.ceil(window.innerHeight - banner.getBoundingClientRect().top);
    root.style.setProperty('--consent-space', `${Math.max(0, h)}px`);
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(space) : null;

  const show = (from?: HTMLElement) => {
    opener = from ?? null;
    banner.hidden = false;
    ro?.observe(banner);
    space();
    for (const b of openers) b.setAttribute('aria-expanded', 'true');
    // z „Ustawień cookies”: fokus na baner (czytnik odczyta treść, Tab prowadzi do obu przycisków po równo);
    // przy wejściu na stronę fokusu nie przenosimy
    if (from) banner.focus();
  };
  const hide = () => {
    const hadFocus = banner.contains(document.activeElement);
    banner.hidden = true;
    ro?.unobserve(banner);
    space();
    for (const b of openers) b.setAttribute('aria-expanded', 'false');
    if (hadFocus && opener) opener.focus();
    opener = null;
  };
  const apply = (choice: Choice | null) => {
    if (choice === 'granted') grant();
    else revoke(); // odmowa albo brak ważnej zgody: GA wyłączony, resztki cookies _ga usunięte
  };
  const decide = (choice: Choice) => {
    saveChoice(choice);
    apply(choice);
    hide();
  };
  /** Wybór mógł się zmienić gdzie indziej (inna karta, inna strona przed powrotem z bfcache). */
  const sync = () => {
    const choice = readChoice();
    if ((choice === 'granted') !== isGranted()) apply(choice);
    if (choice && !banner.hidden && !opener) hide();
    else if (!choice && banner.hidden) show();
  };

  // Escape zamyka baner otwarty ze stopki („Ustawienia cookies”) — poprzedni wybór zostaje. Przy pierwszej wizycie
  // (brak wyboru) baner zostaje, dopóki odwiedzający nie wybierze.
  banner.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && opener) {
      e.preventDefault();
      hide();
    }
  });
  banner.querySelector('[data-consent-accept]')?.addEventListener('click', () => decide('granted'));
  banner.querySelector('[data-consent-reject]')?.addEventListener('click', () => decide('denied'));
  for (const b of openers) {
    b.hidden = false;
    b.setAttribute('aria-controls', banner.id);
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => show(b));
  }

  const choice = readChoice();
  apply(choice);
  if (choice === null) show();

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) sync();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === CONSENT_KEY || e.key === null) sync();
  });

  document.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    const link = t?.closest<HTMLAnchorElement>('a[href]');
    if (link) {
      const href = link.getAttribute('href') ?? '';
      if (href.startsWith('tel:')) track('click_to_call', { cta: text(link) });
      // bez parametrów i kotwicy: ?dotyczy=szkoda zdradzałby Google, że ktoś zgłasza szkodę
      else if (href.startsWith('/kontakt/')) track('cta_click', { cta: text(link), link_url: href.split(/[?#]/)[0] });
      return;
    }
    const summary = t?.closest('summary');
    const details = summary?.parentElement;
    if (summary && details instanceof HTMLDetailsElement && details.classList.contains('faq__item') && !details.open) {
      track('faq_open', { question: text(summary) });
    }
  });
}

init();
