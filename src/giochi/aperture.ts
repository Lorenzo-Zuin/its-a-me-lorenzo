/** Schede con i loro testi, clic e frecce: le parti di «Chi sono», che girano la pagina del taccuino, e gli ingredienti del ramen. */
export default function aperture(el: HTMLElement) {
  const schede = [...el.querySelectorAll<HTMLButtonElement>('[role=tab]')], parti = schede.map((s) => document.getElementById(s.getAttribute('aria-controls')!)!);
  const scegli = (n: number) => { schede.forEach((s, i) => { s.setAttribute('aria-selected', String(i === n)); s.tabIndex = i === n ? 0 : -1; parti[i]!.classList.toggle('su', i === n); }); el.style.setProperty('--quale', String(n)); };
  schede.forEach((s, i) => {
    s.addEventListener('click', () => scegli(i));
    s.addEventListener('keydown', (e) => {
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!passo) return;
      e.preventDefault(); const n = schede[(i + passo + schede.length) % schede.length]!; n.focus(); n.click();
    });
  });
}
