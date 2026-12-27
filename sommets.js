'use strict';
/* Écran « Entraînement » : la saison en montagnes (un sommet par semaine = le D+ de la grosse sortie),
   la semaine, la séance choisie et le retour. Chargé avant app.js. */

const DESK = window.matchMedia('(min-width: 900px)');
const SOM = {key: '', weeks: [], x: 0, v: 0, raf: 0, drag: null, i: 0};
const somCfg = () => DESK.matches ? {step: 330, sc: .235, base: 400, at: .62, phone: false} : {step: Math.min(170, innerWidth / 2 - 36), sc: .125, base: 210, at: .5, phone: true}; // les sommets voisins restent entiers à l'écran
const calmMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Données des sommets ----------
const dplusOf = s => { const m = /(\d{3,4})\s*m?\s*D\+/i.exec(s || ''); return m ? +m[1] : null; };
const shortName = n => String(n || '').replace(/\([^)]*\)/g, '').replace(/\s+[—–].*$/, '').replace(/,?\s*~.*$/, '').replace(/\s+\d+\s?h\d*\b.*$/, '').replace(/\s+/g, ' ').trim();
const longDur = sec => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + pad(m % 60) : ''}` : `${m} min`; };
const dayMonth = s => { const d = parseD(s); return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]}`; };
const weekIndex0 = () => SOM.weeks.findIndex(w => w.off === 0);

function somWeeks() {
  const m0 = monday(new Date()), t = today(), r = race();
  let start = addDays(m0, -21); if (ymd(start) < PLAN_START && ymd(m0) >= PLAN_START) start = parseD(PLAN_START);
  const end = r ? monday(r.date) : addDays(m0, 56);
  const out = [];
  for (let m = start; m <= end; m = addDays(m, 7)) {
    const s = ymd(m), e = addDaysStr(s, 6), inW = x => dOf(x) >= s && dOf(x) <= e;
    const past = e < t;
    const plan = workouts().filter(w => inW(w) && !isGym(w));
    const acts = (D?.activities || []).filter(a => inW(a) && isRun(a));
    const isRaceWeek = r && r.date >= s && r.date <= e;
    let main = null, dp = null, date = e, title = 'Semaine sans course', time = '';
    const longest = l => l.slice().sort((a, b) => (b.moving_time || 0) - (a.moving_time || 0))[0];
    if (isRaceWeek) {
      date = r.date; title = r.name; dp = dplusOf(r.info) || dplusOf((D?.events || []).find(x => /^RACE/.test(x.category) && dOf(x) === r.date)?.name);
      time = String(r.info).split('·')[0].trim();
    } else if (past && acts.length) {
      main = acts.slice().sort((a, b) => (b.total_elevation_gain || 0) - (a.total_elevation_gain || 0) || (b.moving_time || 0) - (a.moving_time || 0))[0];
      dp = Math.round(main.total_elevation_gain || 0); date = dOf(main); title = main.name || 'Course'; time = longDur(main.moving_time || 0);
    } else if (plan.length) {
      main = longest(plan); dp = dplusOf(main.name); date = dOf(main); title = shortName(main.name); time = main.moving_time ? longDur(main.moving_time) : '';
    }
    out.push({s, off: Math.round(daysBetween(ymd(m0), s) / 7), past, dp, date, title, time, race: isRaceWeek});
  }
  return out;
}

