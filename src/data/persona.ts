/**
 * I dati personali che il sito mostra. Un canale compare in pagina solo se ha un indirizzo:
 * per aggiungere l'email è sufficiente scrivere l'indirizzo qui sotto.
 */
export const persona = {
  nome: 'Lorenzo Zuin',
  mestiere: 'Software engineer',
  luogo: 'Venezia',
  descrizione: 'Lorenzo Zuin, software engineer a Venezia. App, siti e strumenti, uno per carta.',
};

const canali = [
  { nome: 'GitHub', testo: 'Lorenzo-Zuin', href: 'https://github.com/Lorenzo-Zuin' },
  { nome: 'LinkedIn', testo: 'lorenzo-zuin', href: 'https://www.linkedin.com/in/lorenzo-zuin/' },
  { nome: 'Email', testo: '', href: '' }, // es. testo 'nome@dominio.it', href 'mailto:nome@dominio.it'
];

export const contatti = canali.filter((c) => c.href);
