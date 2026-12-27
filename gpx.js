'use strict';
/* Parcours GPX : lecture du fichier sur le téléphone, nettoyage, adaptation d'une séance
   dans Intervals.icu, et chemin vers la montre Garmin.
   Le fichier n'est envoyé nulle part, sauf quand l'utilisateur le partage lui-même. */

const RT_STEP = 10;        // mètres entre deux points du profil d'altitude
const RT_MAX_PTS = 1500;   // points gardés par parcours
const kmStr = m => (m / 1000).toFixed(1).replace('.', ',');
const routes = () => LS.get('routes', []);
const routeById = id => routes().find(r => r.id === id);
const routeFor = e => e?.id ? routeById(LS.get('route_links', {})[e.id]) : null;
function linkRoute(evId, routeId) {
  const l = LS.get('route_links', {});
  if (routeId) l[evId] = routeId; else delete l[evId];
  LS.set('route_links', l);
}
function saveRoutes(list) {
  try { LS.set('routes', list); }
  catch (e) { throw new Error('Mémoire du téléphone pleine : supprime un ancien parcours.'); }
}

// ---------- Lecture du fichier ----------
function meters(a, b) {
  const k = Math.PI / 180, s = Math.sin((b[0] - a[0]) * k / 2), t = Math.sin((b[1] - a[1]) * k / 2);
  return 12742000 * Math.asin(Math.sqrt(s * s + Math.cos(a[0] * k) * Math.cos(b[0] * k) * t * t));
}
function cumDist(pts) {
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + meters(pts[i - 1], pts[i]));
  return d;
}
const trackLen = pts => { const d = cumDist(pts); return d[d.length - 1]; };

function parseGPX(text, fileName) {
  const doc = new DOMParser().parseFromString(text.replace(/^\uFEFF/, '').trimStart(), 'application/xml');
  const tags = (el, n) => [...el.getElementsByTagNameNS('*', n)];
  if (doc.querySelector('parsererror') || !/^gpx$/i.test(doc.documentElement.localName)) throw new Error("Ce fichier n'est pas un GPX lisible.");
  const child = (el, n) => [...el.children].find(c => c.localName === n)?.textContent.trim() || '';
  const point = el => {
    const la = parseFloat(el.getAttribute('lat')), lo = parseFloat(el.getAttribute('lon')), z = parseFloat(child(el, 'ele'));
    return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo, isFinite(z) ? z : null] : null;
  };
  const read = (el, n) => {
    const out = [];
    tags(el, n).forEach(p => { const q = point(p), l = out[out.length - 1]; if (q && !(l && l[0] === q[0] && l[1] === q[1])) out.push(q); });
    return out;
  };
  const cands = [...tags(doc, 'trk').map(t => ({el: t, pts: read(t, 'trkpt')})), ...tags(doc, 'rte').map(t => ({el: t, pts: read(t, 'rtept')}))].filter(c => c.pts.length > 1);
  if (!cands.length) throw new Error('Aucun tracé dans ce GPX (seulement des points isolés ?).');
  const best = cands.map(c => ({...c, len: trackLen(c.pts)})).sort((a, b) => b.len - a.len)[0];
  if (best.len < 200) throw new Error('Tracé trop court pour une séance.');
  const meta = tags(doc, 'metadata')[0];
  const name = (child(best.el, 'name') || (meta && child(meta, 'name')) || fileName.replace(/\.(gpx|xml)$/i, '')).replace(/[-_ ]\d{6,}$/, '').replace(/\s+/g, ' ').slice(0, 60) || 'Parcours';
  const wpts = tags(doc, 'wpt').map(w => ({p: point(w), n: child(w, 'name').slice(0, 60)})).filter(w => w.p && w.n).slice(0, 40).map(w => [+w.p[0].toFixed(5), +w.p[1].toFixed(5), w.n]);
  // Openrunner met le numéro du parcours à la fin du nom : on garde le lien vers sa page.
  const or = /openrunner/i.test(doc.documentElement.getAttribute('creator') || '') && /-(\d{6,})$/.exec(child(best.el, 'name'));
  return {name, wpts, pts: best.pts, autres: cands.length - 1, or: or ? or[1] : null};
}

