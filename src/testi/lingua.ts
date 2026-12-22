/**
 * Il sito è in italiano e in inglese. Ogni testo sta dove si usa, nelle due lingue una accanto all'altra: `t('Chiudi', 'Close')`.
 * Nelle pagine la lingua viene dall'indirizzo (`Astro.currentLocale`), nei programmi da `<html lang>`.
 */
export type Lingua = 'it' | 'en';
export const LINGUE: { id: Lingua; nome: string; sigla: string }[] = [{ id: 'it', nome: 'Italiano', sigla: 'IT' }, { id: 'en', nome: 'English', sigla: 'EN' }];
export const lingua = (l?: string | null): Lingua => (l?.startsWith('en') ? 'en' : 'it');
export const dice = (l?: string | null) => { const inglese = lingua(l) === 'en'; return <A, B = A>(it: A, en: B): A | B => (inglese ? en : it); };
/** La lingua per date, ore e valute. */
export const regione = (l?: string | null) => (lingua(l) === 'en' ? 'en-GB' : 'it-IT');

/** Le pagine e il loro indirizzo nelle due lingue. */
export const PAGINE = { carte: { it: '/', en: '/en/' }, scrivania: { it: '/scrivania', en: '/en/desk' } } as const;
export type Pagina = keyof typeof PAGINE;

/** Le carte con un testo hanno la loro versione inglese. */
export const cartella = (l?: string | null) => (lingua(l) === 'en' ? '/carte/en' : '/carte');
