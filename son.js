'use strict';
/* Sons de l'app : fabriqués par le téléphone (Web Audio), aucun fichier à télécharger.
   iPhone : rien ne sort avant le premier toucher, ni en mode silencieux. */
// sur iPhone : le son seulement à l'intro, la vibration remplace les sons au toucher
const IPHONE = /iPhone|iPod/.test(navigator.userAgent);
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
  // ---------- Bruits de sport, fabriqués à partir de notes et de souffle ----------
  const alea = (a, b) => a + Math.random() * (b - a);
  // une foulée sur le chemin : le choc du pied puis les graviers
  const pas = (at, vol = 1) => { note(170, 70, at, .06, .3 * vol); air(at, .05, 1600, 900, .9 * vol, .9); for (let k = 0; k < 4; k++) air(at + alea(.008, .06), .012, alea(2500, 6000), 2500, alea(.25, .6) * vol, 3); };
  const souffle = (at, vol, d = .3) => air(at, d, 700, 1800, vol, .7);
  // sifflet à roulette : deux notes proches qui battent
  const sifflet = (at, d, vol) => { note(2900, 2900, at, d, vol); note(2935, 2935, at, d, vol); air(at, d, 2900, 2900, vol * 1.6, 8); };
  const bip = (f, at, d, vol) => { note(f, f, at, d, vol, 'triangle'); note(f * 2, f * 2, at, d, vol * .25); };
  // cloche de supporter au bord du sentier : métal qui sonne faux, exprès
  const sonnaille = (at, vol, d = .18) => { note(562, 560, at, d, vol * .6, 'square'); note(845, 842, at, d * .8, vol * .4, 'square'); note(1480, 1476, at, d * .4, vol * .25); air(at, .012, 3000, 2500, vol * 1.5, 2); };
  const foule = (at, d, vol) => { air(at, d, 600, 1100, vol, .6); air(at + .05, d * .8, 1500, 2300, vol * .5, .8); for (let k = 0; k < d * 22; k++) air(at + alea(0, d * .9), .014, alea(1200, 2600), 1200, vol * alea(.5, 1.4), 2); };
  // piste : foulée en pointes, coup de pistolet, cloche du dernier tour
  const pointe = (at, vol = 1) => { note(210, 90, at, .05, .28 * vol); air(at, .025, 1300, 800, 1.2 * vol, 1); air(at + .004, .008, 5200, 4500, .7 * vol, 4); };
  const pistolet = (at, vol) => { air(at, .07, 1800, 600, vol, .5); note(220, 60, at, .12, vol * .25); air(at + .11, .18, 900, 500, vol * .2, .8); };
  const tour = (at, vol, d = .4) => { [1, 2.0, 2.96, 4.2].forEach((m, k) => note(880 * m, 878 * m, at, d / (k * .7 + 1), vol / (k + 1))); };
  // fermeture éclair : une file de petites dents, d'abord lentes puis serrées ; « monte » = on remonte la veste
  function zip(at, d, vol, monte = true) {
    const sr = ac.sampleRate, n = Math.ceil(sr * (d + .02)), b = ac.createBuffer(1, n, sr), x = b.getChannelData(0);
    for (let t = 0; t < d;) {
      const p = t / d, vite = Math.sin(Math.PI * (.12 + .76 * p)), f = vol * (.55 + .45 * vite) * alea(.6, 1);
      const i0 = Math.floor(t * sr), len = Math.floor(sr * .0028);
      for (let i = 0; i < len && i0 + i < n; i++) x[i0 + i] += (Math.random() * 2 - 1) * Math.exp(-i / (len * .22)) * f;
      t += 1 / (70 + 230 * vite * (monte ? .5 + p * .7 : 1.2 - p * .7)) * alea(.85, 1.15);
    }
    const t0 = ac.currentTime + at, src = ac.createBufferSource(), fl = ac.createBiquadFilter();
    src.buffer = b; fl.type = 'bandpass'; fl.Q.value = 1.1;
    fl.frequency.setValueAtTime(monte ? 1800 : 5200, t0); fl.frequency.exponentialRampToValueAtTime(monte ? 5600 : 1600, t0 + d);
    src.connect(fl); fl.connect(out); src.start(t0);
    air(at, d, monte ? 900 : 2200, monte ? 2400 : 800, vol * .12, .8); // le frottement du tissu
  }
  const tirette = (at, vol) => { note(3900, 3850, at, .05, vol); note(6100, 6000, at, .03, vol * .5); };
  const pression = (at, vol) => { air(at, .012, 2200, 1800, vol * 5, 1.5); note(320, 120, at, .05, vol * 1.6); };
  const coeur = (at, vol) => { note(150, 70, at, .11, vol, 'triangle'); note(175, 80, at + .14, .09, vol * .75, 'triangle'); };
  // Chaque ambiance répond aux mêmes gestes.
  const PACKS = {
    doux: {nom: 'De base', desc: 'les premiers sons, ronds et discrets',
      intro() { [0, 1, 2, 3, 4].forEach(i => { const f = 220 * [1, 1.125, 1.25, 1.5, 2][i]; note(f, f, .04 + i * .045, .16, .16, 'triangle'); }); note(110, 55, .25, .5, .4); air(.7, .36, 500, 4200, .22); },
      tap() { note(520, 380, 0, .07, .16); }, tab() { note(300, 200, 0, .09, .22); note(900, 700, 0, .03, .05); },
      open() { note(392, 392, 0, .12, .14, 'triangle'); note(587, 587, .05, .16, .12, 'triangle'); }, close() { note(440, 294, 0, .11, .12, 'triangle'); },
      check() { note(660, 660, 0, .09, .14); note(990, 990, .07, .18, .14); }, uncheck() { note(440, 330, 0, .09, .12); },
      tick() { note(1200, 900, 0, .025, .07); }, sent() { [523, 659, 784, 1047].forEach((f, i) => note(f, f, i * .07, .22, .14, 'triangle')); }},
    sentier: {nom: 'Foulées', desc: 'tes pas sur les graviers d’un sentier',
      intro() { [0, .17, .32, .45, .57].forEach((t, i) => pas(.03 + t, .5 + i * .13)); souffle(.68, .45, .45); },
      tap() { pas(0, .5); }, tab() { pas(0, .85); }, open() { pas(0, .5); pas(.09, .75); }, close() { pas(0, .7); pas(.09, .4); },
      check() { pas(0, .6); bip(1320, .08, .12, .1); }, uncheck() { pas(0, .4); }, tick() { pas(0, .25); },
      sent() { [0, .1, .19, .27].forEach(t => pas(t, .8)); sonnaille(.36, .14); foule(.4, .7, .22); }},
    depart: {nom: 'Chrono', desc: 'compte à rebours, boutons de montre et sifflet',
      intro() { [0, .2, .4].forEach(t => bip(660, .04 + t, .09, .2)); bip(1320, .66, .42, .24); bip(990, .66, .42, .12); },
      tap() { air(0, .014, 3400, 3000, .9, 4); }, tab() { air(0, .014, 2600, 2200, 1, 4); air(.045, .014, 3600, 3000, .8, 4); },
      open() { bip(880, 0, .07, .13); }, close() { bip(590, 0, .07, .12); },
      check() { sifflet(0, .09, .07); }, uncheck() { bip(440, 0, .08, .1); }, tick() { air(0, .01, 4800, 4200, .4, 5); },
      sent() { sifflet(0, .1, .08); sifflet(.15, .36, .09); }},
    supporters: {nom: 'Jour de course', desc: 'les cloches et les bravos au bord du parcours',
      intro() { [0, .09, .21, .3, .42, .5].forEach((t, i) => sonnaille(.03 + t, .1 + i * .015)); foule(.4, .75, .24); },
      tap() { sonnaille(0, .08, .07); }, tab() { sonnaille(0, .12, .11); }, open() { sonnaille(0, .09, .1); sonnaille(.08, .11, .16); }, close() { sonnaille(0, .09, .09); },
      check() { sonnaille(0, .1, .1); foule(.04, .35, .18); }, uncheck() { sonnaille(0, .06, .06); }, tick() { sonnaille(0, .04, .03); },
      sent() { [0, .1, .2, .3].forEach(t => sonnaille(t, .13)); foule(.1, 1.1, .3); }},
    piste: {nom: 'Piste', desc: 'pointes sur le tartan, pistolet et cloche du dernier tour',
      intro() { pistolet(.04, 1); [.24, .36, .47, .57, .66].forEach((t, i) => pointe(t, .6 + i * .1)); tour(.74, .1, .6); },
      tap() { pointe(0, .6); }, tab() { pointe(0, 1); }, open() { pointe(0, .7); pointe(.08, .9); }, close() { pointe(0, .9); pointe(.08, .5); },
      check() { pointe(0, .7); tour(.06, .08, .25); }, uncheck() { pointe(0, .4); }, tick() { pointe(0, .3); },
      sent() { [0, .08, .16].forEach(t => pointe(t, .9)); tour(.24, .12, .5); tour(.38, .12, .6); }},
    cardio: {nom: 'Effort', desc: 'le cœur et le souffle du coureur',
      intro() { [0, .3, .55, .76].forEach((t, i) => coeur(.03 + t, .25 + i * .07)); souffle(.72, .4, .45); },
      tap() { note(180, 90, 0, .08, .28, 'triangle'); }, tab() { coeur(0, .3); }, open() { souffle(0, .3, .22); coeur(.02, .2); }, close() { air(0, .2, 1600, 600, .25, .7); },
      check() { coeur(0, .28); bip(1180, .22, .12, .09); }, uncheck() { note(160, 80, 0, .09, .22, 'triangle'); }, tick() { note(220, 140, 0, .03, .14, 'triangle'); },
      sent() { coeur(0, .32); coeur(.3, .36); bip(988, .55, .1, .12); bip(1319, .66, .22, .13); }},
    zip: {nom: 'Zip de veste', desc: 'la fermeture éclair, la tirette et le bouton-pression',
      intro() { zip(.03, .66, 1.6); tirette(.69, .07); pression(.78, .2); },
      tap() { zip(0, .07, 1.1); }, tab() { zip(0, .13, 1.3); }, open() { zip(0, .24, 1.4); }, close() { zip(0, .2, 1.3, false); },
      check() { zip(0, .12, 1.3); tirette(.13, .08); }, uncheck() { zip(0, .1, 1, false); }, tick() { zip(0, .03, .8); },
      sent() { zip(0, .45, 1.6); tirette(.46, .08); pression(.56, .22); }},
  };
  const pack = () => PACKS[localStorage.getItem('sonPack')] ? localStorage.getItem('sonPack') : 'doux';
  function play(name, p) {
    if (IPHONE && name !== 'intro') return;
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
    const t = e.target; if (!t.closest || t.matches('input[data-hap]')) return;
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
    choose(p) { localStorage.setItem('sonPack', p); if (!on()) localStorage.setItem('son', '1'); this.ecoute(IPHONE ? 'intro' : 'sent', p); },
    ready: () => ac?.state === 'running',
    toggle() { localStorage.setItem('son', on() ? '0' : '1'); if (on()) { wake(); (ac?.resume() || Promise.resolve()).then(() => play('check')); } return on(); },
    // à l'ouverture : joue si le navigateur le permet déjà, sinon reste silencieux
    intro() { if (!on() || !ctx()) return; if (ac.state === 'running') return play('intro'); ac.resume().then(() => { if (document.querySelector('.splash:not(.out)')) play('intro'); }).catch(() => {}); },
  };
})();
