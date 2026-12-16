// Pole formularza „Czego dotyczy?” (name="kind") — jedno źródło prawdy dla formularza
// (src/components/ContactForm.astro importuje tę listę) i dla /api/kontakt (lista dozwolonych wartości).
// Zmiana wartości `value` = zmiana kontraktu formularz ↔ funkcja: stare strony w cache przeglądarek wysyłają stare wartości.

/**
 * @typedef {'oferta' | 'polisa' | 'szkoda' | 'reklamacja' | 'inne'} Kind
 * @typedef {{ value: Kind, label: string, chip: string, urgent: boolean, hint: string }} KindOption
 */

/**
 * Kolejność = kolejność w formularzu. `label` widzi klient, `chip` — skrót w e-mailu do skrzynki, `hint` — podpowiedź
 * pod polem wiadomości dla wybranej opcji (ContactForm.astro; nowa wartość `value` = nowa reguła CSS tamże).
 * @type {readonly KindOption[]}
 */
export const KINDS = [
  {
    value: 'oferta',
    label: 'Nowe ubezpieczenie / oferta',
    chip: 'Nowe ubezpieczenie',
    urgent: false,
    hint: 'Pomoże nam: czym zajmuje się firma, gdzie są klienci (Polska, UE, USA), czego wymagają umowy, kiedy kończy się obecna polisa.',
  },
  {
    value: 'polisa',
    label: 'Mam polisę: zmiana lub odnowienie',
    chip: 'Polisa: zmiana / odnowienie',
    urgent: false,
    hint: 'Podaj numer polisy i napisz, co chcesz zmienić (np. sumę, zakres, termin odnowienia).',
  },
  {
    value: 'szkoda',
    label: 'Szkoda lub roszczenie',
    chip: 'Szkoda lub roszczenie',
    urgent: true,
    hint: 'Podaj numer polisy, datę zdarzenia lub otrzymania roszczenia i krótki opis.',
  },
  {
    value: 'reklamacja',
    label: 'Reklamacja',
    chip: 'Reklamacja',
    urgent: true,
    hint: 'Napisz, czego dotyczy reklamacja i czego oczekujesz. Jeśli chcesz odpowiedź e-mailem, napisz to w wiadomości.',
  },
  { value: 'inne', label: 'Inne', chip: 'Inne', urgent: false, hint: 'Opisz krótko, w czym możemy pomóc.' },
];

/** Domyślny wybór w formularzu. */
/** @type {Kind} */
export const KIND_DEFAULT = 'oferta';

/** Parametr adresu, którym link może zaznaczyć opcję: /kontakt/?dotyczy=reklamacja#formularz (obsługa: ContactForm.astro). */
export const KIND_PARAM = 'dotyczy';

/** @param {unknown} v @returns {KindOption | undefined} */
export const kindOption = (v) => KINDS.find((k) => k.value === v);