// ---------- Profil, D+ et montées ----------
// Altitudes manquantes comblées entre deux points connus. null si le fichier n'a pas de vraie altitude.
function fillEle(pts) {
  const known = pts.map((p, i) => p[2] != null ? i : -1).filter(i => i >= 0);
  if (known.length < pts.length / 2 || new Set(known.map(i => pts[i][2])).size < 2) return null;
  let k = 0;
  return pts.map((p, i) => {
    if (p[2] != null) return p[2];
    while (k < known.length - 1 && known[k + 1] < i) k++;
    const a = known[k], b = known[k + 1];
    if (i < a || b == null) return pts[a][2];
    return pts[a][2] + (pts[b][2] - pts[a][2]) * (i - a) / (b - a);
  });
}
function resample(dist, val, step) {
  const out = [], total = dist[dist.length - 1]; let j = 0;
  for (let x = 0; x <= total; x += step) {
    while (j < dist.length - 2 && dist[j + 1] < x) j++;
    out.push(val[j] + (val[j + 1] - val[j]) * Math.min(1, (x - dist[j]) / ((dist[j + 1] - dist[j]) || 1)));
  }
  return out;
}
const smooth = (a, w) => a.map((_, i) => avg(a.slice(Math.max(0, i - w), i + w + 1)));
// Suite des creux et des sommets, en ignorant les ondulations plus petites que « seuil » mètres.
function extrema(e, seuil) {
  const out = []; let lo = 0, hi = 0, dir = 0;
  for (let i = 1; i < e.length; i++) {
    if (dir >= 0 && e[i] > e[hi]) hi = i;
    if (dir <= 0 && e[i] < e[lo]) lo = i;
    if (dir >= 0 && e[hi] - e[i] >= seuil) { out.push(hi); dir = -1; lo = i; }
    else if (dir <= 0 && e[i] - e[lo] >= seuil) { out.push(lo); dir = 1; hi = i; }
  }
  if (dir) out.push(dir > 0 ? hi : lo);
  return out;
}
function slopes(e, sign) {
  const x = extrema(e, 15), out = [];
  for (let i = 1; i < x.length; i++) {
    const g = (e[x[i]] - e[x[i - 1]]) * sign, len = (x[i] - x[i - 1]) * RT_STEP;
    if (g >= 40 && g / len >= 0.04) out.push({a: x[i - 1] * RT_STEP, b: x[i] * RT_STEP, g: Math.round(g), p: Math.round(g / len * 100)});
  }
  return out;
}
function routeStats(pts) {
  const dist = cumDist(pts), total = dist[dist.length - 1], ele = fillEle(pts);
  const s = {m: Math.round(total), boucle: meters(pts[0], pts[pts.length - 1]) < 200};
  if (!ele) return {...s, dp: null, dm: null, prof: null, up: [], down: []};
  const e = smooth(resample(dist, ele, RT_STEP), 3), x = extrema(e, 3);
  let dp = 0, dm = 0;
  for (let i = 1; i < x.length; i++) { const d = e[x[i]] - e[x[i - 1]]; if (d > 0) dp += d; else dm -= d; }
  const n = 240;
  return {...s, dp: Math.round(dp / 10) * 10, dm: Math.round(dm / 10) * 10, min: Math.round(Math.min(...ele)), max: Math.round(Math.max(...ele)),
    prof: Array.from({length: n}, (_, i) => Math.round(e[Math.round(i / (n - 1) * (e.length - 1))])), up: slopes(e, 1), down: slopes(e, -1)};
}
function lighten(pts) {
  const r = p => [+p[0].toFixed(5), +p[1].toFixed(5), p[2] == null ? null : Math.round(p[2] * 10) / 10];
  if (pts.length <= RT_MAX_PTS) return pts.map(r);
  const d = cumDist(pts), step = d[d.length - 1] / (RT_MAX_PTS - 1), out = []; let next = 0;
  pts.forEach((p, i) => { if (d[i] >= next || i === pts.length - 1) { out.push(r(p)); next = d[i] + step; } });
  return out;
}

// Temps estimé d'après ses sorties vallonnées, en km-effort (1 km ou 100 m de D+)
function routeTime(r) {
  if (r.dp == null) return null; // sans altitude, l'estimation serait trop optimiste
  const lthr = runSettings().lthr;
  const eff = a => a.distance / 1000 + (a.total_elevation_gain || 0) / 100;
  const all = (D?.activities || []).filter(a => isRun(a) && !/walk|hike/i.test(a.type) && a.distance > 4000 && a.moving_time >= 2400 && !(lthr && a.average_heartrate > lthr * 0.92))
    .sort((a, b) => dOf(b).localeCompare(dOf(a)));
  const hilly = all.filter(a => (a.total_elevation_gain || 0) / (a.distance / 1000) >= 20);
  const flat = r.dp / (r.m / 1000) < 15;
  const ref = (flat ? all : hilly.length >= 3 ? hilly : all).slice(0, 8);
  if (ref.length < 3) return null;
  const v = ref.map(a => eff(a) / (a.moving_time / 3600)).sort((a, b) => a - b);
  const e = r.m / 1000 + r.dp / 100;
  return {sec: Math.max(300, Math.round(e / v[Math.floor((v.length - 1) / 2)] * 12) * 300), n: ref.length}; // arrondi à 5 min
}

