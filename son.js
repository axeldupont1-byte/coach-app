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
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
  }
  // un souffle filtré qui glisse ; très court, il devient un clic
  function air(at, dur, f, f2, vol, q = 1.2) {
    const t = ac.currentTime + at, n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; fl.type = 'bandpass'; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t);
  }
  const L = [0, 1, 2, 3, 4]; // les cinq lettres de COACH
  const bois = (f, at, vol, d = .11) => { note(f, f, at, d, vol); note(f * 3.9, f * 3.9, at, .03, vol * .35); };
  const clic = (at, f, vol) => air(at, .018, f, f * .8, vol, 4);
  const cloche = (f, at, v0, d = .5) => { const vol = v0 * 1.7; note(f, f, at, d, vol); note(f * 2.76, f * 2.76, at, d * .5, vol * .3); note(f * 5.4, f * 5.4, at, d * .22, vol * .12); };
  const bip = (f, at, vol, d = .05) => note(f, f, at, d, vol, 'square');
  // Chaque style répond aux mêmes gestes.
  const PACKS = {
    doux: {nom: 'Doux', desc: 'rond et discret',
      intro() { L.forEach(i => { const f = 220 * [1, 1.125, 1.25, 1.5, 2][i]; note(f, f, .04 + i * .045, .16, .16, 'triangle'); }); note(110, 55, .25, .5, .4); air(.7, .36, 500, 4200, .22); },
      tap() { note(520, 380, 0, .07, .16); }, tab() { note(300, 200, 0, .09, .22); note(900, 700, 0, .03, .05); },
      open() { note(392, 392, 0, .12, .14, 'triangle'); note(587, 587, .05, .16, .12, 'triangle'); }, close() { note(440, 294, 0, .11, .12, 'triangle'); },
      check() { note(660, 660, 0, .09, .14); note(990, 990, .07, .18, .14); }, uncheck() { note(440, 330, 0, .09, .12); },
      tick() { note(1200, 900, 0, .025, .07); }, sent() { [523, 659, 784, 1047].forEach((f, i) => note(f, f, i * .07, .22, .14, 'triangle')); }},
    bois: {nom: 'Bois', desc: 'comme des lames de marimba',
      intro() { [262, 330, 392, 440, 523].forEach((f, i) => bois(f, .04 + i * .065, .3, .18)); bois(131, .74, .45, .4); bois(523, .74, .2, .3); },
      tap() { bois(440, 0, .26); }, tab() { bois(294, 0, .32); }, open() { bois(349, 0, .22); bois(523, .07, .22); }, close() { bois(523, 0, .2); bois(349, .07, .2); },
      check() { bois(523, 0, .24); bois(784, .08, .26, .2); }, uncheck() { bois(262, 0, .22); }, tick() { bois(880, 0, .1, .04); },
      sent() { [392, 523, 659, 784].forEach((f, i) => bois(f, i * .08, .26, .24)); }},
    clic: {nom: 'Mécanique', desc: 'clics nets de chronomètre',
      intro() { L.forEach(i => { clic(.04 + i * .065, 2600 + i * 250, .9); note(160, 90, .04 + i * .065, .04, .25); }); note(95, 45, .76, .25, .5); clic(.76, 1500, 1); },
      tap() { clic(0, 3200, .7); }, tab() { clic(0, 1800, .9); note(180, 90, 0, .035, .25); }, open() { clic(0, 2400, .7); clic(.055, 3800, .7); }, close() { clic(0, 3800, .6); clic(.055, 2000, .7); },
      check() { clic(0, 2200, .9); clic(.07, 4200, .9); }, uncheck() { clic(0, 1500, .7); }, tick() { clic(0, 5000, .35); },
      sent() { [0, 1, 2].forEach(i => clic(i * .06, 2400 + i * 900, .9)); note(120, 60, .2, .12, .35); }},
    cloche: {nom: 'Sommet', desc: 'petites cloches claires',
      intro() { cloche(392, .05, .16); cloche(587, .2, .14); cloche(784, .36, .14, .9); air(.7, .36, 900, 5000, .08); },
      tap() { cloche(1047, 0, .09, .16); }, tab() { cloche(659, 0, .13, .25); }, open() { cloche(784, 0, .1, .3); cloche(1175, .08, .08, .35); }, close() { cloche(784, 0, .08, .22); cloche(523, .07, .09, .25); },
      check() { cloche(988, 0, .1, .2); cloche(1319, .09, .11, .45); }, uncheck() { cloche(659, 0, .08, .2); }, tick() { cloche(1760, 0, .04, .07); },
      sent() { [523, 784, 1047].forEach((f, i) => cloche(f, i * .11, .13, .7)); }},
    montre: {nom: 'Montre', desc: 'bips de montre de sport',
      intro() { [0, 1, 2].forEach(i => bip(880, .06 + i * .17, .22, .08)); bip(1760, .62, .26, .3); },
      tap() { bip(1500, 0, .12, .025); }, tab() { bip(1000, 0, .15, .04); }, open() { bip(1200, 0, .13); bip(1800, .06, .13); }, close() { bip(1800, 0, .11); bip(1200, .06, .11); },
      check() { bip(1400, 0, .15); bip(2100, .08, .15, .09); }, uncheck() { bip(900, 0, .13); }, tick() { bip(2400, 0, .07, .012); },
      sent() { [1000, 1300, 1600].forEach((f, i) => bip(f, i * .09, .15, .06)); bip(2100, .3, .18, .2); }},
  };
  const pack = () => PACKS[localStorage.getItem('sonPack')] ? localStorage.getItem('sonPack') : 'doux';
  function play(name, p) {
    if (!on() || !ctx() || ac.state !== 'running') return;
    if (name === 'tick' && performance.now() - last < 60) return;
    last = performance.now();
    try { PACKS[p || pack()][name](); } catch (e) {}
  }
  // Le navigateur n'autorise le son qu'après un geste : on le réveille au premier toucher.
  const wake = () => { if (on() && ctx() && ac.state !== 'running') ac.resume().catch(() => {}); };
  ['pointerdown', 'touchend', 'keydown'].forEach(t => window.addEventListener(t, wake, {capture: true, passive: true}));
  // Quel son pour quel élément (écouté avant que l'app ne redessine l'écran).
  window.addEventListener('click', e => {
    const t = e.target; if (!t.closest) return;
    const hit = s => t.closest(s);
    let n = null;
    if (hit('[data-act=son],[data-act=sonpack],[data-ecoute]') || hit('.splash')) return;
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
    play, wake, on, pack,
    packs: () => Object.entries(PACKS).map(([id, p]) => ({id, nom: p.nom, desc: p.desc})),
    // écoute d'un son précis d'un style, même si le navigateur dort encore
    ecoute(name, p) { if (!ctx()) return; ac.resume().then(() => { try { PACKS[p][name](); } catch (e) {} }).catch(() => {}); },
    choose(p) { localStorage.setItem('sonPack', p); if (!on()) localStorage.setItem('son', '1'); this.ecoute('sent', p); },
    ready: () => ac?.state === 'running',
    toggle() { localStorage.setItem('son', on() ? '0' : '1'); if (on()) { wake(); (ac?.resume() || Promise.resolve()).then(() => play('check')); } return on(); },
    // à l'ouverture : joue si le navigateur le permet déjà, sinon reste silencieux
    intro() { if (!on() || !ctx()) return; if (ac.state === 'running') return play('intro'); ac.resume().then(() => { if (document.querySelector('.splash:not(.out)')) play('intro'); }).catch(() => {}); },
  };
})();