// ---------- Dessin de la crête ----------
function ridgePaths(weeks, cfg) {
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, uni = (a, b) => a + rnd() * (b - a);
  const {step, sc, base} = cfg, n = weeks.length, hs = weeks.map(w => Math.max(w.dp || 0, 90));
  const xs = hs.map((_, i) => i * step), jag = Array.from({length: 900}, () => uni(-1, 1));
  const h = x => {
    let v = 0;
    for (let i = 0; i < n; i++) { const t = Math.abs(x - xs[i]) / (step * .66 * (.72 + hs[i] / 1500)); if (t < 1) v = Math.max(v, hs[i] * Math.pow(1 - t, 1.12)); }
    const q = Math.abs(x + 4000) / (step / 26), a = Math.floor(q) % 899, f = q % 1, j = jag[a] * (1 - f) + jag[a + 1] * f;
    const near = Math.min(...xs.map(X => Math.abs(x - X)));
    return Math.max(v, 60 + 25 * Math.sin(x / step * 2.1)) + j * 30 * Math.min(1, near / (step * .06));
  };
  const X = [...xs]; for (let k = -240; k < 40 * (n + 6); k++) X.push(k * step / 40);
  X.sort((a, b) => a - b);
  const p = X.map(x => [x, base - h(x) * sc]);
  const ln = l => 'M' + l.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L');
  const faces = xs.map((x0, i) => {
    const top = base - hs[i] * sc, wd = step * .66 * (.72 + hs[i] / 1500);
    let r = p.filter(q => q[0] >= x0 && q[0] <= x0 + wd * .62);
    let low = 0; r.forEach((q, k) => { if (q[1] > r[low][1]) low = k; }); r = r.slice(0, low + 1);
    if (r.length < 3) return '';
    const [ex, ey] = r[r.length - 1], hh = ey - top;
    const c = [[.8, .97], [.6, .9], [.46, .8], [.34, .72], [.3, .56], [.19, .47], [.16, .3], [.06, .17]].map(([t, f]) => [x0 + (ex - x0) * t + uni(-1, 1) * wd * .012, top + hh * (f + .1 * Math.sin(Math.PI * t))]);
    return `${ln(r)} L${c.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L')} Z`;
  });
  return {path: `${ln(p)} L${X[X.length - 1].toFixed(0)} ${base + 400} L${X[0].toFixed(0)} ${base + 400} Z`, faces};
}

function heroShell(cfg) {
  const {path, faces} = ridgePaths(SOM.weeks, cfg);
  const peaks = SOM.weeks.map((w, i) => `<g class="pk" data-i="${i}"><circle cx="${i * cfg.step}" cy="${cfg.base - Math.max(w.dp || 0, 90) * cfg.sc}" r="0"/>
    <text class="pk-m" x="${i * cfg.step}" y="${cfg.base - Math.max(w.dp || 0, 90) * cfg.sc - (cfg.phone ? 14 : 20)}">${w.dp != null ? w.dp + ' m' : ''}</text>
    <text class="pk-d" x="${i * cfg.step}" y="${cfg.base + (cfg.phone ? 26 : 34)}">${dayMonth(w.date)}</text></g>`).join('');
  return `<section class="som-hero" aria-label="Ta saison">
    <div class="som-stage" id="somStage">
      <img id="somSky" src="${cfg.phone ? PROFIL.base + 'relief-ph.jpg' : PROFIL.base + 'relief.jpg'}" alt="" draggable="false">
      <div class="som-shade"></div>
      <svg class="som-ridge" role="img" aria-label="Chaque sommet est le dénivelé de la grosse sortie de la semaine" width="10" height="600"><g id="somRidge"><path class="ridge" d="${path}"/>${faces.map((f, i) => f ? `<path class="face" data-i="${i}" d="${f}"/>` : '').join('')}${peaks}</g></svg>
    </div>
    <div class="som-title"><p id="somWhen"></p><h2 id="somName"></h2><p id="somSub"></p></div>
    <button class="glass som-count" data-x="race" id="somCount"></button>
    <div class="som-arrows"><button class="glass" id="somBack" data-wk="0">Cette semaine</button>
      <button class="glass round" id="somPrev" data-wk="-1" aria-label="Semaine précédente">${icon('M15 5l-7 7 7 7')}</button>
      <button class="glass round" id="somNext" data-wk="1" aria-label="Semaine suivante">${icon('M9 5l7 7-7 7')}</button></div>
  </section>`;
}

