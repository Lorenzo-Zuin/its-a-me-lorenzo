/**
 * Il sito è in inglese, la lingua predefinita, e in italiano sotto /it. Ogni testo sta dove si usa, nelle due lingue una accanto all'altra: `t('Chiudi', 'Close')`.
 * Nelle pagine la lingua viene dall'indirizzo (`Astro.currentLocale`), nei programmi da `<html lang>`.
 */
export type Lingua = 'it' | 'en';
export const LINGUE: { id: Lingua; nome: string; sigla: string }[] = [{ id: 'en', nome: 'English', sigla: 'EN' }, { id: 'it', nome: 'Italiano', sigla: 'IT' }];
export const lingua = (l?: string | null): Lingua => (l?.startsWith('it') ? 'it' : 'en');
export const dice = (l?: string | null) => { const inglese = lingua(l) === 'en'; return <A, B = A>(it: A, en: B): A | B => (inglese ? en : it); };
/** La lingua per date, ore e valute. */
export const regione = (l?: string | null) => (lingua(l) === 'en' ? 'en-GB' : 'it-IT');

/** L'indirizzo del sito nelle due lingue. */
export const INDIRIZZI: Record<Lingua, string> = { en: '/', it: '/it/' };
