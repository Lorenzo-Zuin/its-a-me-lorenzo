/**
 * Prepara public/scrivania/stelle.json: le stelle visibili da Venezia e le linee delle costellazioni.
 * uso: npm pack d3-celestial, estrarlo, poi: node scripts/cielo.mjs <cartella>/package/data
 * I dati sono di d3-celestial (licenza BSD-3, Olaf Frohn), che li prende dal catalogo Hipparcos.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const da = process.argv[2], leggi = async (f) => JSON.parse(await readFile(join(da, f), 'utf8')).features;
const SUD = -44, LIMITE = 5.3; // a Venezia, 45,4 gradi nord, più a sud di così niente sorge
const ITALIANO = { And: 'Andromeda', Aqr: 'Acquario', Aql: 'Aquila', Ari: 'Ariete', Aur: 'Auriga', Boo: 'Boote', Cam: 'Giraffa', Cnc: 'Cancro', CVn: 'Cani da Caccia', CMa: 'Cane Maggiore', CMi: 'Cane Minore', Cap: 'Capricorno', Cas: 'Cassiopea', Cep: 'Cefeo', Cet: 'Balena', Com: 'Chioma di Berenice', CrB: 'Corona Boreale', Crv: 'Corvo', Crt: 'Coppa', Cyg: 'Cigno', Del: 'Delfino', Dra: 'Dragone', Equ: 'Cavallino', Eri: 'Eridano', Gem: 'Gemelli', Her: 'Ercole', Hya: 'Idra', Lac: 'Lucertola', Leo: 'Leone', LMi: 'Leone Minore', Lep: 'Lepre', Lib: 'Bilancia', Lyn: 'Lince', Lyr: 'Lira', Mon: 'Unicorno', Oph: 'Ofiuco', Ori: 'Orione', Peg: 'Pegaso', Per: 'Perseo', Psc: 'Pesci', PsA: 'Pesce Australe', Pup: 'Poppa', Sge: 'Freccia', Sgr: 'Sagittario', Sco: 'Scorpione', Sct: 'Scudo', Ser: 'Serpente', Sex: 'Sestante', Tau: 'Toro', Tri: 'Triangolo', UMa: 'Orsa Maggiore', UMi: 'Orsa Minore', Vir: 'Vergine', Vul: 'Volpetta' };

const gradi = ([ar, dec]) => [Math.round(((ar + 360) % 360) * 100), Math.round(dec * 100)];
const stelle = (await leggi('stars.6.json')).filter((s) => s.properties.mag <= LIMITE && s.geometry.coordinates[1] > SUD).sort((a, b) => a.properties.mag - b.properties.mag)
  .flatMap((s) => [...gradi(s.geometry.coordinates), Math.round(s.properties.mag * 100), Math.round(Number(s.properties.bv || 0.5) * 100)]);
const nomi = new Map((await leggi('constellations.json')).map((c) => [c.id, c.properties])), viste = new Map();
for (const c of await leggi('constellations.lines.json')) {
  if (!ITALIANO[c.id]) continue; const linee = c.geometry.coordinates.map((l) => l.flatMap(gradi));
  const gia = viste.get(c.id); if (gia) gia.linee.push(...linee); else viste.set(c.id, { nomi: [ITALIANO[c.id], nomi.get(c.id).la.replace(/\s/g, ' ').replace('Maior', 'Major')], linee });
}
const f = resolve(import.meta.dirname, '../public/scrivania/stelle.json'), testo = JSON.stringify({ stelle, costellazioni: [...viste.values()] });
await writeFile(f, testo); console.log(`${stelle.length / 4} stelle, ${viste.size} costellazioni, ${(testo.length / 1024).toFixed(0)} kB`);