function heroUpdate() {
  const i = SOM.i, w = D ? SOM.weeks[i] : {...SOM.weeks[i], title: 'Ta saison'}, cfg = somCfg(), t = today(), r = race();
  if (!w || !$('#somName')) return;
  const when = w.date === t ? "Aujourd'hui " : JOURS_L[parseD(w.date).getDay()] + ' ';
  $('#somWhen').textContent = when + dayMonth(w.date);
  $('#somName').textContent = w.title;
  $('#somSub').textContent = [w.time, w.dp ? `${w.dp} m de montée` : ''].filter(Boolean).join(', ');
  const c = $('#somCount'); c.hidden = !r;
  if (r) { const n = daysBetween(t, r.date); c.textContent = n ? `${n} jours avant ${PROFIL.courseCourt?.[0].test(r.name) ? PROFIL.courseCourt[1] : 'la course'}` : 'Jour de course'; }
  $('#somBack').hidden = w.off === 0;
  $('.som-hero').classList.toggle('away', w.off !== 0);
  $('#somPrev').disabled = i === 0; $('#somNext').disabled = i === SOM.weeks.length - 1;
  document.querySelectorAll('#somRidge .face').forEach(f => f.classList.toggle('on', +f.dataset.i === i));
  document.querySelectorAll('#somRidge .pk').forEach(g => {
    const k = +g.dataset.i, on = k === i;
    g.classList.toggle('on', on);
    g.classList.toggle('hide', !cfg.phone && k < i && (SOM.weeks[k].dp || 0) >= 950);
    g.querySelector('circle').setAttribute('r', on ? (cfg.phone ? 6 : 8) : 0);
  });
}

// ---------- Gestes : la crête suit le doigt, puis un ressort la pose sur un sommet ----------
function somPaint() {
  const ridge = $('#somRidge'), stage = $('#somStage'); if (!ridge || !stage) return;
  const cfg = somCfg(), w = stage.offsetWidth || window.innerWidth, last = SOM.weeks.length - 1;
  ridge.style.transform = `translate3d(${(w * cfg.at + SOM.x).toFixed(2)}px,0,0)`;
  $('#somSky').style.transform = `translate3d(${(-3.8 + 3.3 * Math.max(-1.05, Math.min(.05, SOM.x / Math.max(1, last * cfg.step)))).toFixed(3)}%,0,0)`;
  const near = Math.max(0, Math.min(last, Math.round(-SOM.x / cfg.step)));
  if (near !== SOM.i) { if (SOM.drag) SON.play('tick'); SOM.i = near; weekOffset = SOM.weeks[near].off; heroUpdate(); somBody(); }
}
function somSpring(target, damping = 1) {
  cancelAnimationFrame(SOM.raf);
  if (calmMotion() || document.visibilityState !== 'visible') { SOM.x = target; SOM.v = 0; somPaint(); return; }
  const k = Math.pow(2 * Math.PI / .42, 2), c = 4 * Math.PI * damping / .42; let prev = performance.now();
  const step = now => {
    const dt = Math.max(0, Math.min(.032, (now - prev) / 1000)); prev = now;
    for (let n = 0; n < 4; n++) { SOM.v += (-k * (SOM.x - target) - c * SOM.v) * dt / 4; SOM.x += SOM.v * dt / 4; }
    if (Math.abs(SOM.x - target) < .2 && Math.abs(SOM.v) < 4) { SOM.x = target; SOM.v = 0; somPaint(); return; }
    somPaint(); SOM.raf = requestAnimationFrame(step);
  };
  SOM.raf = requestAnimationFrame(step);
}
function somGo(off) {
  const i = Math.max(0, Math.min(SOM.weeks.length - 1, weekIndex0() + off));
  somSpring(-i * somCfg().step);
}
function somBind() {
  const st = $('#somStage'); if (!st) return;
  st.addEventListener('pointerdown', e => {
    if (e.button) return;
    cancelAnimationFrame(SOM.raf); st.setPointerCapture(e.pointerId);
    SOM.drag = {x0: e.clientX, from: SOM.x, h: [[e.timeStamp, e.clientX]], moved: false};
  });
  st.addEventListener('pointermove', e => {
    const g = SOM.drag; if (!g) return;
    const dx = e.clientX - g.x0; if (!g.moved && Math.abs(dx) < 5) return; g.moved = true;
    const min = -(SOM.weeks.length - 1) * somCfg().step, rub = o => o * 330 / (600 + .55 * Math.abs(o));
    let x = g.from + dx; if (x > 0) x = rub(x); if (x < min) x = min + rub(x - min);
    SOM.x = x; g.h.push([e.timeStamp, e.clientX]); if (g.h.length > 6) g.h.shift();
    somPaint();
  });
  const up = e => {
    const g = SOM.drag; if (!g) return; SOM.drag = null;
    const cfg = somCfg(), last = SOM.weeks.length - 1, clamp = i => Math.max(0, Math.min(last, i));
    if (!g.moved) {
      if (e.type === 'pointercancel') return somSpring(-SOM.i * cfg.step);
      const r = st.getBoundingClientRect();
      return somSpring(-clamp(Math.round((e.clientX - r.left - r.width * cfg.at - SOM.x) / cfg.step)) * cfg.step);
    }
    const a = g.h[0], b = g.h[g.h.length - 1], dt = e.timeStamp - b[0] > 90 ? 0 : b[0] - a[0];
    SOM.v = dt > 0 ? (b[1] - a[1]) / dt * 1000 : 0;
    somSpring(-clamp(Math.round(-(SOM.x + SOM.v * .158) / cfg.step)) * cfg.step, Math.abs(SOM.v) > 300 ? .82 : 1);
  };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
}

