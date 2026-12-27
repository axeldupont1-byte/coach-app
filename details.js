'use strict';
/* Fenêtre de détail de chaque donnée : ce que c'est, où tu en es, l'historique et les limites.
   Une case devient cliquable avec ${sk('clé')}. Chargé avant app.js. */

const sk = k => ` data-x="stat" data-k="${esc(k)}" role="button" tabindex="0"`;
const nb = (v, d = 0) => v == null || isNaN(v) ? '—' : (+v).toFixed(d).replace('.', ',').replace(/^-/, '−');
const signed = (v, d = 0) => (v > 0 ? '+' : '') + nb(v, d);
const plur = (n, s) => `${n} ${s}${Math.abs(n) >= 2 ? 's' : ''}`;
const lc = s => s.charAt(0).toLowerCase() + s.slice(1);
const mean = arr => avg(arr.filter(x => x != null));

// ---------- Séries ----------
const wellSerie = f => (D?.wellness || []).map(w => ({d: w.id, v: (typeof f === 'function' ? f(w) : w[f]) ?? null}));
const tsbOf = w => w.ctl != null && w.atl != null ? w.ctl - w.atl : null;
const lastOf = s => { for (let i = s.length - 1; i >= 0; i--) if (s[i].v != null) return s[i]; return null; };
// Moyenne des jours situés entre « from » et « to » jours avant aujourd'hui (0 = aujourd'hui).
const meanAgo = (s, from, to) => mean(s.filter(p => { const n = daysBetween(p.d, today()); return n >= from && n <= to; }).map(p => p.v));
const extreme = (s, sign) => s.filter(p => p.v != null).reduce((b, p) => !b || p.v * sign > b.v * sign ? p : b, null);

