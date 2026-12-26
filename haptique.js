'use strict';
/* iPhone : une vibration quand on touche un élément.
   iOS n'a pas navigator.vibrate et, depuis iOS 26.5, seul un vrai doigt sur un interrupteur vibre :
   on pose donc sur chaque élément tactile une étiquette invisible reliée à un interrupteur caché.
   (Une étiquette, et pas l'interrupteur lui-même, pour que la page puisse toujours défiler.) */
(() => {
  if (!IPHONE) return;
  const SEL = 'button,[data-x],[data-v],[data-act],[data-ev],[data-day],[data-wk],[data-week],[data-r],[data-lib],[data-lieu],[data-gym],.splash';
  const DEDANS = 'button,a,input,select,textarea,summary,[data-x],[data-v],[data-act],[data-ev],[data-day],[data-gym]';
  function pose(el) {
    if (!(el instanceof HTMLElement) || el.querySelector(':scope > label[data-hap]')) return;
    if (el.matches('a,input,select,textarea,summary,label') || el.closest('a,label')) return;
    if (el.type === 'submit' && el.form) return;
    if (el.querySelector(DEDANS)) return; // un bloc qui contient d'autres boutons : on ne les recouvre pas
    const l = document.createElement('label'), i = document.createElement('input');
    l.dataset.hap = ''; i.type = 'checkbox'; i.setAttribute('switch', ''); i.dataset.hap = ''; i.setAttribute('aria-hidden', 'true');
    i.addEventListener('click', e => e.stopPropagation()); // sinon l'action partirait deux fois
    l.append(i);
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.append(l);
  }
  let prevu = false;
  const passe = () => { prevu = false; document.querySelectorAll(SEL).forEach(pose); };
  const plus = () => { if (!prevu) { prevu = true; requestAnimationFrame(passe); } };
  new MutationObserver(plus).observe(document.body, {childList: true, subtree: true});
  plus();
})();
