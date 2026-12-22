import { dice } from '@/testi/lingua';

/**
 * I dati personali che il sito mostra. Un canale compare in pagina solo se ha un indirizzo:
 * per aggiungere l'email è sufficiente scrivere l'indirizzo qui sotto.
 */
export const persona = (l?: string) => {
  const t = dice(l);
  return {
    nome: 'Lorenzo Zuin',
    mestiere: 'Software engineer',
    luogo: t('Venezia', 'Venice'),
    descrizione: t('La scrivania di Lorenzo Zuin, software engineer a Venezia: ogni oggetto apre un progetto o una passione.', 'The desk of Lorenzo Zuin, software engineer in Venice: every object opens a project or an interest.'),
  };
};

const canali = [
  { nome: 'GitHub', testo: 'Lorenzo-Zuin', href: 'https://github.com/Lorenzo-Zuin' },
  { nome: 'LinkedIn', testo: 'lorenzo-zuin', href: 'https://www.linkedin.com/in/lorenzo-zuin/' },
  { nome: 'Email', testo: '', href: '' }, // es. testo 'nome@dominio.it', href 'mailto:nome@dominio.it'
];

export const contatti = canali.filter((c) => c.href);
