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
  /** la fotografia del sito: si vede finché quello vero non è pronto, o al suo posto se non risponde */
  immagine?: string;
  /** la stessa, per lo schermo stretto o in verticale */
  alta?: string;
}

const faccia = (id: string) => ({ fronte: `/carte/${id}-fronte.webp`, retro: `/carte/${id}-retro.webp` });

export const progetti: Progetto[] = [
  {
    id: 'bucklet',
    nome: 'Bucklet',
    tipo: 'App Android',
    ...faccia('bucklet'),
    dati: [
      ['Che cos’è', 'App per le spese di casa, di coppia e di gruppo'],
      ['Fatta con', 'TypeScript, Expo, Supabase'],
      ['Iniziata', 'Settembre 2026'],
      ['Oggi', 'In prova chiusa su Android'],
    ],
    link: { testo: 'Apri bucklet.app', href: 'https://bucklet.app' },
    // Oggi bucklet.app risponde `frame-ancestors 'none'`. Quando accetterà questo sito: dentro: true.
    sito: { href: 'https://bucklet.app/', dentro: false, immagine: '/scrivania/bucklet.webp' },
  },
  {
    id: 'docs',
    nome: 'Docs Review',
    tipo: 'App web',
    ...faccia('docs'),
    dati: [
      ['Che cos’è', 'Pagina web per annotare un documento'],
      ['Fatta con', 'TypeScript, React, Cloudflare'],
      ['Iniziata', 'Novembre 2026'],
      ['Oggi', 'Online, senza account'],
    ],
    link: { testo: 'Apri Docs Review', href: 'https://docs-review.lorenzozuin.com' },
    sito: { href: 'https://docs-review.lorenzozuin.com/', dentro: true, immagine: '/scrivania/docs.webp', alta: '/scrivania/docs-alta.webp' },
  },
  {
    id: 'zenit',
    nome: 'ZENIT Lab',
    tipo: 'Sito vetrina',
    ...faccia('zenit'),
    dati: [
      ['Che cos’è', 'Sito di uno studio di Mestre'],
      ['Fatto con', 'HTML e CSS, nessun framework'],
      ['Iniziato', 'Luglio 2026'],
      ['Oggi', 'Online'],
    ],
    link: { testo: 'Apri zenit-lab.it', href: 'https://www.zenit-lab.it/' },
    sito: { href: 'https://www.zenit-lab.it/', dentro: true, immagine: '/scrivania/zenit.webp', alta: '/scrivania/zenit-stretta.webp' },
  },
  {
    id: 'plugin',
    nome: 'Plugin',
    tipo: 'Per Claude Code',
    ...faccia('plugin'),
    dati: [
      ['Che cosa sono', 'Sei plugin per Claude Code'],
      ['Fatti con', 'Markdown e TypeScript'],
      ['Iniziati', 'Ottobre 2026'],
      ['Oggi', 'Pubblici, licenza MIT'],
    ],
    link: { testo: 'Apri il repository', href: 'https://github.com/Lorenzo-Zuin/claude-plugins' },
  },
  {
    id: 'coperta',
    nome: 'Carta coperta',
    tipo: 'In lavorazione',
    fronte: '/carte/dorso-fronte.webp',
    retro: '/carte/dorso-fronte.webp',
    dati: [['Oggi', 'In lavorazione']],
  },
];

/** Napkin sta sulla scrivania; fra le carte il suo posto è quello della carta coperta. */
export const napkin = { nome: 'Napkin', link: { testo: 'Apri Napkin', href: 'https://napkin.lorenzozuin.com/' }, sito: { href: 'https://napkin.lorenzozuin.com/', dentro: true } satisfies SitoVero };

export const progetto = (id: Progetto['id']) => progetti.find((p) => p.id === id)!;

export interface Plugin { nome: string; fa: string }
export const plugin: Plugin[] = [
  { nome: 'recap', fa: 'Dà una forma fissa al messaggio finale: prima ciò che manca, poi i passi da fare, in fondo ciò che è fatto.' },
  { nome: 'flow', fa: 'Porta lo sviluppo avanti una fase alla volta, dalla specifica alla pull request.' },
  { nome: 'orchestra', fa: 'La sessione principale pianifica, affida il lavoro ai subagent e lo rilegge.' },
  { nome: 'plancia', fa: 'Un pannello accanto alla chat con consumo, limiti, sessioni attive, diario e cose da fare.' },
  { nome: 'audit-fix', fa: 'Prende un rapporto di audit, verifica ogni voce alla fonte e corregge quelle vere.' },
  { nome: 'scrittura-testi', fa: 'Regole per scrivere in italiano testi corti e chiari.' },
];