// ---------- Adaptation d'une séance ----------
const nextRuns = () => workouts().filter(w => !isGym(w) && RUN_TYPES.includes(w.type || 'Run') && dOf(w) >= today() && daysBetween(today(), dOf(w)) <= 21);
const planSec = e => splitDesc(e.description).blocks.reduce((t, b) => t + b.reps * b.steps.reduce((x, s) => x + s.sec, 0), 0) || e.moving_time || 0;
const planDp = e => +((/(\d{2,4})\s*D\+/.exec(e.name || '') || [])[1] || 0);
const souple = e => ['ef', 'sl'].includes(typeOf(e)); // durée libre ; côtes et qualité gardent leur structure
const minTxt = sec => { const m = Math.round(sec / 60); return m < 60 ? `${m}'` : m % 60 ? `${Math.floor(m / 60)}h${pad(m % 60)}` : `${m / 60}h`; };

function splitRaw(desc) {
  const L = String(desc || '').replace(/\r/g, '').split('\n');
  let i = L.findIndex(l => /^\s*-\s/.test(l) || /^\s*(warmup|cooldown|main ?set)\s*$/i.test(l) || /\s\d+x\s*$/i.test(l));
  if (i === -1) return {text: L.join('\n').trim(), steps: ''};
  if (i > 0 && L[i - 1].trim() && !/[.!?:)]$/.test(L[i - 1].trim())) i--;
  return {text: L.slice(0, i).join('\n').trim(), steps: L.slice(i).join('\n').trim()};
}
const stripRoute = text => text.split('\n').filter(l => !/^(Parcours GPX|Montée \d+) :/.test(l)).join('\n').trim();
function routeText(r, est) {
  const facts = [`${kmStr(r.m)} km`, r.dp != null ? `${r.dp} D+` : '', est ? `environ ${minTxt(est.sec)}` : ''].filter(Boolean).join(', ');
  return [`Parcours GPX : ${r.name}, ${facts}.`, ...r.up.slice().sort((a, b) => b.g - a.g).slice(0, 5).sort((a, b) => a.a - b.a).map((c, i) => `Montée ${i + 1} : km ${kmStr(c.a)} à ${kmStr(c.b)}, +${c.g} m à ${c.p} %.`)].join('\n');
}
// Change la durée totale en jouant sur la plus longue étape hors répétitions. null si ce n'est pas possible.
function stretchSteps(steps, delta) {
  const L = steps.split('\n'); let rep = false, best = null;
  L.forEach((l, i) => {
    const m = /^(\s*-\s*)((?:\d+(?:\.\d+)?(?:h|min|m|s)\s*)+)(?=\s|$|\d)(.*)$/.exec(l);
    if (/^\s*-\s/.test(l)) { if (m && !rep) { const sec = parseDur(m[2]); if (!best || sec > best.sec) best = {i, sec, m}; } }
    else if (l.trim()) rep = /\d+\s*x\s*$/i.test(l);
  });
  if (!best || best.sec + delta < 600) return null;
  L[best.i] = `${best.m[1]}${Math.round((best.sec + delta) / 60)}m ${best.m[3].trim()}`.trimEnd();
  return L.join('\n');
}
function adaptEvent(ev, r, est, duree) {
  const x = {...ev}, {text, steps} = splitRaw(ev.description), plan = planSec(ev);
  let body = steps;
  if (duree && souple(ev) && Math.abs(duree - plan) >= 60) {
    if (steps) { body = stretchSteps(steps, duree - plan); if (body == null) throw new Error("Je ne peux pas changer la durée de cette séance toute seule. Passe par le coach."); }
    x.moving_time = duree;
    const old = minTxt(plan); // « Sortie longue 2h » devient « Sortie longue 1h45 »
    x.name = x.name.replace(new RegExp(`(^|\\s)${old}(?=$|[\\s,(])`), `$1${minTxt(duree)}`);
  }
  if (r.dp != null) x.name = x.name.replace(/~?\s?\d{2,4}\s*D\+/, `~${r.dp} D+`);
  x.description = [[stripRoute(text), routeText(r, est)].filter(Boolean).join('\n'), body].filter(Boolean).join('\n\n');
  return x;
}
function routeAdvice(ev, r, est) {
  const out = [], plan = planSec(ev), t = typeOf(ev), pk = r.dp != null ? r.dp / (r.m / 1000) : null;
  if (est && plan && est.sec > plan * 1.15) out.push(`Plus long que prévu : environ ${dur(est.sec)} au lieu de ${dur(plan)}.`);
  if (est && plan && est.sec < plan * 0.85) out.push(`Plus court que prévu : environ ${dur(est.sec)} au lieu de ${dur(plan)}.`);
  const longest = Math.max(0, ...(D?.activities || []).filter(a => isRun(a) && daysBetween(dOf(a), today()) <= 42).map(a => a.moving_time || 0));
  if (est && longest && est.sec > longest * 1.2) out.push(`C'est nettement plus long que ta plus longue sortie des 6 dernières semaines (${dur(longest)}) : prends un parcours plus court, ou coupe.`);
  if (t === 'cote') {
    const rep = splitDesc(ev.description).blocks.filter(b => b.reps > 1).flatMap(b => b.steps).reduce((m, s) => s.lvl > 1 ? Math.max(m, s.sec) : m, 0);
    const c = r.up.find(u => u.g >= Math.max(15, rep / 3600 * 800));
    out.push(c ? `Fais tes répétitions dans la montée du km ${kmStr(c.a)} (+${c.g} m à ${c.p} %). La structure de la séance ne change pas.` : 'Aucune montée assez longue pour tes répétitions sur ce parcours.');
  } else if (t === 'qual') out.push(pk > 15 ? "Trop vallonné pour tenir tes allures : garde un parcours plat pour cette séance." : 'La structure et les allures de la séance ne changent pas.');
  else {
    const pd = planDp(ev);
    if (r.dp != null && pd && r.dp > pd * 1.25) out.push(`${r.dp - pd} m de D+ de plus que prévu : marche dans les pentes raides et reste au cardio.`);
    else if (r.dp != null && pd && r.dp < pd * 0.75) out.push(`${pd - r.dp} m de D+ de moins que prévu.`);
    else if (t === 'ef' && pk > 25) out.push('Beaucoup de relief pour un footing facile : pilote au cardio, pas à l\'allure.');
    const big = r.down.slice().sort((a, b) => b.g - a.g)[0];
    if (big && big.g >= 150) out.push(`Descente de ${big.g} m au km ${kmStr(big.a)} : petits pas, relâché, pour ménager les cuisses.`);
  }
  return out;
}

