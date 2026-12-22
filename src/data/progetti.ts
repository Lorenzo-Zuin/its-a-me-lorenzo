import { cartella, dice } from '@/testi/lingua';

/** Le cinque carte, nell'ordine del ventaglio. I nomi corrispondono ai file in public/carte. */
export interface Progetto {
  id: 'bucklet' | 'docs' | 'zenit' | 'plugin' | 'coperta';
  nome: string;
  /** che cos'è, in poche parole */
  tipo: string;
  fronte: string;
  retro: string;
  /** quello che si legge sul retro della carta */
  dati: [voce: string, valore: string][];
  link?: { testo: string; href: string };
  /** il sito che la scrivania mostra dentro gli schermi */
  sito?: SitoVero;
}

export interface SitoVero {
  href: string;
  /** vero se il sito accetta di stare dentro un'altra pagina: lo decide lui, con `frame-ancestors` o `X-Frame-Options` */
  dentro: boolean;
  /** i soli domini da cui lo accetta, quando non sono tutti: altrove si vede la fotografia */
  accetta?: string[];
  /** la fotografia del sito: si vede finché quello vero non è pronto, o al suo posto se non risponde */
  immagine?: string;
  /** la stessa, per lo schermo stretto o in verticale */
  alta?: string;
}

/** Le facce con un testo hanno la loro versione inglese in public/carte/en. */
const facce = (l?: string) => (id: string) => { const c = cartella(l); return { fronte: `${c}/${id}-fronte.webp`, retro: `${c}/${id}-retro.webp` }; };

export const progetti = (l?: string): Progetto[] => { const t = dice(l), faccia = facce(l); return [
  {
    id: 'bucklet',
    nome: 'Bucklet',
    tipo: t('App Android', 'Android app'),
    ...faccia('bucklet'),
    dati: [
      [t('Che cos’è', 'What it is'), t('App per le spese di casa, di coppia e di gruppo', 'An app for household, couple and group expenses')],
      [t('Fatta con', 'Built with'), 'TypeScript, Expo, Supabase'],
      [t('Iniziata', 'Started'), t('Settembre 2026', 'September 2026')],
      [t('Oggi', 'Today'), t('In prova chiusa su Android', 'In closed testing on Android')],
    ],
    link: { testo: t('Apri bucklet.app', 'Open bucklet.app'), href: t('https://bucklet.app', 'https://bucklet.app/en/') },
    sito: { href: t('https://bucklet.app/', 'https://bucklet.app/en/'), dentro: true, accetta: ['lorenzozuin.com', 'www.lorenzozuin.com'], immagine: t('/scrivania/bucklet.webp', '/scrivania/bucklet-en.webp') },
  },
  {
    id: 'docs',
    nome: 'Docs Review',
    tipo: t('App web', 'Web app'),
    ...faccia('docs'),
    dati: [
      [t('Che cos’è', 'What it is'), t('Pagina web per annotare un documento', 'A web page for annotating a document')],
      [t('Fatta con', 'Built with'), 'TypeScript, React, Cloudflare'],
      [t('Iniziata', 'Started'), t('Novembre 2026', 'November 2026')],
      [t('Oggi', 'Today'), t('Online, senza account', 'Online, no account needed')],
    ],
    link: { testo: t('Apri Docs Review', 'Open Docs Review'), href: 'https://docs-review.lorenzozuin.com' },
    sito: { href: 'https://docs-review.lorenzozuin.com/', dentro: true, immagine: t('/scrivania/docs.webp', '/scrivania/docs-en.webp'), alta: t('/scrivania/docs-alta.webp', '/scrivania/docs-alta-en.webp') },
  },
  {
    id: 'zenit',
    nome: 'ZENIT Lab',
    tipo: t('Sito vetrina', 'Showcase site'),
    ...faccia('zenit'),
    dati: [
      [t('Che cos’è', 'What it is'), t('Sito di uno studio di Mestre', 'The site of a studio in Mestre')],
      [t('Fatto con', 'Built with'), t('HTML e CSS, nessun framework', 'HTML and CSS, no framework')],
      [t('Iniziato', 'Started'), t('Luglio 2026', 'July 2026')],
      [t('Oggi', 'Today'), 'Online'],
    ],
    link: { testo: t('Apri zenit-lab.it', 'Open zenit-lab.it'), href: 'https://www.zenit-lab.it/' },
    sito: { href: 'https://www.zenit-lab.it/', dentro: true, immagine: '/scrivania/zenit.webp', alta: '/scrivania/zenit-stretta.webp' },
  },
  {
    id: 'plugin',
    nome: t('Plugin', 'Plugins'),
    tipo: t('Per Claude Code', 'For Claude Code'),
    ...faccia('plugin'),
    dati: [
      [t('Che cosa sono', 'What they are'), t('Sei plugin per Claude Code', 'Six plugins for Claude Code')],
      [t('Fatti con', 'Built with'), t('Markdown e TypeScript', 'Markdown and TypeScript')],
      [t('Iniziati', 'Started'), t('Ottobre 2026', 'October 2026')],
      [t('Oggi', 'Today'), t('Pubblici, licenza MIT', 'Public, MIT licence')],
    ],
    link: { testo: t('Apri il repository', 'Open the repository'), href: 'https://github.com/Lorenzo-Zuin/claude-plugins' },
  },
  {
    id: 'coperta',
    nome: t('Carta coperta', 'Face-down card'),
    tipo: t('In lavorazione', 'In progress'),
    fronte: '/carte/dorso-fronte.webp',
    retro: '/carte/dorso-fronte.webp',
    dati: [[t('Oggi', 'Today'), t('In lavorazione', 'In progress')]],
  },
]; };

/** Napkin sta sulla scrivania; fra le carte il suo posto è quello della carta coperta. */
export const napkin = (l?: string) => ({ nome: 'Napkin', link: { testo: dice(l)('Apri Napkin', 'Open Napkin'), href: 'https://napkin.lorenzozuin.com/' }, sito: { href: 'https://napkin.lorenzozuin.com/', dentro: true } satisfies SitoVero });

export const progetto = (id: Progetto['id'], l?: string) => progetti(l).find((p) => p.id === id)!;

export interface Plugin { nome: string; fa: string }
export const plugin = (l?: string): Plugin[] => { const t = dice(l); return [
  { nome: 'recap', fa: t('Dà una forma fissa al messaggio finale: prima ciò che manca, poi i passi da fare, in fondo ciò che è fatto.', 'Gives the closing message a fixed shape: first what is missing, then the steps to take, last what is done.') },
  { nome: 'flow', fa: t('Porta lo sviluppo avanti una fase alla volta, dalla specifica alla pull request.', 'Moves development forward one phase at a time, from the spec to the pull request.') },
  { nome: 'orchestra', fa: t('La sessione principale pianifica, affida il lavoro ai subagent e lo rilegge.', 'The main session plans, hands the work to subagents and reviews it.') },
  { nome: 'plancia', fa: t('Un pannello accanto alla chat con consumo, limiti, sessioni attive, diario e cose da fare.', 'A panel beside the chat with usage, limits, active sessions, a log and a to-do list.') },
  { nome: 'audit-fix', fa: t('Prende un rapporto di audit, verifica ogni voce alla fonte e corregge quelle vere.', 'Takes an audit report, checks every item at the source and fixes the real ones.') },
  { nome: 'scrittura-testi', fa: t('Regole per scrivere in italiano testi corti e chiari.', 'Rules for writing short, clear texts in Italian.') },
]; };