// ---------- La semaine ----------
const typeCol = e => `var(${{ef: '--c-run', cote: '--c-hard', qual: '--c-hard', sl: '--c-long', salle: '--c-gym', race: '--ink'}[typeOf(e)] || '--c-run'})`;
function somDay(w) {
  const t = today();
  if (selDay && selDay >= w.s && selDay <= addDaysStr(w.s, 6)) return selDay;
  if (t >= w.s && t <= addDaysStr(w.s, 6)) return t;
  return w.date;
}
function weekHTML(w, sel) {
  const t = today(), e = addDaysStr(w.s, 6);
  const plan = workouts().filter(x => dOf(x) >= w.s && dOf(x) <= e && !isGym(x));
  const acts = (D?.activities || []).filter(a => dOf(a) >= w.s && dOf(a) <= e && isRun(a));
  const tp = plan.reduce((a, x) => a + (x.moving_time || 0), 0), td = acts.reduce((a, x) => a + (x.moving_time || 0), 0);
  const dp = Math.round(acts.reduce((a, x) => a + (x.total_elevation_gain || 0), 0));
  const total = [w.s <= t ? `${td ? longDur(td) : '0 min'} courues` : '', tp ? `${longDur(tp)} prévues` : '', dp ? `${dp} m de montée faits` : ''].filter(Boolean).join(', ');
  const l = lieuFresh();
  let tiles = '';
  for (let i = 0; i < 7; i++) {
    const d = addDaysStr(w.s, i), dd = parseD(d), evs = evOn(d), ac = actsOn(d);
    const ev = evs.find(x => !isGym(x)) || evs[0];
    const done = ac.length > 0 && d <= t, missed = ev && !done && d < t;
    const name = ev ? (/^RACE/.test(ev.category) ? shortName(ev.name) : shortName(ev.name.replace(/\s*\(provisoire\)/i, ''))) : ac.length ? (ac[0].name || 'Activité') : 'Repos';
    const sec = ev?.moving_time || ac.reduce((a, x) => a + (x.moving_time || 0), 0);
    const col = ev ? typeCol(ev) : ac.length ? 'var(--c-run)' : 'transparent';
    tiles += `<button class="day-t ${d === sel ? 'on' : ''} ${d === t ? 'now' : ''}" data-day="${d}" aria-pressed="${d === sel}" aria-label="${esc(dayLabel(d) + ', ' + name)}">
      <span class="dt-h"><span><i class="dt-l">${JOURS[dd.getDay()]} </i><i class="dt-s">${JOURS[dd.getDay()][0].toUpperCase()}</i></span><b>${dd.getDate()}</b><em class="${missed ? 'miss' : ''}">${done ? '✓' : missed ? '–' : ''}</em></span>
      <span class="dt-n">${esc(name)}</span>
      <span class="dt-f"><i><i style="width:${ev || ac.length ? Math.max(8, Math.min(100, (sec || 3600) / 126)) : 0}%;background:${col}"></i></i>${sec ? longDur(sec) : ''}</span></button>`;
  }
  return `<div class="som-wh"><h3>Semaine du ${dayMonth(w.s)}</h3><span>${esc(total)}</span><button class="chip" data-act="lieu">${icon('M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 10.5a1.5 1.5 0 1 0 0-.1')}${l ? esc(PROFIL.lieuDefaut ? (LIEUX[l.id] || LIEUX.autre).nom : 'Ta position') : 'Où es-tu ?'}</button></div>
    <div class="som-days">${tiles}</div>`;
}
function daySessions(sel) {
  const t = today(), evs = evOn(sel), ac = actsOn(sel);
  const lab = sel === t ? "Aujourd'hui" : JOURS_L[parseD(sel).getDay()] + ' ' + dayMonth(sel);
  let h = evs.map(e => sessionCard(e, {label: lab, date: sel})).join('');
  const extra = ac.filter(a => !evs.some(e => isGym(e) === (a.type === 'WeightTraining')));
  if (!evs.length) {
    const nxt = workouts().find(x => dOf(x) > sel);
    h += `<div class="card"><div class="k">${esc(lab)}</div><div class="h2">${ac.length ? 'Séance hors plan ✓' : 'Repos'}</div>
      ${!ac.length && !nxt && !PROFIL.coachDuSoir && sel >= t ? '<div class="muted">Pas encore de séance à venir. Le coach peut construire ton plan avec toi.</div><button class="btn sm" data-x="chat">Construire mon plan</button>' : ''}
      <div class="muted">${ac.length || (!nxt && !PROFIL.coachDuSoir) ? '' : 'Rien de prévu. Le repos fait partie de l\'entraînement.'}</div>
      ${!ac.length && nxt ? `<button class="btn ghost sm" data-day="${dOf(nxt)}" data-week="${Math.round(daysBetween(ymd(monday(new Date())), ymd(monday(dOf(nxt)))) / 7)}">Prochaine : ${esc(shortName(nxt.name))}, ${esc(dayLabel(dOf(nxt)))}</button>` : ''}
      ${extra.map(actRow).join('')}${canNote(sel) && ac.length ? retourButton(sel, ac[0].name) : ''}</div>`;
  } else if (extra.length) h += `<div class="card"><div class="k">Aussi ce jour-là</div>${extra.map(actRow).join('')}</div>`;
  return h;
}
const actRow = a => { const t = actIcon(a); return `<div class="act" data-act="${esc(a.id)}"><div class="tico" style="background:${t.color}">${icon(t.icon)}</div><div style="flex:1;min-width:0"><div class="t">${esc(a.name || 'Activité')}</div><div class="m">${esc(dur(a.moving_time))}${a.distance ? ', ' + esc(km(a.distance)) : ''}</div></div><span class="muted">›</span></div>`; };
const canNote = d => d === today() || d === addDaysStr(today(), -1);
function retourButton(date, seance) {
  const sent = LS.get('retours', []).find(x => x.date === date && x.seance === seance);
  return sent ? `<div class="sent">Retour envoyé au coach ✓<button class="chip" data-act="retour" data-d="${date}" data-s="${esc(seance)}">Corriger</button></div>`
    : `<button class="btn" data-act="retour" data-d="${date}" data-s="${esc(seance)}">Noter mon retour</button>`;
}