// ---------- Affichage ----------
let RT = null; // parcours ouvert : {id, ev, mode, busy}
function profilHTML(r) {
  if (!r.prof) return '';
  const W = 600, H = 170, B = 24, p = r.prof, mn = Math.min(...p), rg = Math.max(Math.max(...p) - mn, 40);
  const X = m => m / r.m * W, Y = v => H - B - 6 - (v - mn) / rg * (H - B - 34);
  const pt = i => [i / (p.length - 1) * W, Y(p[i])];
  const area = (a, b) => { const q = []; for (let i = a; i <= b; i++) q.push(pt(i).map(v => v.toFixed(1)).join(',')); return `M${pt(a)[0].toFixed(1)},${H - B}L${q.join('L')}L${pt(b)[0].toFixed(1)},${H - B}Z`; };
  const ix = m => Math.min(p.length - 1, Math.max(0, Math.round(m / r.m * (p.length - 1))));
  const step = [1, 2, 5, 10, 20, 50].find(s => r.m / 1000 / s <= 8) || 100;
  let ticks = '';
  for (let k = step; k * 1000 < r.m * 0.97; k += step) ticks += `<text x="${X(k * 1000).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="16" fill="var(--muted)">${k}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Profil d'altitude, de ${r.min} à ${r.max} m">
    <path d="${area(0, p.length - 1)}" fill="var(--t-sl)" opacity=".28"/>
    ${r.up.map(c => `<path d="${area(ix(c.a), ix(c.b))}" fill="var(--t-cote)" opacity=".7"/>`).join('')}
    <path d="M${p.map((_, i) => pt(i).map(v => v.toFixed(1)).join(',')).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>
    ${ticks}</svg><div class="legend"><span>${r.min} à ${r.max} m, distance en km</span>${r.up.length ? '<span><i style="background:var(--t-cote)"></i>Montées</span>' : ''}</div>`;
}
const routeFacts = r => `${kmStr(r.m)} km${r.dp != null ? ` · ${r.dp} D+` : ''}`;
const ROUTE_ICON = 'M6 19a2 2 0 1 0 0-.1M18 5a2 2 0 1 0 0-.1M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7';
const mini = r => { const n = Math.ceil(r.pts.length / 150); return svgTrace(r.pts.filter((_, i) => i % n === 0 || i === r.pts.length - 1)).replace('stroke-width="4"', 'stroke-width="14"'); };
const routeRow = (r, ev) => `<div class="act" data-x="gpx-open" data-id="${esc(r.id)}"${ev ? ` data-ev="${esc(ev)}"` : ''}><div class="mini">${mini(r)}</div><div style="flex:1;min-width:0"><div class="t">${esc(r.name)}</div><div class="m">${routeFacts(r)}</div></div><span class="muted">›</span></div>`;

