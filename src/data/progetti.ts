import { dice } from '@/testi/lingua';

export interface SitoVero {
  href: string;
  /** vero se il sito accetta di stare dentro un'altra pagina: lo decide lui, con `frame-ancestors` o `X-Frame-Options` */
  dentro: boolean;
  /** vero per i siti miei: nello schermo possono anche scaricare file. Quelli di terzi no */
  mio?: boolean;
  /** i soli domini da cui lo accetta, quando non sono tutti: altrove si vede la fotografia */
  accetta?: string[];
  /** la fotografia del sito: si vede finché quello vero non è pronto, o al suo posto se non risponde */
  immagine?: string;
  /** la stessa, per lo schermo stretto o in verticale */
  alta?: string;
}

export interface Progetto {
  nome: string;
  link: { testo: string; href: string };
  /** il sito che la scrivania mostra dentro uno schermo */
  sito: SitoVero;
}

/** I progetti che hanno un sito. I plugin stanno più sotto. */
export const progetti = (l?: string) => { const t = dice(l); return {
  bucklet: {
    nome: 'Bucklet',
    link: { testo: t('Apri bucklet.app', 'Open bucklet.app'), href: t('https://bucklet.app', 'https://bucklet.app/en/') },
    sito: { href: t('https://bucklet.app/', 'https://bucklet.app/en/'), dentro: true, mio: true, accetta: ['lorenzozuin.com', 'www.lorenzozuin.com'], immagine: t('/scrivania/bucklet.webp', '/scrivania/bucklet-en.webp') },
  },
  docs: {
    nome: 'Docs Review',
    link: { testo: t('Apri Docs Review', 'Open Docs Review'), href: 'https://docs-review.lorenzozuin.com' },
    sito: { href: 'https://docs-review.lorenzozuin.com/', dentro: true, mio: true, immagine: t('/scrivania/docs.webp', '/scrivania/docs-en.webp'), alta: t('/scrivania/docs-alta.webp', '/scrivania/docs-alta-en.webp') },
  },
  zenit: {
    nome: 'ZENIT Lab',
    link: { testo: t('Apri zenit-lab.it', 'Open zenit-lab.it'), href: 'https://www.zenit-lab.it/' },
    sito: { href: 'https://www.zenit-lab.it/', dentro: true, immagine: '/scrivania/zenit.webp', alta: '/scrivania/zenit-stretta.webp' },
  },
  napkin: {
    nome: 'Napkin',
    link: { testo: t('Apri Napkin', 'Open Napkin'), href: 'https://napkin.lorenzozuin.com/' },
    sito: { href: 'https://napkin.lorenzozuin.com/', dentro: true, mio: true },
  },
} satisfies Record<string, Progetto>; };

/** I giochi. Non accettano di stare dentro un'altra pagina: sulla scrivania c'è un loro pezzo, non uno schermo. */
export const giochi = (l?: string) => { const testo = dice(l)('Apri il gioco', 'Open the game'); return {
  seasick: { nome: 'Ammiragli allo sbaraglio', testo, href: 'https://seasick.lorenzozuin.com/' },
  laguna: { nome: 'Laguna di notte', testo, href: 'https://ocio.lorenzozuin.com/' },
}; };

export const repositoryPlugin = (l?: string) => ({ testo: dice(l)('Apri il repository', 'Open the repository'), href: 'https://github.com/Lorenzo-Zuin/claude-plugins' });

export interface Plugin { nome: string; fa: string }
export const plugin = (l?: string): Plugin[] => { const t = dice(l); return [
  { nome: 'recap', fa: t('Mette in ordine il messaggio finale di Claude: prima ciò che manca, poi i passi da fare, in fondo ciò che è fatto.', 'Puts Claude’s closing message in order: first what is missing, then the steps to take, last what is done.') },
  { nome: 'flow', fa: t('Divide lo sviluppo in fasi, dalla specifica alla pull request.', 'Splits development into phases, from the spec to the pull request.') },
  { nome: 'orchestra', fa: t('La sessione principale pianifica, affida il lavoro ai subagent e lo rilegge.', 'The main session plans, hands the work to subagents and reviews it.') },
  { nome: 'plancia', fa: t('Un pannello accanto alla chat con consumo, limiti, sessioni attive, diario e cose da fare.', 'A panel beside the chat with usage, limits, active sessions, a log and a to-do list.') },
  { nome: 'audit-fix', fa: t('Legge un rapporto di audit, verifica ogni voce alla fonte e corregge i problemi confermati.', 'Reads an audit report, checks every item at the source and fixes the confirmed problems.') },
  { nome: 'scrittura-testi', fa: t('Regole per scrivere in italiano testi corti e chiari.', 'Rules for writing short, clear texts in Italian.') },
]; };