function volumeHTML() {
  const r = race(); if (!r || !D) return '';
  const vol = SOM.weeks.map(w => workouts().filter(x => dOf(x) >= w.s && dOf(x) <= addDaysStr(w.s, 6) && !isGym(x)).reduce((a, x) => a + (x.moving_time || 0), 0));
  const light = SOM.weeks.map(w => workouts().some(x => dOf(x) >= w.s && dOf(x) <= addDaysStr(w.s, 6) && /allégée/i.test(x.name || '')));
  const max = Math.max(...vol, 3600);
  return `<div class="card"><div class="k">Course prévue par semaine</div><div class="overview">${SOM.weeks.map((w, i) => `<div data-week="${w.off}"><i class="${light[i] ? 'light' : ''} ${daysBetween(w.s, r.date) < 14 ? 'taper' : ''} ${i === SOM.i ? 'cur' : ''}" style="height:${Math.max(4, vol[i] / max * 70)}px"></i><span>${parseD(w.s).getDate()}/${parseD(w.s).getMonth() + 1}</span></div>`).join('')}</div>
    <div class="legend"><span><i style="background:var(--c-long)"></i>Charge</span><span><i style="background:var(--c-run)"></i>Allégée</span><span><i style="background:var(--ink)"></i>Affûtage</span></div></div>`;
}

