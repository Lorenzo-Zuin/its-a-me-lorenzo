/**
 * Il documento che Docs Review apre sul tablet della scrivania, già annotato con quattro segni.
 * Il collegamento contiene tutto il documento, nella forma dei collegamenti lunghi di Docs Review (`#s=`): JSON compresso in
 * base64url. Si calcola quando si costruisce il sito.
 */
import { deflateRawSync } from 'node:zlib';

const righe = ['Il caffè con la moka', 'Si riempie la caldaia fino alla valvola.', 'Il caffè va pressato bene, con forza.', 'La fiamma è bassa e il coperchio resta aperto.', 'La moka si lava sempre con il detersivo.'];
/** I quattro segni. `riga` conta dal titolo, che è la prima. */
const segni = [
  { riga: 2, testo: righe[1]!, segno: 'approve' },
  { riga: 3, testo: 'con forza', segno: 'disagree' },
  { riga: 4, testo: 'bassa', segno: 'important' },
  { riga: 5, testo: righe[4]!, segno: 'cut' },
];

const SLUG = 'il-caffe-con-la-moka', DATA = '2026-12-01T09:00:00.000Z';
const annotazioni = segni.map((s, i) => {
  const prima = righe.slice(0, s.riga - 1).join(''), riga = righe[s.riga - 1]!, da = riga.indexOf(s.testo), linea = 1 + (s.riga - 1) * 2;
  return { id: i + 1, reactions: [s.segno], color: 1, quote: s.testo, contextBefore: riga.slice(0, da), contextAfter: riga.slice(da + s.testo.length), textOffset: prima.length + da, lineStart: linea, lineEnd: linea, body: '', createdAt: DATA, updatedAt: DATA };
});
const sessione = {
  id: 'scrivania-moka', slug: SLUG, title: righe[0], activeFile: 1, updatedAt: DATA,
  files: [{ id: 1, slug: 'moka', activeVersion: 1, versions: [{ number: 1, doc: { name: 'moka.md', source: `# ${righe.join('\n\n')}\n`, loadedAt: DATA }, annotations: annotazioni }] }],
};
export const collegamento = `#s=${deflateRawSync(JSON.stringify({ app: 'simple-docs-review', format: 1, session: sessione }), { level: 9 }).toString('base64url')}`;
/** Dopo la prima volta il documento è già nel browser: si apre da qui, senza importarlo di nuovo. */
export const ritorno = `#/${SLUG}`;