// Carte de l'onglet Séances
function routesCardHTML() {
  const l = routes();
  return `<div class="card" id="gpxDrop"><div class="k">${icon(ROUTE_ICON)} Mes parcours GPX</div>
    ${l.length ? l.map(r => routeRow(r)).join('') : '<div class="muted small">Dépose un GPX : je calcule la distance, le D+ et les montées, j\'adapte ta séance, et je te guide pour l\'avoir sur ta montre.</div>'}
    <button class="btn" data-x="gpx-add">Déposer un GPX</button></div>`;
}
// Bas des cartes de séance
function routeForHTML(e, date) {
  if (!e.id || e.category !== 'WORKOUT' || isGym(e)) return '';
  const r = routeFor(e);
  if (r) return `<div class="rt-link">${routeRow(r, e.id)}</div>`;
  return date >= today() ? `<button class="btn ghost sm" data-x="gpx-pick" data-ev="${esc(e.id)}">Ajouter un parcours GPX</button>` : '';
}
function pickSheet(evId) {
  if (!routes().length) return chooseFile(evId);
  openSheet(`<div class="h2">Quel parcours ?</div><div class="card">${routes().map(r => routeRow(r, evId)).join('')}</div><button class="btn" data-x="gpx-add" data-ev="${esc(evId)}">Déposer un autre GPX</button>`);
}
function chooseFile(evId) {
  $('#gpxFile')?.remove();
  // Pas de filtre « accept » : l'app Fichiers de l'iPhone grise parfois les .gpx quand il y en a un.
  const i = document.createElement('input'); i.type = 'file'; i.id = 'gpxFile'; i.hidden = true;
  i.addEventListener('change', () => { if (i.files[0]) addFile(i.files[0], evId); i.remove(); });
  document.body.appendChild(i); i.click();
}
async function addFile(f, evId) {
  try {
    if (f.size > 25e6) throw new Error('Fichier trop lourd (25 Mo au plus).');
    const g = parseGPX(await f.text(), f.name), s = routeStats(g.pts);
    const r = {id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: today(), name: g.name, wpts: g.wpts, or: g.or, pts: lighten(g.pts), ...s};
    const same = routes().find(x => x.m === r.m && x.dp === r.dp && x.pts[0][0] === r.pts[0][0] && x.pts[0][1] === r.pts[0][1]);
    if (!same) saveRoutes([r, ...routes()]);
    else if (g.or && !same.or) saveRoutes(routes().map(x => x.id === same.id ? {...x, or: g.or} : x));
    haptic(); render(); routeSheet((same || r).id, evId);
    if (g.autres) toast(`Ce fichier contient ${g.autres + 1} tracés : j'ai pris le plus long.`);
  } catch (e) { toast(e.message); }
}
function bestEvent(r) {
  const est = routeTime(r), l = nextRuns(), linked = l.find(e => routeFor(e)?.id === r.id);
  if (linked || !est) return linked || l[0];
  return l.filter(souple).sort((a, b) => Math.abs(planSec(a) - est.sec) - Math.abs(planSec(b) - est.sec))[0] || l[0];
}
// Garmin réserve l'envoi direct de tracés aux entreprises agréées : on passe par Openrunner, relié à Garmin,
// ou par le site Garmin Connect sur ordinateur.
function montreHTML(r) {
  if (PROFIL.montre === 'Coros') return `<div class="card"><div class="k">Sur ta montre Coros</div>
      <div class="small">Le tracé passe par l'app Coros du téléphone :</div>
      <button class="btn ghost sm" data-x="gpx-share">Récupérer le fichier GPX</button>
      <ol class="small rt-ol"><li>Ouvre le fichier avec l'app <b>Coros</b>, puis touche <b>Save</b> (enregistrer).</li>
        <li>Dans l'app Coros, va dans <b>Explore</b>, puis la bibliothèque de parcours en haut à droite.</li>
        <li>Ouvre le parcours, touche <b>Sync with Your Device</b>, puis <b>Send</b>.</li></ol>
      <details class="small"><summary>Le jour J, sur la montre ›</summary><p>Maintiens le bouton retour pour ouvrir la boîte à outils, puis <b>Navigation</b>, et choisis ton parcours.</p></details></div>`;
  return garminHTML(r);
}
function garminHTML(r) {
  const link = (u, t, c) => `<a class="btn ${c}" href="${u}" target="_blank" rel="noopener">${t}</a>`;
  return `<div class="card"><div class="k">Sur ta montre Garmin</div>
      <div class="small">La séance arrive toute seule. Le tracé passe par Openrunner, relié à Garmin :</div>
      ${r.or ? link(`https://www.openrunner.com/route-details/${encodeURIComponent(r.or)}`, 'Ouvrir dans Openrunner', '')
        : `${link('https://www.openrunner.com/', 'Ouvrir Openrunner', '')}<button class="btn ghost sm" data-x="gpx-share">Récupérer le fichier GPX</button>`}
      <ol class="small rt-ol"><li>Une seule fois : Profil, « Applications et appareils », puis connecte <b>Garmin Connect</b>.</li>
        ${r.or ? '' : '<li>Nouveau parcours, « Importer une trace GPX », et choisis le fichier.</li>'}
        <li>Sur le parcours, touche l'icône de <b>montre</b>, puis « Envoyer vers Garmin Connect ».</li><li>Synchronise ta montre.</li></ol>
      <details class="small"><summary>Sur ordinateur, sans Openrunner ›</summary>
        <button class="btn ghost sm" data-x="gpx-share">Récupérer le fichier GPX</button>${link('https://connect.garmin.com/modern/courses', 'Ouvrir Garmin Connect', 'ghost sm')}
        <p>Connecte-toi, puis <b>Importer</b>, choisis le fichier et enregistre. Touche ensuite <b>Envoyer vers l'appareil</b> et synchronise ta montre.</p></details>
      <details class="small"><summary>Le jour J, sur la montre ›</summary><p>Ouvre l'activité et choisis ta séance. Maintiens <b>UP</b>, puis Navigation, Parcours, ton parcours. Appuie sur <b>START</b>.</p></details></div>`;
}
function routeSheet(id, evId) {
  const r = routeById(id); if (!r) return;
  const e = nextRuns().find(x => String(x.id) === String(evId)) || bestEvent(r);
  RT = {id, ev: e ? String(e.id) : null, mode: null, busy: false, msg: ''};
  const est = routeTime(r);
  const stats = [['Distance', kmStr(r.m) + ' km'], ['D+', r.dp != null ? r.dp + ' m' : '—'], ['Temps estimé', est ? minTxt(est.sec) : '—']];
  openSheet(`<div class="h2">${esc(r.name)}</div>
    <div class="map" id="map"></div>
    <div class="statgrid">${stats.map(s => `<div class="stat"><b>${s[1]}</b><span>${s[0]}</span></div>`).join('')}</div>
    <div class="card" style="margin-top:12px">${r.prof ? `<div class="k">Profil${r.eleEst ? ' (altitude estimée)' : ''}</div>${profilHTML(r)}
      ${r.up.length ? r.up.map((c, i) => `<div class="rt-up"><b>${i + 1}</b><span>km ${kmStr(c.a)} à ${kmStr(c.b)}</span><span>+${c.g} m</span><span>${c.p} %</span></div>`).join('') : '<div class="muted small">Pas de vraie montée.</div>'}`
      : `<div class="small">Ce GPX ne contient pas l'altitude.</div><button class="btn ghost sm" data-x="gpx-ele">Calculer le D+ (envoie le tracé à Open-Meteo)</button>`}
      <div class="tiny muted" style="margin-top:8px">${est ? `Temps estimé d'après ${est.n} de tes sorties récentes. ` : ''}${r.boucle ? 'Boucle.' : 'Départ et arrivée différents.'}</div></div>
    <div class="card" id="rtAdapt"></div>
    ${montreHTML(r)}
    <button class="btn ghost sm" data-x="gpx-del">Supprimer ce parcours</button>`);
  drawMap(r.pts, r.wpts);
  adaptRender();
}
function rtState() {
  const r = routeById(RT?.id), e = nextRuns().find(x => String(x.id) === RT?.ev), est = r && routeTime(r);
  if (!r || !e) return {r, est};
  const plan = planSec(e), can = souple(e) && est && Math.abs(est.sec - plan) >= 300;
  const mode = !can ? 'plan' : RT.mode || (est.sec > plan * 1.15 || est.sec < plan * 0.85 ? 'gpx' : 'plan');
  return {r, e, est, plan, can, mode};
}
function adaptRender() {
  const box = $('#rtAdapt'); if (!box) return;
  const {r, e, est, plan, can, mode} = rtState(), l = nextRuns();
  if (!e) { box.innerHTML = '<div class="k">Adapter ma séance</div><div class="muted small">Aucune séance de course prévue dans les 3 prochaines semaines.</div>'; return; }
  const done = routeFor(e)?.id === r.id, undo = LS.get('route_undo', {})[e.id];
  box.innerHTML = `<div class="k">Adapter ma séance</div>
    <select id="rtEv" aria-label="Séance à adapter">${l.map(x => `<option value="${esc(x.id)}" ${x === e ? 'selected' : ''}>${esc(dayLabel(dOf(x)))} · ${esc(x.name)}</option>`).join('')}</select>
    ${routeAdvice(e, r, est).map(t => `<div class="small rt-adv">${esc(t)}</div>`).join('')}
    ${can ? `<div class="seg" style="margin-top:12px"><button class="${mode === 'plan' ? 'on' : ''}" data-x="gpx-mode" data-m="plan">Garder ${minTxt(plan)}</button><button class="${mode === 'gpx' ? 'on' : ''}" data-x="gpx-mode" data-m="gpx">Passer à ${minTxt(est.sec)}</button></div>` : ''}
    <button class="btn" data-x="gpx-apply" ${RT.busy ? 'disabled' : ''}>${RT.busy ? 'Envoi…' : done ? 'Mettre à jour la séance' : 'Adapter la séance'}</button>
    ${RT.msg}
    ${done && undo ? '<button class="btn ghost sm" data-x="gpx-undo">Revenir à la séance d\'avant</button>' : ''}
    <button class="btn ghost sm" data-x="gpx-coach">En parler avec le coach</button>`;
  $('#rtEv').addEventListener('change', ev => { RT.ev = ev.target.value; RT.mode = null; RT.msg = ''; adaptRender(); });
}

// ---------- Écriture dans Intervals.icu ----------
async function rtWrite(fn, okMsg) {
  if (RT.busy) return;
  const st = RT; st.busy = true; st.msg = ''; adaptRender();
  try { const warn = await fn(); st.msg = `<div class="msg ${warn ? 'err' : 'ok'}">${esc(warn || okMsg)}</div>`; haptic(); }
  catch (e) { st.msg = `<div class="msg err">${esc(e instanceof TypeError ? 'Pas de connexion. Réessaie.' : e.message)}</div>`; }
  st.busy = false;
  await load();
  if (RT === st) adaptRender();
}
function rtApply() {
  const {r, e, est, mode} = rtState(); if (!e) return;
  return rtWrite(async () => {
    const now = evSnap(await api(`/athlete/0/events/${e.id}`)); // version à jour : le coach a pu la changer
    if (now.date < today()) throw new Error('Cette séance est passée.');
    if (planSec(now) !== planSec(e) || now.name !== e.name) throw new Error('La séance vient de changer. Vérifie-la, puis recommence.');
    const x = adaptEvent(now, r, est, mode === 'gpx' ? est.sec : 0), want = planSec(x);
    const res = await api(`/athlete/0/events/${e.id}`, {method: 'PUT', body: JSON.stringify(evBody(x))});
    const u = LS.get('route_undo', {});
    u[e.id] = {avant: routeFor(e) && u[e.id] ? u[e.id].avant : now, pose: res ? evSnap(res) : null};
    LS.set('route_undo', u); linkRoute(e.id, r.id);
    journal(`[Parcours app] ${x.name} (${now.date}) : ${r.name}, ${routeFacts(r)}`);
    if (structured(x) && res?.moving_time && Math.abs(res.moving_time - want) > 60) return `Séance modifiée, mais Intervals compte ${dur(res.moving_time)} au lieu de ${dur(want)}. Vérifie les étapes.`;
  }, 'Séance adaptée ✓ Elle part vers ta montre à la prochaine synchro.');
}
function rtUndo() {
  const {e} = rtState(), u = LS.get('route_undo', {}), s = e && u[e.id]; if (!s) return;
  return rtWrite(async () => {
    const now = evSnap(await api(`/athlete/0/events/${e.id}`));
    if (s.pose && !sameEv(now, s.pose)) throw new Error("La séance a été modifiée depuis : je n'y touche pas. Vois avec le coach.");
    await api(`/athlete/0/events/${e.id}`, {method: 'PUT', body: JSON.stringify(evBody(s.avant))});
    delete u[e.id]; LS.set('route_undo', u); linkRoute(e.id, null);
    journal(`[Parcours app] annulé : ${s.avant.name} (${s.avant.date})`);
  }, "Séance d'avant rétablie ✓");
}

// ---------- Altitude manquante (Open-Meteo, relief à 90 m) ----------
async function rtElevation() {
  const r = routeById(RT?.id); if (!r) return;
  toast('Calcul du relief…');
  try {
    const n = Math.min(300, r.pts.length), idx = [...new Set(Array.from({length: n}, (_, i) => Math.round(i / (n - 1) * (r.pts.length - 1))))], z = [];
    for (let i = 0; i < idx.length; i += 100) {
      const q = idx.slice(i, i + 100).map(k => r.pts[k]);
      const res = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${q.map(p => p[0]).join(',')}&longitude=${q.map(p => p[1]).join(',')}`);
      if (!res.ok) throw new Error();
      z.push(...(await res.json()).elevation);
    }
    const d = cumDist(r.pts), known = r.pts.map(p => [p[0], p[1], null]);
    let j = 0;
    known.forEach((p, i) => { while (j < idx.length - 2 && idx[j + 1] < i) j++; const a = idx[j], b = idx[j + 1]; p[2] = Math.round((z[j] + (z[j + 1] - z[j]) * (d[i] - d[a]) / ((d[b] - d[a]) || 1)) * 10) / 10; });
    const s = routeStats(known); if (s.dp == null) throw new Error();
    saveRoutes(routes().map(x => x.id === r.id ? {...x, ...s, pts: known, eleEst: true} : x));
    render(); routeSheet(r.id, RT.ev);
  } catch (e) { toast(e.message || "Relief indisponible pour l'instant. Réessaie plus tard."); }
}