// ---------- Graphiques ----------
const chartW = () => Math.round(Math.min(560, window.innerWidth - 40));
// Courbe avec lecture au doigt : la date et la valeur s'affichent au-dessus.
function lineChart(series, {fmt = v => nb(v), band = null, zero = false, note = ''} = {}) {
  const list = Array.isArray(series[0]) || series[0]?.pts ? series : [{pts: series}];
  const all = list.flatMap(s => s.pts.map(p => p.v)).filter(v => v != null);
  if (all.length < 2) return '<div class="muted small">Pas encore assez de mesures pour tracer une courbe.</div>';
  const W = chartW(), H = 190, L = 40, B = 24, T = 8, pts = list[0].pts, n = pts.length;
  let mn = Math.min(...all, ...(band || []), ...(zero ? [0] : [])), mx = Math.max(...all, ...(band || []), ...(zero ? [0] : []));
  const gap = (mx - mn) * .08 || 1; mn -= gap; mx += gap;
  const X = i => L + i / Math.max(1, n - 1) * (W - L - 8), Y = v => T + (mx - v) / (mx - mn) * (H - T - B);
  const path = p => { let pen = false; return p.map((q, i) => { if (q.v == null) return ''; const s = `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(q.v).toFixed(1)}`; pen = true; return s; }).join(''); };
  const ticks = [mn + gap, (mn + mx) / 2, mx - gap];
  const days = [0, Math.round((n - 1) / 2), n - 1];
  const data = JSON.stringify(pts.map((p, i) => [dayLabel(p.d), list.map(s => s.pts[i]?.v == null ? '—' : (s.nom ? s.nom + ' ' : '') + fmt(s.pts[i].v)).join(', ')]));
  return `<div class="lc" data-n="${n}" data-l="${L}" data-w="${W}" data-pts="${esc(data)}">
    <div class="lc-r"><span>${window.matchMedia('(pointer:coarse)').matches ? 'Glisse le doigt' : 'Passe la souris'} sur la courbe</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Historique du ${esc(dayLabel(pts[0].d))} au ${esc(dayLabel(pts[n - 1].d))}">
      ${band ? `<rect x="${L}" y="${Y(band[1]).toFixed(1)}" width="${W - L - 8}" height="${Math.max(1, Y(band[0]) - Y(band[1])).toFixed(1)}" fill="var(--c-run)" opacity=".16"/>` : ''}
      ${ticks.map(t => `<line x1="${L}" x2="${W - 8}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" stroke="var(--line)"/><text x="${L - 6}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end">${esc(fmt(t, true))}</text>`).join('')}
      ${zero ? `<line x1="${L}" x2="${W - 8}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--muted)" stroke-dasharray="3 4"/>` : ''}
      ${list.map((s, i) => `<path d="${path(s.pts)}" fill="none" stroke="${s.col || 'var(--accent)'}" stroke-width="${i ? 1.8 : 2.6}" stroke-linejoin="round"/>`).join('')}
      ${days.map((d, i) => `<text x="${X(d)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${esc(dayMonth(pts[d].d))}</text>`).join('')}
      <line class="lc-c" y1="${T}" y2="${H - B}" stroke="var(--ink)" visibility="hidden"/></svg>
    ${list[0].nom || band || note ? `<div class="legend">${list.filter(s => s.nom).map(s => `<span><i style="background:${s.col}"></i>${esc(s.nom)}</span>`).join('')}${band ? '<span><i style="background:var(--c-run);opacity:.5;height:10px"></i>Ta zone habituelle</span>' : ''}${note ? `<span>${esc(note)}</span>` : ''}</div>` : ''}</div>`;
}
function lcMove(e) {
  const el = e.target.closest?.('.lc'); if (!el) return;
  const svg = el.querySelector('svg'), r = svg.getBoundingClientRect(), W = +el.dataset.w, L = +el.dataset.l, n = +el.dataset.n;
  const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - 8) * (n - 1))));
  const p = (el.lcData ||= JSON.parse(el.dataset.pts))[i], c = el.querySelector('.lc-c'), x = L + i / Math.max(1, n - 1) * (W - L - 8);
  c.setAttribute('x1', x); c.setAttribute('x2', x); c.setAttribute('visibility', 'visible');
  el.querySelector('.lc-r').innerHTML = `<b>${esc(p[1])}</b><span>${esc(p[0])}</span>`;
}
document.addEventListener('pointermove', lcMove);
document.addEventListener('pointerdown', lcMove);

// Barres : [{l: étiquette, v, on: mise en avant, t: texte de la valeur}]
function barChart(items, {ref = null, refTxt = ''} = {}) {
  if (!items.some(x => x.v)) return '<div class="muted small">Rien à afficher sur cette période.</div>';
  const W = chartW(), H = 180, mx = Math.max(...items.map(x => x.v || 0), ref || 0), bw = W / items.length, Y = v => 22 + (1 - v / mx) * (H - 46);
  const every = Math.ceil(items.length * 40 / W), li = items.length - 1;
  return `<svg class="bc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(items.map(x => `${x.l} : ${x.t}`).join(', '))}">
    ${items.map((x, i) => `<rect x="${(i * bw + bw * .14).toFixed(1)}" y="${Y(x.v || 0).toFixed(1)}" width="${(bw * .72).toFixed(1)}" height="${Math.max(1, H - 24 - Y(x.v || 0)).toFixed(1)}" fill="${x.on ? 'var(--brand)' : 'var(--c-run)'}" opacity="${x.on ? 1 : .55}"/>
      ${x.on || bw >= 40 ? `<text class="${x.on ? 'on' : ''}" x="${(i * bw + bw / 2).toFixed(1)}" y="${(Y(x.v || 0) - 6).toFixed(1)}" text-anchor="${bw < 40 && i > li - 2 ? 'end' : bw < 40 && i < 2 ? 'start' : 'middle'}">${esc(x.t)}</text>` : ''}
      ${(li - i) % every === 0 ? `<text x="${(bw < 40 && i === li ? W : i * bw + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="${bw < 40 && i === li ? 'end' : 'middle'}">${esc(x.l)}</text>` : ''}`).join('')}
    ${ref ? `<line x1="0" x2="${W}" y1="${Y(ref).toFixed(1)}" y2="${Y(ref).toFixed(1)}" stroke="var(--ink)" stroke-dasharray="3 4" opacity=".7"/>` : ''}</svg>
    ${refTxt ? `<div class="legend"><span>- - ${esc(refTxt)}</span></div>` : ''}`;
}
const shortD = s => { const d = parseD(s); return `${d.getDate()}/${d.getMonth() + 1}`; };

// ---------- Mise en page de la fenêtre ----------
function statPage(o) {
  const figs = (o.figs || []).filter(f => f && f[1] != null && f[1] !== '—');
  return `<div class="dx"><div class="dx-h"><div class="h2">${esc(o.titre)}</div>${o.sub ? `<div class="muted small">${esc(o.sub)}</div>` : ''}
      <div class="dx-v"><b>${esc(o.val ?? '—')}</b>${o.unit ? `<span>${esc(o.unit)}</span>` : ''}</div>
      ${o.etat ? `<div class="dx-e" style="--ec:${o.etat[1]}">${esc(o.etat[0])}</div>` : ''}</div>
    <h3>À quoi ça correspond</h3><p>${o.quoi}</p>
    ${o.toi ? `<h3>Pour toi en ce moment</h3>${[].concat(o.toi).filter(Boolean).map(t => `<p>${t}</p>`).join('')}` : ''}
    ${o.chart ? `<h3>${esc(o.chartT || 'Tes 10 dernières semaines')}</h3>${o.chart}` : ''}
    ${figs.length ? `<dl class="dx-f">${figs.map(f => `<div><dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>` : ''}
    ${o.extra || ''}
    ${o.rep ? `<h3>${esc(o.repT || 'Comment le lire')}</h3><div class="dx-r">${o.rep.map(r => `<div class="${r[2] ? 'on' : ''}"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>` : ''}
    ${o.limite ? `<h3>À savoir</h3><p class="muted">${o.limite}</p>` : ''}
    <button class="btn ghost" data-x="stat-ask" data-q="${esc(o.q || `Explique-moi ma donnée « ${o.titre} » (${o.val}${o.unit ? ' ' + o.unit : ''}) : est-ce bon pour moi et qu'est-ce que ça change pour mes prochaines séances ?`)}">En parler avec le coach</button></div>`;
}
const EC = {ok: 'var(--c-run)', mid: '#d9a441', bad: 'var(--c-hard)', no: 'var(--muted)'};
const runs28 = () => (D?.activities || []).filter(a => daysBetween(dOf(a), today()) <= 28 && daysBetween(dOf(a), today()) >= 0);
const actList = (l, val) => l.map(a => `<div class="act" data-act="${esc(a.id)}" role="button" tabindex="0"><div style="flex:1;min-width:0"><div class="t">${esc(a.name || 'Activité')}</div><div class="m">${esc(dayLabel(dOf(a)))}</div></div><b>${esc(val(a))}</b></div>`).join('');

// ---------- Score de récupération (utilisé aussi par l'onglet Forme) ----------
function recovery() {
  const W = D?.wellness || [], w = wellLast() || {}, s = (k, n) => W.slice(-n).map(x => x[k] ?? null);
  const tsb = w.ctl != null ? Math.round(w.ctl - w.atl) : null;
  const hrv7 = avg(s('hrv', 7)), hrv60 = avg(s('hrv', 60)), hrvSd = sd(s('hrv', 60)), rhr7 = avg(s('restingHR', 7)), rhr60 = avg(s('restingHR', 60));
  const cl = (v, m) => Math.max(-m, Math.min(m, v));
  const pT = tsb != null ? cl(tsb, 25) : 0, pV = hrv7 && hrv60 ? cl((hrv7 - hrv60) / (hrvSd || 5) * 8, 15) : 0, pR = rhr7 && rhr60 ? -cl((rhr7 - rhr60) * 3, 10) : 0;
  return {tsb, hrv7, hrv60, hrvSd, rhr7, rhr60, pT, pV, pR, rec: Math.round(Math.max(0, Math.min(100, 55 + pT + pV + pR)))};
}

// ---------- Repères VO2max (Cooper Institute, repris par Garmin) ----------
const VO2_AGES = ['20-29', '30-39', '40-49', '50-59', '60-69', '70-79'];
const VO2_REF = {
  H: [[55.4, 51.1, 45.4, 41.7], [54, 48.3, 44, 40.5], [52.5, 46.4, 42.4, 38.5], [48.9, 43.4, 39.2, 35.6], [45.7, 39.5, 35.5, 32.3], [42.1, 36.7, 32.3, 29.4]],
  F: [[49.6, 43.9, 39.5, 36.1], [47.4, 42.4, 37.8, 34.4], [45.3, 39.7, 36.3, 33], [41.1, 36.7, 33, 30.1], [37.8, 33, 30, 27.5], [36.7, 30.9, 28.1, 25.9]],
};
const VO2_NOM = ['Supérieur', 'Excellent', 'Bon', 'Correct', 'Faible'];
function vo2Rate(v) {
  const p = LS.get('profil', {}), t = VO2_REF[p.sexe]?.[p.age]; if (!t || v == null) return null;
  const i = t.findIndex(x => v >= x); return {t, i: i < 0 ? 4 : i, nom: VO2_NOM[i < 0 ? 4 : i]};
}

// ---------- Une page par donnée ----------
const STAT = {
  rec() {
    const r = recovery(), hist = [];
    return {titre: 'Récupération du jour', val: r.rec, unit: 'sur 100', etat: r.rec >= 66 ? ['Prêt pour une séance dure', EC.ok] : r.rec >= 40 ? ['Ok pour une séance normale', EC.mid] : ['Privilégie la récup', EC.bad],
      quoi: "Un score calculé par l'app pour t'aider à choisir l'intensité du jour. Il part de 55 et monte ou descend selon trois signaux : ta fraîcheur, ta VFC et ta FC de repos.",
      toi: 'Voici ce qui fait ton score aujourd\'hui :',
      chartT: null, chart: null,
      figs: [['Départ', '55'], [`Fraîcheur (${r.tsb != null ? signed(r.tsb) : '—'})`, signed(r.pT)], ['VFC, 7 jours contre 60', signed(r.pV)], ['FC repos, 7 jours contre 60', signed(r.pR)]],
      rep: [['66 et plus', 'Tu peux encaisser côtes, VMA ou seuil.', r.rec >= 66], ['40 à 65', 'Séance prévue, sans en rajouter.', r.rec >= 40 && r.rec < 66], ['Sous 40', 'Footing très facile ou repos.', r.rec < 40]],
      limite: "C'est une formule maison, pas une mesure médicale ni le score " + PROFIL.montre + ". Si tes jambes disent le contraire, écoute tes jambes."};
  },
  ctl() {
    const s = wellSerie('ctl'), l = lastOf(s), m28 = s.find(p => p.d === addDaysStr(l?.d || today(), -28))?.v, top = extreme(s, 1), d = l && m28 != null ? l.v - m28 : null;
    const best = runs28().filter(a => a.icu_training_load).sort((a, b) => b.icu_training_load - a.icu_training_load).slice(0, 3);
    return {titre: 'Forme', sub: 'CTL, ta charge de fond', val: nb(l?.v), unit: 'points de charge par jour', etat: d == null ? null : d > 1 ? ['En hausse', EC.ok] : d < -1 ? ['En baisse', EC.mid] : ['Stable', EC.no],
      quoi: "La moyenne de ta charge d'entraînement sur environ 6 semaines, avec plus de poids pour les jours récents. Elle monte quand tu t'entraînes régulièrement et redescend quand tu coupes.",
      toi: [d != null ? `Tu as ${d >= 0 ? 'gagné' : 'perdu'} <b>${nb(Math.abs(d), 1)} points</b> en 4 semaines${top && l.v >= top.v - .5 ? ', et tu es à ton plus haut des 10 dernières semaines' : ''}.` : '', 'Pour le trail, cherche une montée régulière, pas un pic.'],
      chart: lineChart(s, {fmt: (v, ax) => nb(v, ax ? 0 : 1)}), figs: [['Il y a 4 semaines', nb(m28, 1)], ['Plus haut', top ? `${nb(top.v, 1)}, le ${dayMonth(top.d)}` : null], ['Par semaine', d != null ? signed(d / 4, 1) : null]],
      extra: best.length ? `<h3>Ce qui t'a le plus fait progresser</h3>${actList(best, a => 'charge ' + Math.round(a.icu_training_load))}` : '',
      limite: "Ce chiffre se compare à toi-même, pas à un autre coureur. Il mesure la quantité d'entraînement, pas ton niveau en course : le D+ et la technique n'y sont pas directement."};
  },
  atl() {
    const s = wellSerie('atl'), l = lastOf(s), c = lastOf(wellSerie('ctl')), wk = (D?.activities || []).filter(a => { const n = daysBetween(dOf(a), today()); return n >= 0 && n < 7 && a.icu_training_load; }).sort((a, b) => b.icu_training_load - a.icu_training_load);
    const x = l && c?.v ? l.v / c.v : null;
    return {titre: 'Fatigue', sub: 'ATL, ta charge récente', val: nb(l?.v), unit: 'points de charge par jour', etat: x == null ? null : x > 1.3 ? ['Bien au-dessus de ta forme', EC.mid] : x > 1.05 ? ['Au-dessus de ta forme', EC.no] : ['Au niveau de ta forme ou en dessous', EC.ok],
      quoi: "La même moyenne que la forme, mais sur environ 7 jours. Elle réagit vite : une grosse sortie la fait grimper, deux jours calmes la font retomber.",
      toi: x != null ? `Ta fatigue vaut <b>${nb(x * 100)} %</b> de ta forme. ${x > 1.05 ? 'Tu charges plus que d\'habitude : c\'est voulu dans une grosse semaine, à condition de récupérer ensuite.' : 'Tu charges comme d\'habitude ou moins : ton corps a de la place pour récupérer.'}` : '',
      chart: lineChart([{nom: 'Fatigue', col: '#d9c68f', pts: s}, {nom: 'Forme', col: '#8fae93', pts: wellSerie('ctl')}], {fmt: v => nb(v)}),
      extra: wk.length ? `<h3>Ce qui pèse cette semaine</h3>${actList(wk.slice(0, 4), a => 'charge ' + Math.round(a.icu_training_load))}` : '',
      limite: "Elle ne voit que l'entraînement. Une mauvaise nuit, le travail ou un rhume fatiguent aussi, sans apparaître ici."};
  },
  tsb() {
    const s = wellSerie(tsbOf), l = lastOf(s), v = l ? Math.round(l.v) : null, lo = extreme(s, -1), hi = extreme(s, 1), r = race();
    return {titre: 'Fraîcheur', sub: 'TSB, ta forme moins ta fatigue', val: v == null ? '—' : signed(v), etat: v == null ? null : v < -25 ? ['Très fatigué', EC.bad] : v < -10 ? ['En charge', EC.mid] : v <= 5 ? ['Équilibré', EC.ok] : ['Frais', EC.ok],
      quoi: "La différence entre ta forme et ta fatigue. En négatif, tu es en train de charger. En positif, tu as récupéré.",
      toi: v == null ? '' : [v < -10 ? 'Normal en plein bloc d\'entraînement, si ça ne dure pas. Garde les footings vraiment faciles.' : v <= 5 ? 'Tu absorbes ce que tu fais. C\'est la zone habituelle d\'une semaine normale.' : 'Tu es reposé. Bien avant une course ou une grosse séance, mais rester longtemps ici fait baisser la forme.', r ? `Pour ${esc(shortName(r.name))}, l'affûtage sert à arriver ici en positif.` : ''],
      chart: lineChart(s, {fmt: v => signed(v), zero: true}), figs: [['Plus bas', lo ? `${signed(lo.v)}, le ${dayMonth(lo.d)}` : null], ['Plus haut', hi ? `${signed(hi.v)}, le ${dayMonth(hi.d)}` : null]],
      rep: [['Plus de 5', 'Frais : idéal avant une course.', v > 5], ['−10 à 5', 'Équilibré.', v <= 5 && v >= -10], ['−25 à −10', 'En charge : normal dans un bloc.', v < -10 && v >= -25], ['Sous −25', 'Grosse fatigue : allège.', v != null && v < -25]],
      limite: "Ces seuils sont des repères de terrain, pas une règle scientifique. Certains se sentent bien à −20, d'autres non."};
  },
  acwr() {
    const s = wellSerie(w => w.ctl ? w.atl / w.ctl : null), l = lastOf(s), v = l?.v, over = s.filter(p => p.v > 1.3).length;
    return {titre: 'Charge récente ou habituelle', sub: 'Ratio aigu / chronique', val: nb(v, 2), etat: v == null ? null : v > 1.5 ? ['Hausse très rapide', EC.bad] : v > 1.3 ? ['Hausse soutenue', EC.mid] : v >= .8 ? ['Progression régulière', EC.ok] : ['Charge en baisse', EC.no],
      quoi: "Ta charge des 7 derniers jours divisée par ta charge habituelle. À 1, tu fais comme d'habitude. À 1,3, tu fais 30 % de plus.",
      toi: v != null ? `Tu fais <b>${v >= 1 ? nb((v - 1) * 100) + ' % de plus' : nb((1 - v) * 100) + ' % de moins'}</b> que d'habitude. Tu as dépassé 1,3 pendant ${plur(over, 'jour')} sur les 10 dernières semaines.` : '',
      chart: lineChart(s, {fmt: v => nb(v, 2)}),
      rep: [['Plus de 1,5', 'Hausse très rapide : lève le pied quelques jours.', v > 1.5], ['1,3 à 1,5', 'Hausse soutenue : soigne sommeil et footings.', v > 1.3 && v <= 1.5], ['0,8 à 1,3', 'Progression régulière.', v >= .8 && v <= 1.3], ['Sous 0,8', 'Semaine allégée ou coupure.', v < .8]],
      limite: "Ce ratio a longtemps servi à prédire les blessures, mais une <a href=\"https://pmc.ncbi.nlm.nih.gov/articles/PMC7534938/\" target=\"_blank\" rel=\"noopener\">analyse de 2020</a> montre qu'il n'est pas fiable pour ça. Sers-t'en pour voir si tu augmentes trop vite, et fie-toi d'abord à tes douleurs."};
  },
  vo2() {
    const s = wellSerie('vo2max'), l = lastOf(s), v = l?.v, a = meanAgo(s, 0, 13), b = meanAgo(s, 42, 69), rt = vo2Rate(v), p = LS.get('profil', {});
    const pick = (f, vals, labs) => `<div class="seg">${vals.map((x, i) => `<button type="button" class="${p[f] === x ? 'on' : ''}" aria-pressed="${p[f] === x}" data-x="stat-profil" data-f="${f}" data-val="${x}">${labs[i]}</button>`).join('')}</div>`;
    return {titre: 'VO2max', sub: 'Estimée par ta montre ' + PROFIL.montre, val: v ? nb(v) : '—', unit: 'ml/kg/min', etat: rt ? [`${rt.nom} pour ton âge`, rt.i <= 2 ? EC.ok : rt.i === 3 ? EC.mid : EC.bad] : null,
      quoi: "La quantité maximale d'oxygène que ton corps peut utiliser à l'effort, par minute et par kilo. C'est la taille de ton moteur : plus elle est haute, plus tu peux aller vite sans t'asphyxier.",
      toi: v ? [`Elle correspond à une vitesse maximale aérobie d'environ <b>${nb(v / 3.5, 1)} km/h</b> sur le plat (calcul simple : VO2max divisée par 3,5).`, a && b ? (Math.abs(a - b) < .8 ? 'Elle est stable depuis deux mois.' : `Elle a ${a > b ? 'gagné' : 'perdu'} ${nb(Math.abs(a - b), 1)} point${Math.abs(a - b) >= 2 ? 's' : ''} en deux mois.`) : ''] : PROFIL.montre + ' ne l\'a pas encore envoyée. Elle apparaît après quelques courses en extérieur avec la ceinture ou le capteur cardio.',
      chart: v ? lineChart(s, {fmt: (x, ax) => nb(x, ax ? 1 : 0)}) : null,
      extra: `<h3>Te situer</h3>${pick('sexe', ['H', 'F'], ['Homme', 'Femme'])}<div style="height:8px"></div>${pick('age', [0, 1, 2, 3, 4, 5], VO2_AGES)}
        ${rt ? `<div class="dx-r" style="margin-top:12px">${VO2_NOM.map((n, i) => `<div class="${i === rt.i ? 'on' : ''}"><b>${n}</b><span>${i < 4 ? `${nb(rt.t[i], 1)} et plus` : `moins de ${nb(rt.t[3], 1)}`}</span></div>`).join('')}</div>` : '<p class="muted small">Choisis pour voir le barème de ta tranche d\'âge. Ça reste sur cet appareil.</p>'}`,
      limite: "C'est une estimation à partir de ton allure et de ton cœur, pas un test en laboratoire. Les sentiers, la chaleur et les montées peuvent la fausser. Elle progresse avec la VMA, le seuil et le volume facile. Barème : Cooper Institute, repris par <a href=\"https://www8.garmin.com/manuals/webhelp/marqathlete/EN-US/GUID-1FBCCD9E-19E1-4E4C-BD60-1793B5B97EB3.html\" target=\"_blank\" rel=\"noopener\">Garmin</a>."};
  },
  rhr() {
    const s = wellSerie('restingHR'), r = recovery(), l = lastOf(s), d = r.rhr7 && r.rhr60 ? r.rhr7 - r.rhr60 : null, lo = extreme(s, -1), dev = sd(s.map(p => p.v));
    return {titre: 'FC repos', sub: 'Moyenne des 7 derniers jours', val: nb(r.rhr7), unit: 'battements par minute', etat: d == null ? null : d > 2 ? ['Plus haute que d\'habitude', EC.mid] : d < -1 ? ['Plus basse que d\'habitude', EC.ok] : ['Dans ta normale', EC.ok],
      quoi: "Le nombre de battements de ton cœur par minute, au calme. Un cœur entraîné envoie plus de sang à chaque battement, donc il bat moins souvent.",
      toi: d != null ? `Cette semaine tu es ${Math.abs(d) < .5 ? 'pile sur' : `<b>${nb(Math.abs(d), 1)} battement${Math.abs(d) >= 2 ? 's' : ''} ${d > 0 ? 'au-dessus' : 'en dessous'}</b> de`} ta moyenne de 60 jours. ${d > 2 ? 'Fatigue, manque de sommeil, chaleur, alcool ou début de rhume : si ça dure 3 ou 4 jours, allège.' : 'Rien à signaler.'}` : '',
      chart: lineChart(s, {band: r.rhr60 ? [r.rhr60 - dev, r.rhr60 + dev] : null}), figs: [['Dernière mesure', l ? nb(l.v) : null], ['Moyenne 60 jours', nb(r.rhr60)], ['Plus basse', lo ? `${nb(lo.v)}, le ${dayMonth(lo.d)}` : null]],
      limite: "Regarde la moyenne de plusieurs jours, jamais un matin isolé. Et ne compare pas avec un autre coureur : certains très bons ont 60, d'autres 40."};
  },
  hrv() {
    const s = wellSerie('hrv'), r = recovery(), l = lastOf(s), lo = r.hrv60 - r.hrvSd, hi = r.hrv60 + r.hrvSd, n14 = s.slice(-14).filter(p => p.v != null), low = n14.filter(p => p.v < lo).length;
    const st = !r.hrv7 || !r.hrv60 ? null : r.hrv7 < lo ? -1 : r.hrv7 > hi ? 1 : 0;
    return {titre: 'VFC', sub: 'Variabilité de la fréquence cardiaque, la nuit, moyenne 7 jours', val: nb(r.hrv7), unit: 'ms', etat: st == null ? null : st < 0 ? ['Sous ta normale', EC.mid] : st ? ['Au-dessus de ta normale', EC.ok] : ['Dans ta normale', EC.ok],
      quoi: "Entre deux battements, l'écart n'est jamais exactement le même. La VFC mesure ces petites différences. Quand ton corps est détendu et récupéré, elles sont grandes. Quand il est stressé ou fatigué, elles rétrécissent.",
      toi: st == null ? 'Pas encore assez de nuits mesurées.' : [`Ta zone habituelle va de <b>${nb(lo)} à ${nb(hi)} ms</b>. ${plur(low, 'nuit')} sur les ${n14.length} dernières ${low >= 2 ? 'étaient' : 'était'} en dessous.`, st < 0 ? 'Remplace la prochaine séance dure par du facile si tu te sens aussi fatigué.' : 'Aucun signe de fatigue de ce côté, tu peux suivre le plan.'],
      chart: lineChart(s, {band: r.hrv60 ? [lo, hi] : null}), figs: [['Dernière nuit', l ? `${nb(l.v)} ms` : null], ['Moyenne 60 jours', r.hrv60 ? `${nb(r.hrv60)} ms` : null], ['Écart cette semaine', r.hrv7 && r.hrv60 ? `${signed((r.hrv7 / r.hrv60 - 1) * 100)} %` : null]],
      limite: "Elle bouge facilement de 10 à 20 % d'une nuit à l'autre, donc seule la <a href=\"https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188/\" target=\"_blank\" rel=\"noopener\">moyenne de plusieurs jours</a> compte. Le chiffre dépend beaucoup de chacun : compare-toi seulement à toi."};
  },
  hrmax() {
    const rs = runSettings(), top = (D?.activities || []).filter(a => isRun(a) && a.max_heartrate).sort((a, b) => b.max_heartrate - a.max_heartrate).slice(0, 5);
    return {titre: 'FC max', sub: 'Réglée dans Intervals.icu', val: rs.max || '—', unit: 'battements par minute',
      quoi: "Le plus vite que ton cœur peut battre, à fond. Elle sert surtout à calculer tes zones d'entraînement. Elle ne s'améliore pas avec l'entraînement et baisse doucement avec l'âge.",
      toi: [rs.lthr && rs.max ? `Ton seuil est à <b>${rs.lthr} bpm</b>, soit ${nb(rs.lthr / rs.max * 100)} % de ta FC max : c'est l'effort que tu peux tenir environ une heure.` : '', rs.maxSeen && rs.max ? (rs.maxSeen > rs.max ? `Tu as été mesuré à ${rs.maxSeen} bpm, au-dessus du réglage : vérifie que ce n'est pas un raté du capteur, sinon tes zones sont à remonter.` : `Ton maximum mesuré en course sur 12 mois est de ${rs.maxSeen} bpm.`) : ''],
      figs: [['FC repos', rs.resting], ['Réserve cardiaque', rs.resting && rs.max ? `${rs.max - rs.resting} bpm` : null], ['Seuil', rs.lthr ? `${rs.lthr} bpm` : null]],
      extra: top.length ? `<h3>Tes pics en course</h3>${actList(top, a => Math.round(a.max_heartrate) + ' bpm')}` : '',
      limite: "Au poignet, la montre peut confondre tes pas et ton cœur et afficher un pic faux. Une ceinture est plus fiable. Une FC max haute ou basse ne dit rien de ton niveau."};
  },
  zones() {
    const rs = runSettings(), wks = weeksBack(8).map(s => { const z = zoneTimes((D?.activities || []).filter(a => isRun(a) && dOf(a) >= s && dOf(a) <= addDaysStr(s, 6)), rs), t = z.reduce((a, b) => a + b, 0); return {s, z, t, e: t ? (z[0] + z[1]) / t * 100 : null}; });
    const zt = zoneTimes(runs28().filter(isRun), rs), tot = zt.reduce((a, b) => a + b, 0), easy = tot ? Math.round((zt[0] + zt[1]) / tot * 100) : null;
    const txt = ['Récupération, échauffement. Tu parles sans effort.', 'Endurance facile. Tu peux tenir une conversation. C\'est la base.', 'Allure moyenne. Fatigue sans apporter autant : à limiter.', 'Seuil. Quelques mots seulement, effort dur mais tenable.', 'VMA. À fond ou presque, par courtes répétitions.'];
    return {titre: 'Zones cardio', sub: 'Temps de course des 4 dernières semaines', val: easy == null ? '—' : easy + ' %', unit: 'en facile (Z1 et Z2)', etat: easy == null ? null : easy >= 75 ? ['Bon équilibre', EC.ok] : ['Trop souvent soutenu', EC.mid],
      quoi: "Ton cœur est découpé en 5 zones, du très facile au maximum. Chaque zone travaille quelque chose de différent. Le mélange compte plus que chaque séance prise seule.",
      toi: easy == null ? 'Pas de données cardio sur la période.' : easy >= 75 ? 'Tu gardes assez de facile pour arriver frais sur les séances dures. Continue comme ça.' : `Vise environ 80 % en facile. Il te manque à peu près <b>${dur((.8 - easy / 100) * tot)}</b> courues plus lentement sur 4 semaines.`,
      chartT: 'Part de facile, semaine par semaine', chart: barChart(wks.map((w, i) => ({l: shortD(w.s), v: w.e, on: i === 7, t: w.e == null ? '' : nb(w.e) + '%'})), {ref: 80, refTxt: 'repère : 80 %'}),
      repT: 'Tes 5 zones', rep: txt.map((t, i) => [`Z${i + 1}${rs.zones?.[i] ? ` · ${i ? rs.zones[i - 1] + 1 + '–' : 'jusqu\'à '}${rs.zones[i]}` : ''}`, `${t}${tot ? ` ${Math.round(zt[i] / tot * 100)} % de ton temps.` : ''}`]),
      limite: "En montée raide, ton cœur grimpe même si tu vas doucement : marche pour rester en zone facile. Quand Intervals ne donne pas le détail d'une sortie, l'app l'estime avec la FC moyenne."};
  },
  sleep() {
    const h = wellSerie(w => w.sleepSecs ? w.sleepSecs / 3600 : null), sc = wellSerie('sleepScore'), l = lastOf(h), m14 = meanAgo(h, 0, 13), m60 = mean(h.map(p => p.v)), n = h.slice(-14).filter(p => p.v != null), ls = lastOf(sc);
    const f = v => v == null ? null : dur(v * 3600), short = n.filter(p => p.v < 7).length, w1 = extreme(h.slice(-14), -1);
    return {titre: 'Sommeil', sub: 'Dernière nuit enregistrée', val: f(l?.v) || '—', etat: ls ? [`Score ${PROFIL.montre} ${nb(ls.v)} sur 100`, ls.v >= 80 ? EC.ok : ls.v >= 60 ? EC.mid : EC.bad] : null,
      quoi: "C'est pendant la nuit que ton corps répare les muscles et digère l'entraînement. " + (PROFIL.montre === 'Garmin' ? 'Le score Garmin mélange la durée, la qualité et le calme de ton cœur.' : ''),
      toi: m14 != null ? [`Sur 14 nuits, tu dors <b>${f(m14)}</b> en moyenne. ${plur(short, 'nuit')} ${short >= 2 ? 'font' : 'fait'} moins de 7 h.`, short >= 5 ? 'Avancer le coucher de 20 à 30 minutes vaut mieux qu\'une séance de plus.' : 'C\'est une bonne base pour encaisser les grosses semaines.'] : '',
      chart: lineChart(h, {fmt: v => f(v)}), figs: [['Moyenne 10 semaines', f(m60)], ['Nuit la plus courte (14 j)', w1 ? `${f(w1.v)}, le ${dayMonth(w1.d)}` : null], ['Score moyen (14 j)', meanAgo(sc, 0, 13) != null ? nb(meanAgo(sc, 0, 13)) : null]],
      repT: 'Le score ' + PROFIL.montre, rep: [['90 à 100', 'Excellent', ls?.v >= 90], ['80 à 89', 'Bon', ls?.v >= 80 && ls.v < 90], ['60 à 79', 'Moyen', ls?.v >= 60 && ls.v < 80], ['Sous 60', 'Mauvais', ls && ls.v < 60]],
      limite: "Pour un adulte, le repère des <a href=\"https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/\" target=\"_blank\" rel=\"noopener\">spécialistes du sommeil</a> est de 7 h ou plus. La montre devine le sommeil avec tes mouvements et ton cœur : la durée est assez juste, les phases beaucoup moins."};
  },
  weight() {
    const s = wellSerie('weight'), l = lastOf(s), a = meanAgo(s, 0, 13), b = meanAgo(s, 42, 69);
    return {titre: 'Poids', val: nb(l?.v, 1), unit: 'kg', quoi: "Ton poids enregistré dans " + PROFIL.montre + " ou Intervals. Il sert surtout à calculer ta VO2max et tes besoins en glucides et en eau.",
      toi: a && b ? `Sur deux mois : <b>${signed(a - b, 1)} kg</b> en moyenne.` : 'Pas assez de pesées pour voir une tendance.', chart: lineChart(s, {fmt: v => nb(v, 1)}),
      limite: "Il varie facilement d'un kilo dans la journée selon l'eau et les repas. Ne cherche pas à en perdre pendant un gros bloc : tu récupérerais moins bien."};
  },
  steps() {
    const s = wellSerie('steps'), l = lastOf(s), n = v => v == null ? null : Math.round(v).toLocaleString('fr-FR');
    return {titre: 'Pas', sub: l ? dayLabel(l.d) : '', val: n(l?.v), quoi: "Tous tes pas de la journée, course comprise. Ça montre la fatigue que ta charge d'entraînement ne voit pas : marcher et rester debout comptent aussi pour les jambes.",
      toi: `Ta moyenne sur 7 jours est de <b>${n(meanAgo(s, 0, 6)) || '—'} pas</b>, contre ${n(mean(s.map(p => p.v))) || '—'} sur 10 semaines.`, chart: lineChart(s, {fmt: (v, ax) => ax ? nb(v / 1000) + 'k' : n(v)}), limite: "La veille d'une grosse sortie, une journée calme aide plus qu'un footing."};
  },
  streak() {
    const P = progressData(), w = P.ws.slice(-12);
    return {titre: 'Série en cours', val: P.streak, unit: `semaine${P.streak >= 2 ? 's' : ''} d'affilée`, quoi: "Le nombre de semaines de suite avec au moins 3 sorties course. La régularité est ce qui fait le plus progresser en endurance.",
      toi: `Cette semaine : <b>${plur(P.ws[51].runs.length, 'sortie')}</b> sur 3. La semaine en cours ne casse pas ta série tant qu'elle n'est pas finie.`, chartT: 'Sorties course par semaine', chart: barChart(w.map((x, i) => ({l: shortD(x.s), v: x.runs.length, on: i === 11, t: String(x.runs.length)})), {ref: 3, refTxt: 'repère : 3 sorties'}),
      limite: "Une semaine allégée ou une coupure pour une douleur vaut mieux qu'une série sauvée à tout prix."};
  },
  adh4() {
    const P = progressData(), w = P.ws.slice(-9), l4 = w.slice(-5, -1), pl = l4.reduce((a, x) => a + x.plan.length, 0);
    return {titre: 'Plan respecté', sub: '4 dernières semaines complètes', val: P.adh4 == null ? '—' : P.adh4 + ' %', etat: P.adh4 == null ? null : P.adh4 >= 80 ? ['Solide', EC.ok] : P.adh4 >= 60 ? ['Correct', EC.mid] : ['À recaler avec le coach', EC.bad],
      quoi: "La part des séances prévues que tu as faites le bon jour, course et salle comprises.", toi: pl ? `Environ <b>${Math.round(P.adh4 / 100 * pl)} séances sur ${pl}</b>.` : '',
      chartT: 'Semaine par semaine', chart: barChart(w.map((x, i) => ({l: shortD(x.s), v: x.adh, on: i === 8, t: x.adh == null ? '' : x.adh + '%'}))),
      limite: "Une séance déplacée d'un jour compte comme manquée, même si tu l'as faite. Si tu déplaces souvent, demande au coach d'adapter les jours."};
  },
  chrono() {
    const e = raceEstimate(), r = race(); if (!e?.t) return null;
    const used = (D?.activities || []).filter(a => isRun(a) && (a.total_elevation_gain || 0) >= 250 && (a.moving_time || 0) >= 4500 && a.distance).map(a => ({...a, ke: (a.distance / 1000 + a.total_elevation_gain / 100) / (a.moving_time / 3600)})).sort((a, b) => b.ke - a.ke).slice(0, 4);
    return {titre: 'Estimation de chrono', sub: r.name, val: hm(e.t), etat: [`Entre ${hm(e.lo)} et ${hm(e.hi)}`, EC.no], quoi: "Pour comparer des parcours différents, on parle en km-effort : 100 m de montée comptent comme 1 km de plat. L'app prend ta vitesse sur tes meilleures sorties vallonnées et l'applique à la course.",
      toi: `La course fait ${nb(e.km)} km et ${e.dp} m de montée, soit <b>${nb(e.keff)} km-effort</b>. Ta vitesse retenue : ${nb(e.v, 1)} km-effort par heure.`,
      extra: `<h3>Les sorties utilisées</h3>${actList(used, a => nb(a.ke, 1) + ' km-e/h')}`, limite: "Le calcul ne connaît ni la technicité du terrain, ni la météo, ni ta gestion de l'effort. Il s'affine avec tes sorties longues."};
  },
};

// ---------- Volume d'une semaine (Progrès, bilan) : wk:<donnée>:<lundi> ----------
const WK = {
  t: {n: 'Temps de course', v: w => w.t / 60, f: v => dur(v * 60) || '0', q: "Le temps passé à courir dans la semaine. En trail, c'est un meilleur repère que les kilomètres, car 10 km de montagne peuvent prendre deux fois plus de temps que 10 km de plat."},
  km: {n: 'Distance', v: w => w.km, f: v => nb(v, 1) + ' km', q: "Les kilomètres courus dans la semaine. Pratique pour suivre l'usure des jambes et des chaussures, mais à lire avec le D+."},
  dp: {n: 'D+', v: w => w.dp, f: v => Math.round(v) + ' m', q: "Le total des mètres montés dans la semaine. C'est la préparation la plus spécifique pour un trail : la montée fait les cuisses et le souffle, la descente qui va avec endurcit les quadriceps."},
  load: {n: 'Charge', v: w => w.load, f: v => String(Math.round(v)), q: "Un score qui additionne la durée et l'intensité de toutes tes séances, salle comprise. À titre d'idée, une heure à fond au seuil vaut environ 100 points."},
  adh: {n: 'Plan respecté', v: w => w.adh, f: v => Math.round(v) + ' %', q: "La part des séances prévues que tu as faites le bon jour, course et salle comprises. Une séance déplacée compte comme manquée."},
  gym: {n: 'Salle', v: w => w.gym, f: v => plur(v, 'séance'), q: "Tes séances de musculation de la semaine. Des jambes et un tronc plus solides tiennent mieux les descentes et les fins de course."},
};
function weekStat(k, s) {
  const m = WK[k], ws = Array.from({length: 12}, (_, i) => weekStats(addDaysStr(s, -7 * (11 - i)))), cur = ws[11], c = m.v(cur), prev = ws.slice(7, 11).map(m.v).filter(v => v != null), av = mean(prev), now = s === ymd(monday(new Date()));
  const best = ws.reduce((b, w) => (m.v(w) ?? -1) > (m.v(b) ?? -1) ? w : b, ws[0]), pc = av && c != null ? Math.round((c / av - 1) * 100) : null;
  const acts = {t: a => a.moving_time, km: a => a.distance, dp: a => a.total_elevation_gain, load: a => a.icu_training_load}[k];
  const top = acts ? cur.acts.filter(a => (k === 'load' || isRun(a)) && acts(a)).sort((a, b) => acts(b) - acts(a)) : k === 'gym' ? cur.acts.filter(a => a.type === 'WeightTraining') : [];
  const av1 = a => k === 't' || k === 'gym' ? dur(a.moving_time) : k === 'km' ? km(a.distance) : k === 'dp' ? Math.round(a.total_elevation_gain) + ' m' : String(Math.round(a.icu_training_load));
  const p = !now && {dp: cur.dp, t: cur.t}[k];
  return {titre: m.n, sub: `Semaine du ${dayMonth(s)}${now ? ', en cours' : ''}`, val: c == null ? '—' : m.f(c), quoi: m.q,
    toi: av != null && c != null && k !== 'gym' && k !== 'adh' ? [`Les 4 semaines d'avant, tu étais à <b>${m.f(av)}</b> en moyenne.${now ? ' La semaine n\'est pas finie, l\'écart est normal.' : pc != null ? ` Cette semaine : ${signed(pc)} %.` : ''}`, !now && pc > 30 ? 'C\'est une grosse marche : fais suivre une semaine plus calme.' : ''] : prev.length && av != null ? `Les 4 semaines d'avant : <b>${k === 'gym' ? nb(av, 1) + ' par semaine' : m.f(av)}</b> en moyenne.` : '',
    chartT: 'Les 12 dernières semaines', chart: barChart(ws.map((w, i) => ({l: shortD(w.s), v: m.v(w), on: i === 11, t: m.v(w) == null ? '' : k === 't' ? nb(w.t / 3600, 1) + ' h' : k === 'gym' ? String(w.gym) : k === 'km' ? nb(w.km) : nb(m.v(w))})), av && k !== 'gym' ? {ref: av, refTxt: 'moyenne des 4 semaines d\'avant'} : {}),
    figs: [['Meilleure semaine', m.v(best) ? `${m.f(m.v(best))}, sem. du ${dayMonth(best.s)}` : null]],
    extra: top.length ? `<h3>Les séances de la semaine</h3>${actList(top, av1)}` : '',
    limite: k === 'load' ? 'La charge vient de ton cœur ou de ton allure. Elle sous-estime souvent la salle et les longues descentes.' : k === 'dp' ? 'La montre arrondit et se trompe un peu sur le D+, surtout en forêt ou près des falaises.' : null};
}

// ---------- Donnée d'une activité : act:<donnée>:<id> ----------
const AK = {
  dur: {n: 'Durée', v: a => a.moving_time, f: v => dur(v), q: "Le chrono de ta montre, sans les pauses. C'est la première mesure de la fatigue d'une sortie."},
  dist: {n: 'Distance', v: a => a.distance, f: v => km(v), q: "La distance mesurée par le GPS. En trail, lis-la toujours avec le D+ : 10 km avec 500 m de montée demandent autant que 15 km de plat."},
  dp: {n: 'D+', v: a => a.total_elevation_gain, f: v => Math.round(v) + ' m', q: "Le total des mètres montés. 100 m de montée comptent à peu près comme 1 km de plat en plus."},
  pace: {n: 'Allure', v: a => paceOf(a), f: v => paceStr(v), low: true, q: "Le temps mis pour faire un kilomètre, en moyenne. Elle n'est comparable qu'entre des sorties au même relief."},
  hr: {n: 'FC moyenne', v: a => a.average_heartrate, f: v => Math.round(v) + ' bpm', q: "Le rythme moyen de ton cœur pendant la séance. C'est le compteur de l'effort réel, quel que soit le terrain."},
  hrmax: {n: 'FC max de la séance', v: a => a.max_heartrate, f: v => Math.round(v) + ' bpm', q: "Le pic de ton cœur pendant la séance, souvent dans une montée, un sprint ou une répétition."},
  cad: {n: 'Cadence', v: a => a.average_cadence ? a.average_cadence * (a.average_cadence < 120 ? 2 : 1) : null, f: v => Math.round(v) + ' ppm', q: "Le nombre de pas par minute. Des pas plus courts et plus fréquents réduisent en général le choc à chaque appui, surtout en descente."},
  cal: {n: 'Calories', v: a => a.calories, f: v => Math.round(v) + ' kcal', q: "L'énergie dépensée, estimée par la montre avec ton poids, ton cœur et la durée. Utile pour penser à bien manger après une longue sortie."},
  gload: {n: 'Charge Garmin', v: a => a.g?.load, f: v => String(Math.round(v)), q: "La charge d'exercice calculée par ta montre à partir de ton cœur. Elle n'a pas la même échelle que celle d'Intervals, qui sert à suivre ta forme : ne compare pas les deux."},
  te: {n: 'Effet aérobie', v: a => a.g?.te, f: v => dec1(v) + ' sur 5', q: "L'effet d'entraînement aérobie de Garmin : ce que la séance apporte à ton endurance. Entre 2 et 3, elle entretient ; entre 3 et 4, elle fait progresser ; à 5, c'est trop."},
  tea: {n: 'Effet anaérobie', v: a => a.g?.tea, f: v => dec1(v) + ' sur 5', q: "L'effet d'entraînement anaérobie de Garmin : ce que les efforts courts et intenses apportent à ta vitesse. Proche de 0 sur un footing, c'est normal."},
  load: {n: 'Charge Intervals', v: a => a.icu_training_load, f: v => String(Math.round(v)), q: "Un score qui mélange la durée et l'intensité de la séance. C'est lui qui fait bouger ta forme et ta fatigue."},
  rpe: {n: 'RPE', v: a => a.icu_rpe, f: v => v + ' sur 10', q: "L'effort que tu as ressenti, de 1 (très facile) à 10 (à fond). C'est ta note, et elle capte ce que la montre ne voit pas : chaleur, stress, jambes lourdes."},
};
function actStat(k, id) {
  const a = (D?.activities || []).find(x => String(x.id) === id), m = AK[k]; if (!a || !m) return null;
  const gym = a.type === 'WeightTraining', v = m.v(a), rs = runSettings();
  const l = (D?.activities || []).filter(x => (gym ? x.type === 'WeightTraining' : isRun(x)) && m.v(x) != null && m.v(x) > 0 && dOf(x) <= dOf(a)).sort((x, y) => String(x.start_date_local).localeCompare(String(y.start_date_local)));
  const last = l.slice(-12), before = last.filter(x => x.id !== a.id), av = mean(before.map(m.v)), rank = l.filter(x => m.low ? m.v(x) < v : m.v(x) > v).length + 1;
  const toi = [];
  if (before.length >= 3) toi.push(`Ta moyenne sur les ${before.length} ${gym ? 'séances' : 'sorties'} d'avant est de <b>${m.f(av)}</b>.`);
  if (k === 'dur' || k === 'dist' || k === 'dp' || k === 'load') { if (rank <= 5 && l.length > 8) toi.push(rank === 1 ? 'C\'est ton record des 12 derniers mois.' : `C'est ta ${rank}e plus grosse valeur sur 12 mois.`); }
  if ((k === 'hr' || k === 'hrmax') && rs.max) { const z = rs.zones ? rs.zones.findIndex(b => v <= b) : -1; toi.push(`Ça représente ${Math.round(v / rs.max * 100)} % de ta FC max${rs.zones && !gym ? `, en zone ${z < 0 ? 5 : Math.min(5, z + 1)}` : ''}.`); }
  if (k === 'pace') { const ke = a.moving_time / (a.distance / 1000 + (a.total_elevation_gain || 0) / 100); if ((a.total_elevation_gain || 0) >= 50) toi.push(`Corrigée du relief, elle vaut environ <b>${paceStr(ke)}</b> sur le plat (en comptant 100 m de montée pour 1 km).`); if (a.average_heartrate) toi.push(`Tu l'as tenue à ${Math.round(a.average_heartrate)} bpm. La même allure avec un cœur plus bas, c'est un progrès.`); }
  if (k === 'load') { const c = lastOf(wellSerie('ctl')); if (c?.v) toi.push(`C'est environ ${nb(v / c.v, 1)} fois ta charge quotidienne habituelle.`); }
  if (k === 'cal' && !gym && a.moving_time) toi.push(`Soit environ ${Math.round(v / (a.moving_time / 3600))} kcal par heure.`);
  if (k === 'rpe') toi.push(v >= 8 ? 'Séance dure : prévois un ou deux jours faciles derrière.' : v <= 4 ? 'Effort facile, parfait pour un footing.' : 'Effort moyen. Si c\'était un footing, ralentis un peu la prochaine fois.');
  return {titre: m.n, sub: `${a.name || 'Activité'}, ${dayLabel(dOf(a))}`, val: m.f(v), quoi: m.q, toi,
    chartT: `Tes ${last.length} dernières ${gym ? 'séances' : 'sorties'} jusqu'à celle-ci`, chart: last.length > 1 ? barChart(last.map(x => ({l: shortD(dOf(x)), v: m.v(x), on: x.id === a.id, t: k === 'dist' ? nb(m.v(x) / 1000, 1) : k === 'dur' ? (m.v(x) >= 3600 ? dur(m.v(x)) : Math.round(m.v(x) / 60) + '′') : k === 'pace' ? paceStr(m.v(x)).replace('/km', '') : nb(m.v(x))}))) : null,
    limite: k === 'pace' ? 'Ici, une barre plus haute veut dire plus lent.' : k === 'cal' ? 'La marge d\'erreur d\'une montre est grande : garde l\'ordre de grandeur, pas le chiffre exact.' : k === 'cad' ? 'Elle baisse naturellement en montée et quand tu marches. Il n\'y a pas de chiffre magique.' : k === 'hrmax' ? 'Un pic très court et isolé peut être un raté du capteur au poignet.' : null,
    q: `Dans ma séance « ${a.name || a.type} » de ${dayLabel(dOf(a))}, ${m.n.toLowerCase()} : ${m.f(v)}. Qu'est-ce que ça dit de ma séance ?`};
}

// ---------- Badge et chaussures ----------
function badgeStat(i) {
  const P = progressData(), b = P.badges[i], g = P.goals[i]; if (!b) return null;
  const pc = Math.min(100, Math.floor(g[0] / g[1] * 100));
  return {titre: b[1], sub: 'Badge', val: b[2] ? 'Gagné' : pc + ' %', etat: b[2] ? ['Bravo', EC.ok] : ['En cours', EC.mid], quoi: g[3],
    toi: `Tu es à <b>${g[2](g[0])}</b> pour un objectif de ${g[2](g[1])}.`, extra: `<div class="prog"><i style="width:${pc}%"></i></div>`, q: `Comment je peux gagner le badge « ${b[1]} » sans me cramer avant ma course ?`};
}
function shoeStat(i) {
  const s = SHOES[i]; if (!s) return null;
  const wk = mean(weeksBack(5).slice(0, 4).map(x => weekStats(x).km)), left = 800 - s.km;
  return {titre: s.nom, sub: 'Chaussures', val: nb(s.km), unit: 'km', etat: s.km >= 700 ? ['Usure avancée', EC.bad] : s.km >= 550 ? ['Bientôt à remplacer', EC.mid] : ['En forme', EC.ok],
    quoi: "L'app additionne tes kilomètres de course. En s'usant, la mousse amortit moins et les crampons accrochent moins bien.",
    toi: left > 0 && wk ? `À ton rythme actuel (${nb(wk)} km par semaine), il te reste environ <b>${plur(Math.round(left / wk), 'semaine')}</b> avant 800 km.` : left <= 0 ? 'Tu as dépassé 800 km : regarde la semelle et change si elle est lisse ou tassée.' : '',
    limite: "800 km est un repère, pas une limite : ça dépend du modèle, de ton poids et du terrain. Rode une nouvelle paire au moins 50 km avant la course."};
}

function statSheet(key) {
  const [k, a, b] = key.split(':');
  const o = k === 'wk' ? weekStat(a, b) : k === 'act' ? actStat(a, b) : k === 'badge' ? badgeStat(+a) : k === 'shoe' ? shoeStat(+a) : STAT[k]?.();
  if (!o) return;
  openSheet(statPage(o).replace(/ (%|bpm|km|m|h|ms|kg)(?![\wà-ÿ])/g, '\u00a0$1'), true); $('#sheet').dataset.stat = key;
}
function statAction(el) {
  const x = el.dataset.x;
  if (x === 'stat') { haptic(); return statSheet(el.dataset.k); }
  if (x === 'stat-ask') return chatSheet(el.dataset.q);
  if (x === 'stat-profil') {
    const p = LS.get('profil', {}), top = $('#sheet .sheet').scrollTop; p[el.dataset.f] = el.dataset.f === 'age' ? +el.dataset.val : el.dataset.val; LS.set('profil', p); haptic();
    statSheet('vo2'); $('#sheet .sheet').scrollTop = top; return render();
  }
}
// Clavier : Entrée ou Espace ouvre une case comme un bouton.
document.addEventListener('keydown', e => {
  if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.matches?.('[role=button]')) return;
  e.preventDefault(); e.target.click();
});

// ---------- Pas de zoom sur téléphone (la carte garde le sien) ----------
if (navigator.maxTouchPoints > 1) {
  const onMap = e => e.target.closest?.('.leaflet-container');
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), {passive: false});
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !onMap(e) && e.cancelable) e.preventDefault(); }, {passive: false});
}
