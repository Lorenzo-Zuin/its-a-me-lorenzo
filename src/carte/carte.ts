import { giochi, progetti, repositoryPlugin } from '@/data/progetti';
import { dice, lingua } from '@/testi/lingua';

export type Id = 'bucklet' | 'seasick' | 'docs' | 'zenit' | 'napkin' | 'ocio' | 'plugin';

/** Quale lamina ha ogni carta (lamine.css): ognuna riprende quella di un gioco vero. */
const lamine: Record<Id, string> = { bucklet: 'cosmo', seasick: 'onde', docs: 'piena', zenit: 'oro', napkin: 'fredda', ocio: 'incisa', plugin: 'segreta' };

/** Che cos'è ogni progetto: lo dice la parola che cambia nell'apertura. */
export type Genere = 'app' | 'sito' | 'gioco' | 'plugin';
const generi: Record<Id, Genere> = { bucklet: 'app', seasick: 'gioco', docs: 'app', zenit: 'sito', napkin: 'app', ocio: 'gioco', plugin: 'plugin' };

/** Le sette carte, nell'ordine del ventaglio. Gli id corrispondono ai file in public/carte e alle sezioni della pagina. */
export interface CartaDati {
  id: Id; nome: string; tipo: string; genere: Genere; lamina: string;
  /** la stampa del davanti e quella del dietro: trasparenti dove si vede la lamina; `piccola` è la carta finita, per la mano */
  fronte: string; retro: string; piccola: string;
  /** il soggetto, staccato dal fondo: è uguale nelle due lingue, e ZENIT Lab non ce l'ha */
  figura?: string;
  /** quello che si legge sul retro: nell'immagine è disegnato, qui è per chi usa la voce */
  dati: [voce: string, valore: string][];
  link: { testo: string; href: string };
}

export const carte = (l?: string): CartaDati[] => {
  const t = dice(l), p = progetti(l), g = giochi(l), c = lingua(l) === 'en' ? '/carte/en' : '/carte';
  const cosa = t('Che cos’è', 'What it is'), oggi = t('Oggi', 'Today'), gioca = t('Si gioca', 'Played');
  const una = (id: Id, nome: string, tipo: string, link: CartaDati['link'], dati: CartaDati['dati']): CartaDati => ({ id, nome, tipo, link, dati, genere: generi[id], lamina: lamine[id], fronte: `${c}/${id}`, retro: `${c}/${id}-retro.webp`, piccola: `${c}/${id}-piccola.webp`, figura: id === 'zenit' ? undefined : `/carte/${id}-figura` });
  return [
    una('bucklet', 'Bucklet', t('App Android', 'Android app'), p.bucklet.link, [
      [cosa, t('App per le spese di casa, di coppia e tra amici', 'An app for what you spend at home and with friends')], [t('Fatta con', 'Built with'), 'TypeScript, Expo, Supabase'],
      [t('Iniziata', 'Started'), t('Settembre 2026', 'September 2026')], [oggi, t('In prova chiusa su Android', 'In closed testing on Android')]]),
    una('seasick', g.seasick.nome, t('Gioco online', 'Online game'), g.seasick, [
      [cosa, t('Battaglia navale in 3D', 'A naval battle in 3D')], [gioca, t('Online, in due o in tre', 'Online, by two or three')],
      [t('Contro', 'Against'), t('Amici, sconosciuti o bot', 'Friends, strangers or bots')], [oggi, t('Online, nel browser', 'Online, in the browser')]]),
    una('docs', 'Docs Review', t('App web', 'Web app'), p.docs.link, [
      [cosa, t('App web per annotare documenti', 'A web app for marking up documents')], [t('Fatta con', 'Built with'), 'TypeScript, React, Cloudflare'],
      [t('Iniziata', 'Started'), t('Novembre 2026', 'November 2026')], [oggi, t('Online, senza account', 'Online, no account needed')]]),
    una('zenit', 'ZENIT Lab', t('Sito vetrina', 'Showcase site'), p.zenit.link, [
      [cosa, t('Il sito di ZENIT Lab, a Mestre', 'The website of ZENIT Lab in Mestre')], [t('Fatto con', 'Built with'), t('HTML e CSS, nessun framework', 'HTML and CSS, no framework')],
      [t('Iniziato', 'Started'), t('Luglio 2026', 'July 2026')], [oggi, 'Online']]),
    una('napkin', 'Napkin', t('App web', 'Web app'), p.napkin.link, [
      [cosa, t('App web per decidere che cosa ordinare', 'A web app for deciding what to order')], [t('Il menu arriva da', 'The menu comes from'), t('Una foto, un PDF o un link', 'A photo, a PDF or a link')],
      [t('Al tavolo', 'At the table'), t('Un elenco solo per tutti', 'One list for everyone')], [oggi, 'Online']]),
    una('ocio', g.ocio.nome, t('Gioco 3D', '3D game'), g.ocio, [
      [cosa, t('Gioco 3D nei canali veri di Venezia', 'A 3D game in the real canals of Venice')], [gioca, t('Di notte, in barchino', 'At night, in a small motorboat')],
      [t('Ci sono', 'It has'), t('Consegne a tempo, gare online, giro libero', 'Timed deliveries, online races, free roaming')], [oggi, 'Online']]),
    una('plugin', t('Plugin', 'Plugins'), t('Per Claude Code', 'For Claude Code'), repositoryPlugin(l), [
      [t('Che cosa sono', 'What they are'), t('Sei plugin per Claude Code', 'Six plugins for Claude Code')], [t('Fatti con', 'Built with'), t('Markdown e TypeScript', 'Markdown and TypeScript')],
      [t('Iniziati', 'Started'), t('Ottobre 2026', 'October 2026')], [oggi, t('Pubblici, licenza MIT', 'Public, MIT licence')]]),
  ];
};
export const carta = (id: Id, l?: string) => carte(l).find((c) => c.id === id)!;