// ---------- Fichier GPX ----------
function gpxFile(r) {
  const pts = r.pts.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ''}</trkpt>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Coach" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(r.name)}</name></metadata>\n<trk><name>${esc(r.name)}</name><trkseg>\n${pts}\n</trkseg></trk>\n</gpx>\n`;
  const file = r.name.normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-') || 'parcours';
  return new File([xml], file + '.gpx', {type: 'application/gpx+xml'});
}
async function shareRoute() {
  const r = routeById(RT?.id); if (!r) return;
  const f = gpxFile(r);
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({files: [f]})) { // « Enregistrer dans Fichiers »
    try { return await navigator.share({files: [f]}); }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('Fichier GPX téléchargé ✓');
}

// ---------- Actions ----------
function gpxAction(el) {
  const x = el.dataset.x, d = el.dataset;
  haptic();
  if (x === 'gpx-add') return chooseFile(d.ev);
  if (x === 'gpx-pick') return pickSheet(d.ev);
  if (x === 'gpx-open') return routeSheet(d.id, d.ev);
  if (x === 'gpx-mode') { RT.mode = d.m; RT.msg = ''; return adaptRender(); }
  if (x === 'gpx-apply') return void rtApply();
  if (x === 'gpx-undo') return void rtUndo();
  if (x === 'gpx-ele') return void rtElevation();
  if (x === 'gpx-share') return void shareRoute();
  if (x === 'gpx-coach') {
    const {r, e, est} = rtState(); if (!r) return;
    return chatSheet(`${e ? `Pour ma séance « ${e.name} » de ${dayLabel(dOf(e))}, j` : 'J'}'ai ce parcours. ${routeText(r, est)}\nQu'en penses-tu, faut-il adapter la séance ?`);
  }
  if (x === 'gpx-del') {
    if (!d.sure) { d.sure = '1'; el.textContent = 'Toucher encore pour supprimer'; return; }
    const id = RT.id, l = LS.get('route_links', {});
    Object.keys(l).forEach(k => { if (l[k] === id) delete l[k]; });
    LS.set('route_links', l); saveRoutes(routes().filter(r => r.id !== id));
    closeSheet(); return render();
  }
}
// Sur ordinateur : glisser le fichier n'importe où dans l'app
document.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', e => { const f = e.dataTransfer?.files[0]; if (f) { e.preventDefault(); addFile(f); } });
