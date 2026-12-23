/**
 * La geometria della scrivania: un solo file gzip preparato da scripts/scrivania/esporta.py. Le posizioni sono a 16 bit,
 * vertici e indici sono scritti in differenze. Le coordinate delle immagini hanno l'origine in alto a sinistra.
 */
export type Terna = [number, number, number];
export interface Pezzo { nome: string; posizioni: Float32Array; uv: Float32Array; indici: Uint16Array; posto?: Terna; giro?: [number, number, number, number] }
export interface Modello { pezzi: Record<string, Pezzo>; scatole: Record<string, [Terna, Terna]> }
interface Testa { pezzi: { nome: string; vertici: number; indici: number; min: Terna; scala: Terna; posto?: Terna; giro?: Pezzo['giro'] }[]; scatole: Modello['scatole'] }

/** I file di /scrivania/ hanno la loro versione nell'indirizzo: vedi astro.config.mjs. */
const completo = (u: string) => (u.startsWith('/scrivania/') ? `${u}?v=${__VERSIONE__}` : u);

/** Chiede un file. Se la linea cade un istante prova altre due volte: senza un solo file la scrivania non parte. */
export async function prendi(indirizzo: string): Promise<Response> {
  for (let volta = 0; ; volta++) {
    const r = await fetch(completo(indirizzo)).catch((e) => { if (volta > 1) throw e; return null; });
    if (r?.ok) return r;
    if (r && (r.status < 500 || volta > 1)) throw new Error(`${indirizzo}: ${r.status}`);
    await new Promise((ok) => setTimeout(ok, 350 * (volta + 1)));
  }
}

/**
 * Toglie da un pezzo i triangoli che stanno in quelle scatole e ne fa un pezzo a parte: così un oggetto fermo può accendersi da solo.
 * Con `sfera` prende solo quelli che stanno anche lì dentro.
 */
export function ritaglia(da: Pezzo, nome: string, scatole: [Terna, Terna][], sfera?: { centro: Terna; raggio: number }): Pezzo {
  const { posizioni: p, uv, indici } = da, E = 0.0015, in_ = new Uint8Array(p.length / 3), posto = new Map<number, number>(), restano: number[] = [], miei: number[] = [];
  for (let v = 0; v < in_.length; v++) in_[v] = scatole.some(([m, n]) => [0, 1, 2].every((k) => p[v * 3 + k]! > m[k]! - E && p[v * 3 + k]! < n[k]! + E)) && (!sfera || Math.hypot(...sfera.centro.map((c, k) => p[v * 3 + k]! - c)) < sfera.raggio) ? 1 : 0;
  for (let i = 0; i < indici.length; i += 3) {
    const t = [indici[i]!, indici[i + 1]!, indici[i + 2]!];
    if (t.every((v) => in_[v])) for (const v of t) { if (!posto.has(v)) posto.set(v, posto.size); miei.push(posto.get(v)!); } else restano.push(...t);
  }
  const pos = new Float32Array(posto.size * 3), u = new Float32Array(posto.size * 2);
  for (const [v, n] of posto) { pos.set(p.subarray(v * 3, v * 3 + 3), n * 3); u.set(uv.subarray(v * 2, v * 2 + 2), n * 2); }
  da.indici = new Uint16Array(restano);
  return { nome, posizioni: pos, uv: u, indici: new Uint16Array(miei) };
}

export async function leggi(indirizzo: string): Promise<Modello> {
  const r = await prendi(indirizzo);
  if (!r.body) throw new Error('geometria: vuota');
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