function somBody() {
  const el = $('#somBody'); if (!el) return;
  const w = SOM.weeks[SOM.i], t = today(), sel = somDay(w);
  const err = D?.error ? `<div class="msg err">${esc(D.error)}</div>` : '';
  if (!getKey()) {
    el.innerHTML = `<div class="card"><div class="h2">Bienvenue</div><p>Connecte l'app à Intervals.icu avec ta clé API (une seule fois) pour voir ton plan, ta forme et tes sorties.</p><button class="btn" data-act="settings">Connecter Intervals.icu</button></div>`;
    return;
  }
  if (!D) { el.innerHTML = '<div class="card muted">Chargement…</div>'; return; }
  const la = lastActivity();
  const note = notes().find(n => dOf(n) <= addDaysStr(t, 1) && !(la && /^analyse/i.test(n.name || '') && dOf(n) < dOf(la)));
  const wl = wellLast();
  let side = alertsHTML() + repeatBugHTML() + recapHTML() + (la ? autoHTML(la, true) : '');
  if (note && daysBetween(dOf(note), t) <= 7) side += `<div class="card"><div class="k">${icon(TYPES.note.icon)} Mot du coach, ${esc(dayLabel(dOf(note)))}</div>${note.name ? `<div style="font-weight:700">${esc(note.name)}</div>` : ''}<div class="desc">${esc(note.description || '')}</div></div>`;
  side += stretchHTML();
  if (wl) side += `<div class="card"><div class="k">Forme du jour</div>${formeStats(wl)}</div>`;
  side += volumeHTML();
  el.innerHTML = err + weekHTML(w, sel) + daySessions(sel)
    + (w.s <= t ? `<button class="btn ghost sm" data-x="recap" data-s="${w.s}">Voir le bilan de cette semaine</button>` : '')
    + (canNote(sel) && !evOn(sel).length && !actsOn(sel).length ? `<button class="btn ghost sm" data-act="retour" data-d="${sel}">Noter un retour (séance libre)</button>` : '')
    + `<div class="som-more">${side}</div>`;
}

// Vue « Entraînement » : la montagne n'est redessinée que si les données ou la taille changent,
// pour ne pas couper le geste en cours.
function renderSommets(m) {
  const weeks = somWeeks(), key = [D?.at, DESK.matches, today(), JSON.stringify(weeks.map(w => [w.s, w.dp]))].join('|');
  SOM.weeks = weeks;
  const i = Math.max(0, Math.min(weeks.length - 1, weekIndex0() + weekOffset));
  if (SOM.key !== key || !$('#somStage')) {
    SOM.key = key; SOM.i = i; cancelAnimationFrame(SOM.raf); SOM.drag = null; SOM.x = -i * somCfg().step; SOM.v = 0;
    m.innerHTML = heroShell(somCfg()) + '<div class="som-body" id="somBody"></div>';
    somBind(); somPaint();
  }
  heroUpdate(); somBody();
}

