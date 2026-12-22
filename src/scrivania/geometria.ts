/**
 * La geometria della scrivania: un solo file gzip preparato da scripts/scrivania/esporta.py. Le posizioni sono a 16 bit,
 * vertici e indici sono scritti in differenze. Le coordinate delle immagini hanno l'origine in alto a sinistra.
 */
export type Terna = [number, number, number];
export interface Pezzo { nome: string; posizioni: Float32Array; uv: Float32Array; indici: Uint16Array; posto?: Terna; giro?: [number, number, number, number] }
export interface Modello { pezzi: Record<string, Pezzo>; scatole: Record<string, [Terna, Terna]> }
interface Testa { pezzi: { nome: string; vertici: number; indici: number; min: Terna; scala: Terna; posto?: Terna; giro?: Pezzo['giro'] }[]; scatole: Modello['scatole'] }

export async function leggi(indirizzo: string): Promise<Modello> {
  const r = await fetch(indirizzo);
  if (!r.ok || !r.body) throw new Error(`geometria: ${r.status}`);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const lunga = new DataView(b).getUint32(0, true), testa = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, lunga))) as Testa;
  const byte = new Uint8Array(b, 4 + lunga);
  let da = 0;
  const colonna = (n: number) => { const bassi = byte.subarray(da, da + n), alti = byte.subarray(da + n, da + 2 * n); da += 2 * n; return (i: number) => bassi[i]! | (alti[i]! << 8); };
  const pezzi: Modello['pezzi'] = {};
  for (const t of testa.pezzi) {
    const posizioni = new Float32Array(t.vertici * 3), uv = new Float32Array(t.vertici * 2), indici = new Uint16Array(t.indici);
    for (let c = 0; c < 5; c++) {
      const leggiUno = colonna(t.vertici);
      for (let i = 0, v = 0; i < t.vertici; i++) {
        v = (v + leggiUno(i)) & 65535;
        if (c < 3) posizioni[i * 3 + c] = t.min[c]! + (v / 65535) * t.scala[c]!;
        else uv[i * 2 + c - 3] = c === 3 ? v / 65535 : 1 - v / 65535;
      }
    }
    const leggiIndice = colonna(t.indici);
    for (let i = 0, alto = 0; i < t.indici; i++) { const x = alto - leggiIndice(i); indici[i] = x; if (x + 1 > alto) alto = x + 1; }
    pezzi[t.nome] = { nome: t.nome, posizioni, uv, indici, posto: t.posto, giro: t.giro };
  }
  return { pezzi, scatole: testa.scatole };
}
