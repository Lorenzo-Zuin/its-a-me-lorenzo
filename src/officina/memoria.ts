/** Ciò che la scrivania ricorda fra una visita e l'altra. Resta nel browser. Se la memoria è bloccata, vale solo per questa visita. */
const qui = new Map<string, unknown>();
export const memoria = {
  leggi<T>(nome: string, altrimenti: T): T { if (qui.has(nome)) return qui.get(nome) as T; try { const x = localStorage.getItem(`scrivania.${nome}`); if (x !== null) return JSON.parse(x) as T; } catch { /* memoria bloccata o illeggibile */ } return altrimenti; },
  scrivi(nome: string, x: unknown) { qui.set(nome, x); try { localStorage.setItem(`scrivania.${nome}`, JSON.stringify(x)); } catch { /* resta in `qui` */ } },
};