// ---------- Retour, dans une feuille ----------
const EFFORT = ['', 'Très facile', 'Facile', 'Tranquille', 'Modéré', 'Soutenu', 'Assez dur', 'Dur', 'Très dur', 'Presque à fond', 'À fond'];
function retourHTML() {
  const t = today(), y = addDaysStr(t, -1);
  const evs = evOn(R.date), acts = actsOn(R.date);
  const opts = [...evs.map(w => w.name), ...acts.map(a => a.name).filter(n => n && !evs.some(w => w.name === n)), 'Autre / séance libre'];
  if (!opts.includes(R.seance)) R.seance = opts[0];
  const seg = (f, vals, labels) => `<div class="seg">${vals.map((v, i) => `<button type="button" class="${String(R[f]) === String(v) ? 'on' : ''}" aria-pressed="${String(R[f]) === String(v)}" data-r="${f}" data-v="${esc(v)}">${esc(labels ? labels[i] : v)}</button>`).join('')}</div>`;
  const hist = LS.get('retours', []).slice(0, 5);
  return `<div class="h2">Comment c'était ?</div>
    ${seg('date', [t, y], ["Aujourd'hui", 'Hier'])}
    <label>Séance</label><select id="rSeance">${opts.map(o => `<option ${o === R.seance ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
    <label>Faite ?</label>${seg('fait', ['Oui', 'Partiel', 'Non'])}
    <label class="row-l" for="rEffort">Effort ressenti<span id="rWord">${EFFORT[R.rpe]}, ${R.rpe} sur 10</span></label>
    <input type="range" id="rEffort" min="1" max="10" step="1" value="${R.rpe}">
    <label>Forme générale, de 1 à 5</label>${seg('forme', [1, 2, 3, 4, 5])}
    <label>Douleur</label>${seg('douleur', ['Non', 'Légère', 'Forte'], ['Aucune', 'Légère', 'Forte'])}
    ${R.douleur !== 'Non' ? `<input type="text" id="rZone" placeholder="Où ? (genou, mollet, tibia…)" value="${esc(R.zone)}" style="margin-top:8px">` : ''}
    <label>Commentaire</label><textarea id="rCom" placeholder="Sensations, terrain, nutrition, sommeil…">${esc(R.com)}</textarea>
    <button class="btn" id="sendR">Envoyer au coach</button><div id="rmsg"></div>
    <p class="muted small">Ton retour est enregistré dans Intervals.icu (commentaire du jour et effort sur l'activité). ${PROFIL.coachDuSoir ? 'Le coach le lit chaque soir pour adapter les 7 prochains jours.' : 'Le coach le lit quand tu ouvres une nouvelle discussion avec lui.'}</p>
    ${hist.length ? `<div class="card"><div class="k">Derniers retours</div>${hist.map(x => `<div class="act" style="cursor:default"><div style="flex:1"><div class="t">${esc(x.seance)}</div><div class="m">${esc(dayLabel(x.date))}, ${esc(x.fait)}, effort ${esc(x.rpe)} sur 10</div></div></div>`).join('')}</div>` : ''}`;
}
function retourKeep() {
  if (!$('#rCom')) return;
  R.seance = $('#rSeance').value; R.com = $('#rCom').value; R.zone = $('#rZone')?.value ?? R.zone;
}
function retourSheet(date, seance) {
  R = {...R0(), date: date || today(), seance: seance || ''};
  openSheet(`<div id="rform">${retourHTML()}</div>`);
}
function retourRender() { retourKeep(); const f = $('#rform'); if (f) f.innerHTML = retourHTML(); }
document.addEventListener('input', e => {
  if (e.target.id !== 'rEffort' || !R) return;
  R.rpe = +e.target.value; $('#rWord').textContent = `${EFFORT[R.rpe]}, ${R.rpe} sur 10`;
});

DESK.addEventListener('change', () => { if (view === 'today') render(); });
window.addEventListener('resize', () => { if (view === 'today') somPaint(); });
