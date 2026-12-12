// Windrose-Oberfläche: Knopf neben dem Nordpfeil, Auswahl der 16 Himmelsrichtungen als Fenster in der Bildschirmmitte.
// Ein Klick auf eine Richtung ruft `onPick(grad)` auf und schließt die Rose (auch Escape, Klick daneben, ×).
import { DIRS } from './windrose.js';

const R = 110, S = 276; // Ring-Radius und Kantenlänge des Fensters in px

const ICON = '<svg viewBox="0 0 40 40" width="26" height="26" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><circle cx="20" cy="20" r="14"/><path d="M20 4l3.2 12.8L36 20l-12.8 3.2L20 36l-3.2-12.8L4 20l12.8-3.2z" fill="var(--accent)" stroke="none"/><path d="M20 4l3.2 12.8L36 20l-12.8 3.2L20 36l-3.2-12.8L4 20l12.8-3.2z"/></g></svg>';

/** @param {{host:HTMLElement, t:(k:string)=>string, onPick:(deg:number)=>void}} o */
export function createWindrose({ host, t, onPick }) {
  const btn = document.createElement('button');
  btn.className = 'rose card'; btn.type = 'button'; btn.innerHTML = ICON;
  btn.setAttribute('aria-label', t('rose.title')); btn.title = t('rose.title');
  btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');

  const pop = document.createElement('div');
  pop.className = 'rosepop card'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', t('rose.title'));
  const scrim = document.createElement('div'); scrim.className = 'rosescrim'; scrim.hidden = true;
  pop.innerHTML = `<svg class="rosebg" viewBox="0 0 ${S} ${S}" aria-hidden="true"><circle cx="${S / 2}" cy="${S / 2}" r="${R - 24}" fill="none" stroke="var(--line)"/><circle cx="${S / 2}" cy="${S / 2}" r="${R - 54}" fill="none" stroke="var(--line)" stroke-dasharray="2 4"/><path d="M${S / 2} ${S / 2 - R + 26}l9 ${R - 52}-9 ${R - 52}-9-${R - 52}z" fill="var(--accent)" opacity=".18"/></svg><p class="rosehint">${t('rose.hint')}</p>`;
  for (const d of DIRS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `rd rd-${d.rank}`;
    b.textContent = t(`rose.${d.id}`); b.setAttribute('aria-label', t('rose.view').replace('{d}', t(`rosef.${d.id}`)));
    const a = (d.deg * Math.PI) / 180;
    b.style.left = `${S / 2 + R * Math.sin(a)}px`; b.style.top = `${S / 2 - R * Math.cos(a)}px`;
    b.addEventListener('click', () => { close(); onPick(d.deg); });
    pop.appendChild(b);
  }
  host.append(btn, scrim, pop);

  function open() { pop.hidden = scrim.hidden = false; btn.setAttribute('aria-expanded', 'true'); pop.querySelector('.rd-main')?.focus({ preventScroll: true }); }
  function close() { if (pop.hidden) return; pop.hidden = scrim.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  btn.addEventListener('click', () => (pop.hidden ? open() : close()));
  scrim.addEventListener('pointerdown', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
  return { button: btn, close };
}
