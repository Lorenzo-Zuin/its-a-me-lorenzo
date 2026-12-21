type Faccia = 'testa' | 'croce';

/** Testa o croce: si sceglie, si lancia, si tiene il conto delle volte indovinate di fila. */
export default function moneta(el: HTMLElement) {
  const disco = el.querySelector<HTMLElement>('[data-disco]')!, esito = el.querySelector<HTMLElement>('[data-esito-moneta]')!;
  const tasti = [...el.querySelectorAll<HTMLButtonElement>('[data-scelta]')];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let angolo = 0, fila = 0, lanci = 0, giusti = 0, inVolo = false;

  const lancia = async (scelta: Faccia) => {
    if (inVolo) return;
    inVolo = true;
    const esce: Faccia = crypto.getRandomValues(new Uint8Array(1))[0]! & 1 ? 'testa' : 'croce';
    const da = angolo;
    angolo = Math.ceil(angolo / 360) * 360 + 360 * 5 + (esce === 'croce' ? 180 : 0);
    if (!calmo) {
      const q = (p: number) => `rotateX(${da + (angolo - da) * p}deg)`;
      await disco.animate([
        { transform: `translateY(0) ${q(0)} scale(1)`, easing: 'cubic-bezier(.15,.7,.4,1)' },
        { transform: `translateY(-70px) ${q(0.52)} scale(1.22)`, easing: 'cubic-bezier(.6,0,.85,.4)', offset: 0.46 },
        { transform: `translateY(0) ${q(0.94)} scale(1)`, easing: 'ease-out', offset: 0.84 },
        { transform: `translateY(-7px) ${q(0.985)} scale(1.01)`, easing: 'ease-in', offset: 0.92 },
        { transform: `translateY(0) ${q(1)} scale(1)` },
      ], { duration: 1150 }).finished;
    }
    disco.style.transform = `rotateX(${angolo % 360}deg)`;
    angolo %= 360;
    lanci++;
    const preso = esce === scelta;
    if (preso) { fila++; giusti++; } else fila = 0;
    const nome = esce === 'testa' ? 'Testa' : 'Croce';
    esito.textContent = preso ? `${nome}, indovinato${fila > 1 ? `: ${fila} di fila` : ''}. ${giusti} su ${lanci}.` : `${nome}, sbagliato. ${giusti} su ${lanci}.`;
    inVolo = false;
  };
  for (const t of tasti) t.addEventListener('click', () => void lancia(t.dataset.scelta as Faccia));
}
