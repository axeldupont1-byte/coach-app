'use strict';
/* Sons de l'app : fabriqués par le téléphone (Web Audio), aucun fichier à télécharger.
   iPhone : rien ne sort avant le premier toucher, ni en mode silencieux. */
const SON = (() => {
  let ac = null, out = null, last = 0;
  const on = () => localStorage.getItem('son') !== '0';
  function ctx() {
    if (ac) return ac;
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    try {
      ac = new A(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
      if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // ne coupe pas la musique
    } catch (e) { ac = null; }
    return ac;
  }
  // une note : fréquence de départ et d'arrivée, début, durée, volume
  function note(f, f2, at, dur, vol, type = 'sine') {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
  }
  // un souffle filtré qui glisse, pour le balayage
  function air(at, dur, f, f2, vol) {
    const t = ac.currentTime + at, n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; q.type = 'bandpass'; q.Q.value = 1.2; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.value = vol;
    s.connect(q); q.connect(g); g.connect(out); s.start(t);
  }
  const SONS = {
    intro() { [0, 1, 2, 3, 4].forEach(i => note(220 * [1, 1.125, 1.25, 1.5, 2][i], 220 * [1, 1.125, 1.25, 1.5, 2][i], .04 + i * .045, .16, .16, 'triangle')); note(110, 55, .25, .5, .4); air(.7, .36, 500, 4200, .22); },
    tap() { note(520, 380, 0, .07, .16); },
    tab() { note(300, 200, 0, .09, .22); note(900, 700, 0, .03, .05); },
    open() { note(392, 392, 0, .12, .14, 'triangle'); note(587, 587, .05, .16, .12, 'triangle'); },
    close() { note(440, 294, 0, .11, .12, 'triangle'); },
    check() { note(660, 660, 0, .09, .14); note(990, 990, .07, .18, .14); },
    uncheck() { note(440, 330, 0, .09, .12); },
    tick() { note(1200, 900, 0, .025, .07); },
    sent() { [523, 659, 784, 1047].forEach((f, i) => note(f, f, i * .07, .22, .14, 'triangle')); },
  };
  function play(name) {
    if (!on() || !ctx()) return;
    if (ac.state !== 'running') return;
    if (name === 'tick' && performance.now() - last < 60) return;
    last = performance.now();
    try { SONS[name](); } catch (e) {}
  }
  // Le navigateur n'autorise le son qu'après un geste : on le réveille au premier toucher.
  const wake = () => { if (on() && ctx() && ac.state !== 'running') ac.resume().catch(() => {}); };
  ['pointerdown', 'touchend', 'keydown'].forEach(t => window.addEventListener(t, wake, {capture: true, passive: true}));
  // Quel son pour quel élément (écouté avant que l'app ne redessine l'écran).
  window.addEventListener('click', e => {
    const t = e.target; if (!t.closest) return;
    const hit = s => t.closest(s);
    let n = null;
    if (hit('[data-act=son]') || hit('.splash')) return;
    if (hit('nav button')) n = 'tab';
    else if (hit('[data-act=back]') || t.id === 'sheet') n = 'close';
    else if (hit('[data-gym],[data-x=rchk]')) n = hit('.ex.on') ? 'uncheck' : 'check';
    else if (hit('[data-x=stat],[data-act],[data-ev],[data-x=race],[data-x=recap],[data-x^=chat],#talk,#gear')) n = 'open';
    else if (hit('button,summary,select,[data-day],[data-week],[data-r],[data-lib],[data-lieu]')) n = 'tap';
    if (!n) return;
    if (ac && ac.state !== 'running') ac.resume().then(() => play(n)).catch(() => {});
    else { wake(); play(n); }
  }, true);
  return {
    play, wake, on,
    ready: () => ac?.state === 'running',
    toggle() { localStorage.setItem('son', on() ? '0' : '1'); if (on()) { wake(); (ac?.resume() || Promise.resolve()).then(() => play('check')); } return on(); },
    // à l'ouverture : joue si le navigateur le permet déjà, sinon reste silencieux
    intro() { if (!on() || !ctx()) return; if (ac.state === 'running') return play('intro'); ac.resume().then(() => { if (document.querySelector('.splash:not(.out)')) play('intro'); }).catch(() => {}); },
  };
})();
