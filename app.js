'use strict';
/* Coach : app iPhone (PWA) qui lit Intervals.icu en direct.
   Aucune clé ni donnée personnelle dans le code : la clé API est saisie dans l'app
   et reste dans le stockage local du téléphone. */

// ---------- Constantes ----------
const API = 'https://intervals.icu/api/v1';
const RACE_FALLBACK = {name: 'Trail des Glanum', date: '2027-02-28', info: '35 km · 1300 D+'};
const PLAN_START = '2026-11-30';
const RUN_TYPES = ['Run', 'TrailRun', 'VirtualRun', 'Hike', 'Walk'];
const JOURS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const JOURS_L = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const TYPES = {
  ef:    {label: 'Endurance',     color: 'var(--t-ef)',    icon: 'M4 17c3-6 5-6 8 0s5 6 8 0'},
  cote:  {label: 'Côtes',         color: 'var(--t-cote)',  icon: 'M3 20l6-9 4 5 3-4 5 8z'},
  qual:  {label: 'Qualité',       color: 'var(--t-qual)',  icon: 'M13 2L4 14h7l-1 8 9-12h-7z'},
  sl:    {label: 'Sortie longue', color: 'var(--t-sl)',    icon: 'M3 20l5-8 3 4 4-7 6 11zM12 4a2 2 0 1 0 0 .1'},
  salle: {label: 'Salle',         color: 'var(--t-salle)', icon: 'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12'},
  race:  {label: 'Course',        color: 'var(--t-race)',  icon: 'M5 21V4h11l-2 4 2 4H5'},
  note:  {label: 'Note',          color: 'var(--t-rest)',  icon: 'M5 4h14v12H9l-4 4z'},
};

const LIEUX = {
  lyon: {nom: 'Lyon', lat: 45.76, lng: 4.84, spots: {
    cote: 'Montées de Fourvière ou de la Croix-Rousse (rampes et escaliers).',
    sl: "Monts d'Or : boucles Mont Cindre / Mont Verdun pour le D+.",
    ef: "Berges du Rhône ou parc de la Tête d'Or, terrain souple.",
    qual: 'Berges du Rhône ou de la Saône : plat et sans arrêt.'}},
  alpilles: {nom: 'Alpilles / Montagnette', lat: 43.83, lng: 4.80, spots: {
    cote: 'Montagnette : chemins roulants à 6-10 %.',
    sl: 'Alpilles : sentiers autour de Saint-Rémy, le terrain de la course.',
    ef: 'Chemins plats de la plaine, terrain souple.',
    qual: 'Route ou chemin plat et roulant.'}},
  autre: {nom: 'Ailleurs', spots: {
    cote: 'Cherche une côte de 200-400 m à 6-10 %. Sinon : tapis incliné à 10-12 %.',
    sl: 'Le relief le plus proche : le D+ compte plus que les km.',
    ef: 'Terrain souple si possible, sans chercher la vitesse.',
    qual: 'Un parcours plat et sans arrêt (piste, berges, voie verte).'}},
};

// ---------- Utilitaires ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const dOf = e => String(e.start_date_local || e.date || '').slice(0, 10);
const dayLabel = s => { const d = parseD(s); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`; };
const dur = sec => { if (!sec) return ''; const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h${pad(m % 60)}` : `${m} min`; };
const km = m => m ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : '';
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
const monday = d => { const x = parseD(typeof d === 'string' ? d : ymd(d)); const w = (x.getDay() + 6) % 7; return addDays(x, -w); };
const icon = (path, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}"><path d="${path}"/></svg>`;
const LS = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

function getKey() { return localStorage.getItem('icu_key') || ''; }
async function api(path, opts = {}) {
  const r = await fetch(API + path, {
    ...opts,
    headers: {'Authorization': 'Basic ' + btoa('API_KEY:' + getKey()), 'Content-Type': 'application/json', ...(opts.headers || {})},
  });
  if (r.status === 401 || r.status === 403) throw new Error('Clé API refusée par Intervals.icu. Vérifie-la dans les réglages.');
  if (!r.ok) throw new Error(`Intervals.icu a répondu ${r.status}.`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// ---------- Données ----------
let D = LS.get('cache', null);
let view = 'today';
let loading = false;
let selDay = null;       // jour sélectionné dans la bande de la semaine (Aujourd'hui)
let weekOffset = 0;      // semaine affichée dans l'onglet Semaine
let libFilter = 'Tout';

async function load() {
  if (!getKey()) { render(); return; }
  if (loading) return;
  loading = true; setSync();
  try {
    const t = new Date();
    const [events, wellness, activities, athlete] = await Promise.all([
      api(`/athlete/0/events?oldest=${ymd(addDays(t, -70))}&newest=${ymd(addDays(t, 150))}`),
      api(`/athlete/0/wellness?oldest=${ymd(addDays(t, -70))}&newest=${ymd(t)}`),
      api(`/athlete/0/activities?oldest=${ymd(addDays(t, -365))}&newest=${ymd(addDays(t, 1))}`),
      api('/athlete/0').catch(() => null),
    ]);
    D = {events: events || [], wellness: wellness || [], activities: activities || [], athlete: athlete ? {sportSettings: athlete.sportSettings || []} : null, at: Date.now()};
    try { LS.set('cache', D); } catch (e) {} // mémoire pleine : on affiche quand même
  } catch (e) {
    D = D || {events: [], wellness: [], activities: [], at: 0};
    D.error = navigator.onLine ? e.message : 'Hors ligne : données de la dernière synchro.';
  }
  loading = false;
  render();
  loadMeteo();
}

const workouts = () => (D?.events || []).filter(e => e.category === 'WORKOUT').sort((a, b) => dOf(a).localeCompare(dOf(b)));
const evOn = date => (D?.events || []).filter(e => dOf(e) === date && (e.category === 'WORKOUT' || /^RACE/.test(e.category)));
const notes = () => (D?.events || []).filter(e => e.category === 'NOTE').sort((a, b) => dOf(b).localeCompare(dOf(a)));
const actsOn = date => (D?.activities || []).filter(a => dOf(a) === date);
const wellLast = () => { const w = (D?.wellness || []).filter(x => x.ctl != null); return w[w.length - 1]; };
const isGym = e => e.type === 'WeightTraining' || (e.tags || []).includes('salle') || /^salle|muscu/i.test(e.name || '');
const isRun = a => !a.type || RUN_TYPES.includes(a.type);

function race() {
  const r = (D?.events || []).filter(e => /^RACE/.test(e.category) && dOf(e) >= today()).sort((a, b) => dOf(a).localeCompare(dOf(b)))[0];
  if (r) { const m = /(\d+\s*km[^·\n]*)/i.exec(r.name || ''); return {name: (r.name || '').split('—')[0].trim(), date: dOf(r), info: m ? m[1].replace('/', '·') : RACE_FALLBACK.info}; }
  return RACE_FALLBACK.date >= today() ? RACE_FALLBACK : null;
}

function typeOf(e) {
  const n = (e.name || '').toLowerCase();
  if (/^RACE/.test(e.category || '')) return 'race';
  if (e.category === 'NOTE') return 'note';
  if (isGym(e)) return 'salle';
  if (/sortie longue|répétition|back.to.back/.test(n)) return 'sl';
  if (/côte|cote|montée|escalier|tapis|descente/.test(n)) return 'cote';
  if (/seuil|fartlek|rappel|30\/30|45\/15|test|vma|fractionn|progressif|cruise/.test(n)) return 'qual';
  return 'ef';
}
const T = e => TYPES[typeOf(e)];

function sourceFor(e) {
  const n = (e.name || '').toLowerCase(), B = window.BIBLIO || [];
  const by = c => B.find(b => b.code === c);
  if (isGym(e)) return /jambe|squat|bas du corps|séance a/.test(n) ? window.SALLE[0] : window.SALLE[1];
  if (/sprint/.test(n)) return by('cote-sprint');
  if (/seuil en montée/.test(n)) return by('seuil-montee');
  if (/côtes? longues?/.test(n)) return by('cote-longue');
  if (/côte|cote/.test(n)) return by('cote-1min');
  if (/escalier/.test(n)) return by('escaliers');
  if (/tapis/.test(n)) return by('tapis-incline');
  if (/descente/.test(n) && !/sortie longue/.test(n)) return by('descente-tech');
  if (/30\/30|fartlek 10x30/.test(n)) return by('30-30');
  if (/45\/15/.test(n)) return by('45-15');
  if (/fartlek/.test(n)) return by('fartlek-nature');
  if (/rappel/.test(n)) return by('rappel-allure');
  if (/progressif/.test(n)) return by('progressif');
  if (/sous-seuil/.test(n)) return by('sous-seuil');
  if (/seuil/.test(n)) return by(/\d+x\d+/.test(n) ? 'daniels-cruise' : 'seuil-continu');
  if (/sortie longue|répétition/.test(n)) return by(/bloc|ea/.test(n) ? 'sl-blocs' : 'sl-dplus');
  if (/ligne/.test(n)) return by('lignes');
  if (/footing|déblocage|récup/.test(n)) return by('ef-z2');
  return null;
}

// ---------- Lecture de la structure d'une séance (format Intervals.icu) ----------
function lvlFrom(target) {
  const t = String(target || '').toLowerCase();
  if (/intensity=rest|récup|rest/.test(t)) return 1;
  let m = /z(\d)/.exec(t); if (m) return Math.min(5, Math.max(1, +m[1]));
  m = /(\d+):(\d+)\s*-\s*(\d+):(\d+)\s*\/km/.exec(t);
  if (m) { const s = ((+m[1]) * 60 + (+m[2]) + (+m[3]) * 60 + (+m[4])) / 2; return s >= 300 ? 2 : s >= 275 ? 3 : s >= 258 ? 4 : 5; }
  m = /(\d+)\s*-\s*(\d+)\s*bpm/.exec(t);
  if (m) { const b = (+m[1] + +m[2]) / 2; return b < 145 ? 2 : b < 160 ? 3 : b < 170 ? 4 : 5; }
  if (/free|libre/.test(t)) return 4;
  return 2;
}
function prettyTarget(t) {
  return String(t || '').replace(/intensity=rest/i, 'récup').replace(/\bpace\b/i, '').replace(/\bHR\b/, 'cardio').replace(/^free$/i, 'libre, à fond régulier').replace(/bpm/i, 'bpm').trim();
}
function parseDur(tok) {
  let s = 0, m; const re = /(\d+(?:\.\d+)?)\s*(h|m(?!in)|min|s|')/g;
  while ((m = re.exec(tok))) s += (+m[1]) * (m[2] === 'h' ? 3600 : m[2] === 's' ? 1 : 60);
  return s;
}
function splitDesc(desc) {
  const lines = String(desc || '').replace(/\r/g, '').split('\n');
  const idx = lines.findIndex(l => /^\s*-\s/.test(l) || /^\s*(warmup|cooldown|main ?set)\s*$/i.test(l) || /\s\d+x\s*$/i.test(l));
  if (idx === -1) return {text: String(desc || '').trim(), blocks: []};
  let start = idx;
  if (start > 0 && lines[start - 1].trim() && !/[.!?:)]$/.test(lines[start - 1].trim())) start--;
  const text = lines.slice(0, start).join('\n').trim();
  const blocks = []; let cur = null;
  for (const raw of lines.slice(start)) {
    const l = raw.trim(); if (!l) continue;
    const st = /^-\s*(?:(\d+)\s*x\s+)?(.+)$/.exec(l);
    if (st) {
      if (!cur) { cur = {title: '', reps: 1, steps: []}; blocks.push(cur); }
      const body = st[2]; const dm = /^((?:\d+(?:\.\d+)?\s*(?:h|min|m|s|')\s*)+)(.*)$/.exec(body);
      const sec = dm ? parseDur(dm[1]) : 0; const target = dm ? dm[2] : body;
      cur.steps.push({sec, target: prettyTarget(target), lvl: lvlFrom(target), raw: body});
    } else {
      const rm = /^(.*?)\s*(\d+)\s*x\s*$/i.exec(l);
      let title = rm ? rm[1] : l;
      title = title.replace(/^warmup$/i, 'Échauffement').replace(/^cooldown$/i, 'Retour au calme').replace(/^main ?set$/i, 'Corps de séance');
      cur = {title, reps: rm ? +rm[2] : 1, steps: []}; blocks.push(cur);
    }
  }
  return {text, blocks: blocks.filter(b => b.steps.length)};
}
const ZC = ['', 'var(--z1)', 'var(--z2)', 'var(--z3)', 'var(--z4)', 'var(--z5)'];
function profileSVG(blocks) {
  const seq = [];
  blocks.forEach(b => { for (let r = 0; r < b.reps; r++) b.steps.forEach(s => seq.push(s)); });
  const tot = seq.reduce((a, s) => a + (s.sec || 60), 0);
  if (!tot || seq.length < 1) return '';
  const W = 600, H = 64; let x = 0;
  const rects = seq.map(s => { const w = (s.sec || 60) / tot * W; const h = 10 + s.lvl * 10.5; const r = `<rect x="${x.toFixed(1)}" y="${H - h}" width="${Math.max(w - .6, .8).toFixed(1)}" height="${h}" rx="2" fill="${ZC[s.lvl]}"/>`; x += w; return r; }).join('');
  return `<div class="profile"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Profil d'intensité">${rects}</svg></div>`;
}
function stepsHTML(blocks) {
  return `<div class="steps">${blocks.map(b => `<div class="blk">${b.title || b.reps > 1 ? `<div class="blk-t">${esc(b.title || 'Bloc')}${b.reps > 1 ? `<span class="rep">${b.reps}×</span>` : ''}</div>` : ''}
    ${b.steps.map(s => `<div class="st"><span class="zb" style="background:${ZC[s.lvl]}"></span><span class="d">${s.sec ? (s.sec < 60 ? s.sec + ' s' : s.sec % 60 ? Math.floor(s.sec / 60) + '′' + pad(s.sec % 60) : dur(s.sec)) : ''}</span><span>${esc(s.target || s.raw)}</span></div>`).join('')}</div>`).join('')}</div>`;
}

// ---------- Salle : liste d'exercices ----------
function parseGym(desc) {
  const lines = String(desc || '').split('\n');
  const ex = [], intro = [];
  lines.forEach(l => {
    const m = /^\s*(\d+)[.)]\s*(.+?)\s*(?::\s*(.+))?$/.exec(l);
    if (m) ex.push({nom: m[2], detail: m[3] || ''}); else if (l.trim()) intro.push(l.trim());
  });
  return {intro: intro.join('\n'), ex};
}
function gymHTML(e, date) {
  const g = parseGym(e.description);
  const key = 'gym:' + (e.id || date);
  const done = LS.get(key, []);
  const n = g.ex.length, k = done.filter(Boolean).length;
  return `${g.intro ? `<div class="desc small muted">${esc(g.intro)}</div>` : ''}
   ${n ? `<div class="k" style="margin-top:12px">Exercices <span class="sp"></span>${k}/${n}</div><div class="prog"><i style="width:${n ? k / n * 100 : 0}%"></i></div>
   ${g.ex.map((x, i) => `<div class="ex ${done[i] ? 'on' : ''}" data-gym="${esc(key)}" data-i="${i}"><span class="box">${done[i] ? '✓' : ''}</span><div><div class="nm">${esc(x.nom)}</div>${x.detail ? `<div class="dt">${esc(x.detail)}</div>` : ''}</div></div>`).join('')}` : ''}`;
}
function toggleGym(key, i) { const d = LS.get(key, []); d[i] = !d[i]; LS.set(key, d); haptic(); render(); }

// ---------- Lieu ----------
function lieu() { return LS.get('lieu', null); }
function lieuFresh() { const l = lieu(); return l && daysBetween(l.date, today()) <= 5 ? l : null; }
function spotFor(e) {
  const l = lieuFresh(); if (!l) return '';
  const t = typeOf(e); if (t === 'salle' || t === 'race' || t === 'note') return '';
  const L = LIEUX[l.id] || LIEUX.autre;
  const s = L.spots[t] || L.spots.ef;
  return `<div class="where">📍 <b>${esc(L.nom)}</b> · ${esc(s)}</div>`;
}
async function setLieu(id, geo) {
  const L = LIEUX[id]; LS.set('lieu', {id, date: today(), geo: geo || null});
  closeSheet(); render(); loadMeteo(true);
  try {
    const t = today();
    const cur = (await api(`/athlete/0/wellness/${t}`))?.comments || '';
    const line = `[Lieu app] ${L.nom}`;
    if (!cur.includes(line)) await api(`/athlete/0/wellness/${t}`, {method: 'PUT', body: JSON.stringify({id: t, comments: cur ? cur.trimEnd() + '\n' + line : line})});
    toast(`Lieu enregistré : ${L.nom}. Le coach en tient compte ce soir.`);
  } catch (e) { toast('Lieu gardé sur le téléphone (envoi au coach impossible pour l’instant).'); }
}
function geoLieu() {
  if (!navigator.geolocation) return toast('Localisation indisponible.');
  navigator.geolocation.getCurrentPosition(p => {
    const {latitude: a, longitude: b} = p.coords;
    let best = 'autre', bd = 1e9;
    for (const [id, L] of Object.entries(LIEUX)) if (L.lat) { const d = Math.hypot(L.lat - a, (L.lng - b) * Math.cos(a * Math.PI / 180)); if (d < bd) { bd = d; best = id; } }
    setLieu(bd < 0.45 ? best : 'autre', [+a.toFixed(2), +b.toFixed(2)]);
  }, () => toast('Localisation refusée. Choisis à la main.'), {timeout: 10000, maximumAge: 600000});
}
function lieuSheet() {
  openSheet(`<div class="h2">Où es-tu cette semaine ?</div><p class="muted small">Je te propose des endroits adaptés à chaque séance, et le coach adapte le plan (D+, terrain) dès ce soir.</p>
    <button class="btn" data-act="geo">${icon('M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 10.5a1.5 1.5 0 1 0 0-.1')} Me localiser</button>
    ${Object.entries(LIEUX).map(([id, L]) => `<button class="btn ghost" data-lieu="${id}">${esc(L.nom)}</button>`).join('')}`);
}

// ---------- Cartes de séance ----------
function pills(e) {
  const p = [];
  const d = e.moving_time || e.duration || e.icu_planned_moving_time;
  const t = T(e);
  p.push(`<span class="pill c" style="background:${t.color}">${esc(t.label)}</span>`);
  if (d) p.push(`<span class="pill">⏱ ${esc(dur(d))}</span>`);
  const dp = /(\d{3,4})\s*D\+/.exec(e.name || ''); if (dp) p.push(`<span class="pill">⛰ ${dp[1]} D+</span>`);
  if (e.distance && typeOf(e) !== 'cote') p.push(`<span class="pill">${esc(km(e.distance))}</span>`);
  if (e.icu_training_load) p.push(`<span class="pill">charge ${esc(e.icu_training_load)}</span>`);
  return p.join('');
}
function sessionCard(e, {label = '', full = true, date = dOf(e)} = {}) {
  const t = T(e);
  const done = date <= today() && actsOn(date).some(a => (a.type === 'WeightTraining') === isGym(e));
  const src = sourceFor(e);
  let body = '';
  if (typeOf(e) === 'salle') body = gymHTML(e, date);
  else {
    const {text, blocks} = splitDesc(e.description);
    body = `${text ? `<div class="desc">${esc(text)}</div>` : ''}${blocks.length ? profileSVG(blocks) : ''}${blocks.length ? (full ? stepsHTML(blocks) : `<details><summary class="muted small" style="margin-top:6px;cursor:pointer">Voir les étapes ›</summary>${stepsHTML(blocks)}</details>`) : ''}${spotFor(e)}`;
  }
  return `<div class="card sess" style="--tc:${t.color}">
    ${label ? `<div class="k">${label}<span class="sp"></span>${done ? '<span class="done-t">✓ faite</span>' : ''}</div>` : ''}
    <div class="sess-head"><div class="tico" style="background:${t.color}">${icon(t.icon)}</div><div style="flex:1;min-width:0"><div class="h2">${esc(e.name)}</div>${pills(e)}</div></div>
    ${body}
    ${typeOf(e) !== 'salle' && date >= today() && daysBetween(today(), date) <= 6 ? meteoHTML(date, e) : ''}${fuelHTML(e, date)}
    ${routeForHTML(e, date)}
    ${src ? `<div class="src">${icon('M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM20 17v4H6.5')}<div><b>Source :</b> ${esc(src.source)}<br><span class="muted">${esc(src.objectif)}</span></div></div>` : ''}
    ${e.id && e.category === 'WORKOUT' && date >= today() ? `<button class="btn ghost sm" data-x="chat-ev" data-id="${esc(e.id)}">Changer cette séance avec le coach</button>` : ''}
  </div>`;
}

// ---------- Vues ----------
function phaseOf(date) {
  const r = race(); if (!r) return '';
  const w = daysBetween(date, r.date) / 7;
  return w <= 2 ? 'Affûtage' : w <= 10.5 ? 'Spécifique trail' : 'Base';
}
function heroHTML() {
  const r = race(); if (!r) return '';
  const t = today(), n = daysBetween(t, r.date);
  const total = Math.max(1, daysBetween(PLAN_START, r.date)), pct = Math.min(100, Math.max(0, (1 - n / total) * 100));
  return `<div class="hero" data-x="race" style="cursor:pointer"><svg class="mtn" viewBox="0 0 200 90"><path d="M0 90L45 30l25 28 35-50 40 55 25-20 30 47z" fill="#fff"/></svg>
    <div class="lab">Objectif · ${esc(phaseOf(t))}</div><div class="name">${esc(r.name)}</div><div class="info">${esc(r.info)} · ${esc(dayLabel(r.date))}</div>
    <div class="big">J-${n} <small>· ${Math.floor(n / 7)} semaines</small></div>
    <div class="bar"><i style="width:${pct.toFixed(0)}%"></i></div>
    <div class="phases"><span>Base</span><span><b>Spécifique</b></span><span>Affûtage</span><span>🏁 Détails ›</span></div></div>`;
}
function weekStrip() {
  const m = monday(new Date()); const t = today(); const sel = selDay || t;
  let h = '<div class="week">';
  for (let i = 0; i < 7; i++) {
    const d = ymd(addDays(m, i)); const dd = parseD(d);
    const ev = evOn(d); const ac = actsOn(d);
    const dots = ev.map(e => `<span class="dot" style="background:${T(e).color}"></span>`).join('') || (ac.length ? '' : '');
    const ok = ac.length && d <= t;
    h += `<button class="wd ${d === t ? 'today' : ''} ${d === sel && d !== t ? 'sel' : ''}" data-day="${d}">${JOURS[dd.getDay()]}<b>${dd.getDate()}</b><span class="dots">${dots}${ok ? '<span class="chk">✓</span>' : ''}</span></button>`;
  }
  return h + '</div>';
}
function vToday() {
  const t = today(); const sel = selDay || t;
  let h = heroHTML() + alertsHTML() + recapHTML();
  const l = lieuFresh();
  h += `<div class="card" style="padding:12px">${weekStrip()}<div class="loc" style="margin-top:10px;align-items:center"><span class="pill" data-act="lieu" style="margin:0;cursor:pointer">📍 ${l ? esc((LIEUX[l.id] || LIEUX.autre).nom) : 'Où es-tu cette semaine ?'}</span><span class="sp" style="flex:1"></span>${weekTotalsInline(monday(new Date()))}</div></div>`;

  const la = lastActivity(); if (la) h += autoHTML(la, true);
  h += chatCardHTML();
  h += repeatBugHTML();

  // Une analyse écrite plus ancienne que la dernière séance est périmée : on ne l'affiche plus.
  const note = notes().find(n => dOf(n) <= addDaysStr(t, 1) && !(la && /^analyse/i.test(n.name || '') && dOf(n) < dOf(la)));
  if (note && daysBetween(dOf(note), t) <= 7) h += `<div class="card"><div class="k">${icon(TYPES.note.icon)} Mot du coach · ${esc(dayLabel(dOf(note)))}</div>${note.name ? `<div style="font-weight:800">${esc(note.name)}</div>` : ''}<div class="desc">${esc(note.description || '')}</div></div>`;

  const evs = evOn(sel);
  const lab = sel === t ? "Aujourd'hui" : JOURS_L[parseD(sel).getDay()] + ' ' + parseD(sel).getDate();
  if (evs.length) evs.forEach(e => h += sessionCard(e, {label: lab, date: sel}));
  else {
    const ac = actsOn(sel);
    h += `<div class="card"><div class="k">${esc(lab)}</div><div class="h2">${ac.length ? 'Séance hors plan ✓' : 'Repos 😌'}</div><div class="muted">${ac.length ? esc(ac.map(a => a.name).join(', ')) : 'Pas de séance prévue. Récupération, sommeil, mobilité.'}</div></div>`;
  }
  h += stretchHTML();
  if (sel === t) {
    const nxt = workouts().find(w => dOf(w) > t);
    if (nxt) h += sessionCard(nxt, {label: 'Prochaine · ' + dayLabel(dOf(nxt)), full: false});
    const w = wellLast(); if (w) h += `<div class="card"><div class="k">Forme du jour</div>${formeStats(w)}</div>`;
    if (evs.length || actsOn(t).length) h += `<button class="btn" data-go="retour">${icon('M4 20h4L19 9l-4-4L4 16z')} Donner mon retour</button>`;
  }
  return h;
}
const addDaysStr = (s, n) => ymd(addDays(parseD(s), n));
function weekTotalsInline(m) {
  const s = ymd(m), e = addDaysStr(s, 6);
  const plan = workouts().filter(w => dOf(w) >= s && dOf(w) <= e && !isGym(w));
  const tp = plan.reduce((a, w) => a + (w.moving_time || 0), 0);
  const tdn = (D?.activities || []).filter(a => dOf(a) >= s && dOf(a) <= e && isRun(a)).reduce((a, x) => a + (x.moving_time || 0), 0);
  return `<span class="small muted">${dur(tdn) || '0 min'} / ${dur(tp) || '—'} course</span>`;
}

function formeStats(w) {
  const tsb = Math.round((w.ctl ?? 0) - (w.atl ?? 0));
  let lab = 'Équilibré', col = 'var(--t-sl)';
  if (tsb < -25) { lab = 'Grosse fatigue'; col = 'var(--t-qual)'; }
  else if (tsb < -10) { lab = 'En charge'; col = 'var(--t-cote)'; }
  else if (tsb > 10) { lab = 'Frais'; col = 'var(--t-ef)'; }
  return `<div class="row">
    <div class="stat"><b>${Math.round(w.ctl ?? 0)}</b><span>Forme · CTL</span></div>
    <div class="stat"><b>${Math.round(w.atl ?? 0)}</b><span>Fatigue · ATL</span></div>
    <div class="stat"><b style="color:${col}">${tsb > 0 ? '+' : ''}${tsb}</b><span>Fraîcheur · TSB</span></div></div>
    <div style="margin-top:10px"><span class="pill c" style="background:${col}">${lab}</span>${w.hrv ? `<span class="pill">VFC ${Math.round(w.hrv)}</span>` : ''}${w.restingHR ? `<span class="pill">FC repos ${w.restingHR}</span>` : ''}${w.sleepSecs ? `<span class="pill">Sommeil ${dur(w.sleepSecs)}</span>` : ''}</div>`;
}

function vSemaine() {
  const m0 = monday(new Date());
  const m = addDays(m0, weekOffset * 7); const s = ymd(m), e = addDaysStr(s, 6);
  const t = today();
  // Vue d'ensemble jusqu'à la course
  const r = race();
  let h = '';
  if (r) {
    const weeks = []; let mm = addDays(m0, -14);
    while (ymd(mm) <= r.date) { weeks.push(ymd(mm)); mm = addDays(mm, 7); }
    const vol = weeks.map(ws => workouts().filter(w => dOf(w) >= ws && dOf(w) <= addDaysStr(ws, 6) && !isGym(w)).reduce((a, w) => a + (w.moving_time || 0), 0));
    const light = weeks.map(ws => workouts().some(w => dOf(w) >= ws && dOf(w) <= addDaysStr(ws, 6) && /allégée/i.test(w.name || '')));
    const max = Math.max(...vol, 3600);
    h += `<div class="card"><div class="k">Jusqu'à la course<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">course prévue / sem.</span></div><div class="overview">${weeks.map((ws, i) => {
      const off = Math.round(daysBetween(ymd(m0), ws) / 7); const taper = daysBetween(ws, r.date) < 14;
      return `<div data-week="${off}"><i class="${light[i] ? 'light' : ''} ${taper ? 'taper' : ''} ${off === weekOffset ? 'cur' : ''}" style="height:${Math.max(4, vol[i] / max * 70)}px"></i><span>${parseD(ws).getDate()}/${parseD(ws).getMonth() + 1}</span></div>`;
    }).join('')}</div><div class="legend"><span><i style="background:var(--t-sl)"></i>Charge</span><span><i style="background:var(--t-ef)"></i>Allégée</span><span><i style="background:var(--t-race)"></i>Affûtage</span></div></div>`;
  }
  // Semaine
  const plan = workouts().filter(w => dOf(w) >= s && dOf(w) <= e);
  const acts = (D?.activities || []).filter(a => dOf(a) >= s && dOf(a) <= e);
  const runP = plan.filter(w => !isGym(w)).reduce((a, w) => a + (w.moving_time || 0), 0);
  const runD = acts.filter(isRun).reduce((a, x) => a + (x.moving_time || 0), 0);
  const dplus = acts.filter(isRun).reduce((a, x) => a + (x.total_elevation_gain || 0), 0);
  const nbP = plan.length, nbD = new Set(acts.map(a => dOf(a))).size;
  const titre = weekOffset === 0 ? 'Cette semaine' : weekOffset === 1 ? 'Semaine prochaine' : weekOffset === -1 ? 'Semaine dernière' : `Semaine du ${parseD(s).getDate()} ${MOIS[parseD(s).getMonth()]}`;
  h += `<div class="wnav"><button data-wk="-1">‹</button><b>${titre}</b><button data-wk="1">›</button></div>`;
  h += `<div class="card"><div class="k">${esc(phaseOf(s))}<span class="sp"></span>${esc(dayLabel(s))} → ${esc(dayLabel(e))}</div>
    <div class="wsum"><div><b>${dur(runP) || '—'}</b>course prévue</div><div><b>${dur(runD) || '0'}</b>course faite</div><div><b>${Math.round(dplus)} m</b>D+ fait</div><div><b>${nbD}/${nbP}</b>séances</div></div>`;
  for (let i = 0; i < 7; i++) {
    const d = addDaysStr(s, i); const dd = parseD(d);
    const evs = evOn(d); const ac = actsOn(d);
    let body = evs.map(ev => {
      const st = d < t ? (ac.length ? ' <span class="done-t">✓</span>' : ' <span class="miss-t">· pas faite</span>') : (d === t && ac.length ? ' <span class="done-t">✓</span>' : '');
      return `<div class="it" data-ev="${esc(ev.id)}"><span class="bar2" style="background:${T(ev).color}"></span><div><div class="t">${esc(ev.name)}${st}</div><div class="m">${esc(T(ev).label)}${ev.moving_time ? ' · ' + esc(dur(ev.moving_time)) : ''}${ev.icu_training_load ? ' · charge ' + esc(ev.icu_training_load) : ''}</div></div></div>`;
    }).join('');
    ac.filter(a => !evs.length || !evs.some(ev => isGym(ev) === (a.type === 'WeightTraining'))).forEach(a => body += `<div class="it" data-act="${esc(a.id)}"><span class="bar2" style="background:var(--t-rest)"></span><div><div class="t">${esc(a.name || 'Activité')} <span class="done-t">✓</span></div><div class="m">hors plan · ${esc(dur(a.moving_time))}${a.distance ? ' · ' + esc(km(a.distance)) : ''}</div></div></div>`);
    if (!body) body = '<div class="muted small" style="padding-top:4px">Repos</div>';
    h += `<div class="day ${d === t ? 'today' : ''}"><div class="dn"><span>${JOURS[dd.getDay()]}</span><b>${dd.getDate()}</b>${d >= t ? meteoMini(d) : ''}</div><div class="w">${body}</div></div>`;
  }
  h += '</div>' + (s <= t ? `<button class="btn ghost sm" data-x="recap" data-s="${s}">📊 Voir le bilan de cette semaine</button>` : '');
  return h;
}

// ---------- Retour ----------
let R = null;
const R0 = () => ({date: today(), seance: '', fait: 'Oui', rpe: 6, douleur: 'Non', zone: '', forme: 3, com: ''});
function vRetour() {
  R = R || R0();
  const t = today(), y = addDaysStr(t, -1);
  const evs = evOn(R.date), acts = actsOn(R.date);
  const opts = [...evs.map(w => w.name), ...acts.map(a => a.name).filter(n => n && !evs.some(w => w.name === n)), 'Autre / séance libre'];
  if (!opts.includes(R.seance)) R.seance = opts[0];
  const seg = (f, vals, labels) => `<div class="seg">${vals.map((v, i) => `<button type="button" class="${String(R[f]) === String(v) ? 'on' : ''}" data-r="${f}" data-v="${esc(v)}">${esc(labels ? labels[i] : v)}</button>`).join('')}</div>`;
  const rpeCol = v => v <= 3 ? 'var(--z2)' : v <= 5 ? 'var(--t-sl)' : v <= 7 ? 'var(--z3)' : v <= 8 ? 'var(--z4)' : 'var(--z5)';
  const hist = LS.get('retours', []).slice(0, 5);
  return `<div class="card">
    <label style="margin-top:0">Jour</label>${seg('date', [t, y], ["Aujourd'hui", 'Hier'])}
    <label>Séance</label><select id="rSeance">${opts.map(o => `<option ${o === R.seance ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
    <label>Faite ?</label>${seg('fait', ['Oui', 'Partiel', 'Non'])}
    <label>Effort ressenti (RPE) <span class="muted">· ${R.rpe}/10</span></label>
    <div class="rpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(v => `<button type="button" class="${R.rpe === v ? 'on' : ''}" style="${R.rpe === v ? 'background:' + rpeCol(v) : ''}" data-r="rpe" data-v="${v}">${v}</button>`).join('')}</div>
    <div class="muted small" style="display:flex;justify-content:space-between;margin-top:4px"><span>très facile</span><span>maximal</span></div>
    <label>Douleur ?</label>${seg('douleur', ['Non', 'Légère', 'Forte'])}
    ${R.douleur !== 'Non' ? `<input type="text" id="rZone" placeholder="Où ? (genou, mollet, tibia…)" value="${esc(R.zone)}" style="margin-top:8px">` : ''}
    <label>Forme générale</label>${seg('forme', [1, 2, 3, 4, 5], ['😫', '😕', '😐', '🙂', '🔥'])}
    <label>Commentaire</label><textarea id="rCom" placeholder="Sensations, terrain, nutrition, sommeil…">${esc(R.com)}</textarea>
    <button class="btn" id="sendR">Envoyer au coach</button><div id="rmsg"></div>
  </div>
  ${hist.length ? `<div class="card"><div class="k">Derniers retours</div>${hist.map(x => `<div class="act" style="cursor:default"><div style="flex:1"><div class="t">${esc(x.seance)}</div><div class="m">${esc(dayLabel(x.date))} · ${esc(x.fait)}</div></div><span class="pill c" style="background:${rpeCol(x.rpe)};margin:0">RPE ${esc(x.rpe)}</span></div>`).join('')}</div>` : ''}
  <p class="muted small" style="padding:0 6px">Ton retour est enregistré dans Intervals.icu (commentaire du jour + RPE sur l'activité). Le coach le lit chaque soir pour adapter les 7 prochains jours.</p>`;
}
async function sendRetour() {
  const b = $('#sendR'), m = $('#rmsg');
  R.seance = $('#rSeance')?.value || R.seance; R.com = $('#rCom')?.value || ''; R.zone = $('#rZone')?.value || R.zone;
  b.disabled = true; b.textContent = 'Envoi…';
  const line = `[Retour app] ${R.seance} | Faite: ${R.fait} | RPE ${R.rpe}/10 | Douleur: ${R.douleur}${R.douleur !== 'Non' && R.zone ? ' (' + R.zone + ')' : ''} | Forme ${R.forme}/5${R.com.trim() ? ' | ' + R.com.trim().replace(/\n+/g, ' ') : ''}`;
  try {
    let cur = '';
    try { cur = (await api(`/athlete/0/wellness/${R.date}`))?.comments || ''; } catch (e) {}
    await api(`/athlete/0/wellness/${R.date}`, {method: 'PUT', body: JSON.stringify({id: R.date, comments: cur ? cur.trimEnd() + '\n' + line : line})});
    const acts = actsOn(R.date);
    const act = acts.find(a => a.name === R.seance) || acts.filter(isRun).pop() || acts.pop();
    let extra = '';
    if (act && act.id && R.fait !== 'Non') {
      try { await api(`/activity/${act.id}`, {method: 'PUT', body: JSON.stringify({icu_rpe: R.rpe, feel: 6 - R.forme})}); extra = ' RPE ajouté à ton activité.'; } catch (e) {}
    }
    const hist = LS.get('retours', []); hist.unshift({date: R.date, seance: R.seance, rpe: R.rpe, fait: R.fait}); LS.set('retours', hist.slice(0, 30));
    R = null; render();
    $('#rmsg').innerHTML = `<div class="msg ok">Retour envoyé au coach ✓${esc(extra)}</div>`;
  } catch (e) {
    b.disabled = false; b.textContent = 'Envoyer au coach';
    m.innerHTML = `<div class="msg err">${esc(e.message)} Ton texte est conservé, réessaie.</div>`;
  }
}

// ---------- Forme : stats façon montre ----------
const ZONE_COL = ['#94a3b8', '#3b82f6', '#22c55e', '#f59e0b', '#f97316', '#dc2626', '#7f1d1d'];
const ZONE_NOM = ['Z1 Récup', 'Z2 EF', 'Z3 Tempo', 'Z4 Seuil', 'Z5 VMA', 'Z6', 'Z7'];

function runSettings() {
  const ss = (D?.athlete?.sportSettings || []).find(s => (s.types || []).some(t => RUN_TYPES.includes(t))) || {};
  const acts = (D?.activities || []).filter(isRun);
  const maxSeen = Math.max(0, ...acts.map(a => a.max_heartrate || 0));
  const max = ss.max_hr || maxSeen || null;
  const lthr = ss.lthr || null;
  let zones = Array.isArray(ss.hr_zones) && ss.hr_zones.length ? ss.hr_zones.slice() : null;
  if (!zones && max) zones = [0.68, 0.8, 0.87, 0.93, 1].map(p => Math.round(p * max));
  return {max, maxSeen, lthr, zones, resting: wellLast()?.restingHR || null};
}
// Petites briques graphiques
function ring(pct, color, big, small, size = 104) {
  const r = 42, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<div class="ring" style="width:${size}px"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--soft)" stroke-width="10"/>
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>
    <div class="ring-c"><b>${big}</b><span>${small}</span></div></div>`;
}
function donut(parts, center, sub) {
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1; const r = 40, c = 2 * Math.PI * r; let off = 0;
  const arcs = parts.filter(p => p.v > 0).map(p => { const len = p.v / tot * c; const s = `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${p.c}" stroke-width="16" stroke-dasharray="${Math.max(len - 1.2, .5).toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 50 50)"/>`; off += len; return s; }).join('');
  return `<div class="donut"><svg viewBox="0 0 100 100">${arcs}</svg><div class="ring-c"><b>${center}</b><span>${sub}</span></div></div>`;
}
function gauge(val, min, max, bands, label, unit) {
  // demi-cercle avec bandes colorées et aiguille
  const ang = v => Math.PI * (1 - (Math.max(min, Math.min(max, v)) - min) / (max - min));
  const pt = (a, r) => [50 + r * Math.cos(a), 52 - r * Math.sin(a)];
  const arc = (v1, v2, col) => { const [x1, y1] = pt(ang(v1), 40), [x2, y2] = pt(ang(v2), 40); return `<path d="M${x1.toFixed(2)},${y1.toFixed(2)} A40,40 0 0 1 ${x2.toFixed(2)},${y2.toFixed(2)}" stroke="${col}" stroke-width="9" fill="none"/>`; };
  const [nx, ny] = pt(ang(val ?? min), 31);
  return `<div class="gauge"><svg viewBox="0 0 100 60">${bands.map(b => arc(b[0], b[1], b[2])).join('')}
    ${val != null ? `<line x1="50" y1="52" x2="${nx.toFixed(2)}" y2="${ny.toFixed(2)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="52" r="4" fill="var(--ink)"/>` : ''}</svg>
    <div class="g-v"><b>${val != null ? esc(val) : '—'}</b> <span>${esc(unit || '')}</span></div><div class="g-l">${esc(label)}</div></div>`;
}
function spark(vals, color, {h = 44, band = null} = {}) {
  const v = vals.map((x, i) => [i, x]).filter(p => p[1] != null);
  if (v.length < 2) return '<div class="muted small">Pas assez de données</div>';
  const n = vals.length, mn = Math.min(...v.map(p => p[1]), band ? band[0] : 1e9), mx = Math.max(...v.map(p => p[1]), band ? band[1] : -1e9), r = (mx - mn) || 1, W = 300;
  const X = i => i / (n - 1) * W, Y = y => h - 4 - (y - mn) / r * (h - 8);
  const d = v.map((p, k) => `${k ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  const last = v[v.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none">${band ? `<rect x="0" y="${Y(band[1])}" width="${W}" height="${Math.max(1, Y(band[0]) - Y(band[1]))}" fill="${color}" opacity=".12"/>` : ''}<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${X(last[0])}" cy="${Y(last[1])}" r="3.5" fill="${color}"/></svg>`;
}
const avg = a => { const v = a.filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const sd = a => { const v = a.filter(x => x != null); const m = avg(v); return v.length > 1 ? Math.sqrt(avg(v.map(x => (x - m) ** 2))) : 0; };

function zoneTimes(acts, rs) {
  // Temps par zone : zones calculées par Intervals si présentes, sinon estimation par FC moyenne
  const z = [0, 0, 0, 0, 0];
  acts.forEach(a => {
    const t = a.icu_hr_zone_times;
    if (Array.isArray(t) && t.length) t.forEach((s, i) => z[Math.min(4, i)] += s || 0);
    else if (a.average_heartrate && rs.zones) { const i = rs.zones.findIndex(b => a.average_heartrate <= b); z[i < 0 ? 4 : Math.min(4, i)] += a.moving_time || 0; }
  });
  return z;
}
function vForme() {
  const W = (D?.wellness || []);
  const w = wellLast() || {};
  const last = k => { for (let i = W.length - 1; i >= 0; i--) if (W[i][k] != null) return W[i][k]; return null; };
  const series = (k, n) => W.slice(-n).map(x => x[k] ?? null);
  const rs = runSettings();
  let h = '';

  // 1. Récupération du jour : anneaux
  const tsb = w.ctl != null ? Math.round(w.ctl - w.atl) : null;
  const hrv7 = avg(series('hrv', 7)), hrv60 = avg(series('hrv', 60)), hrvSd = sd(series('hrv', 60));
  const rhr7 = avg(series('restingHR', 7)), rhr60 = avg(series('restingHR', 60));
  const sleepS = last('sleepScore'), sleepH = last('sleepSecs');
  let rec = 55; // score de récup maison (0-100) : TSB + VFC + FC repos
  if (tsb != null) rec += Math.max(-25, Math.min(25, tsb));
  if (hrv7 && hrv60) rec += Math.max(-15, Math.min(15, (hrv7 - hrv60) / (hrvSd || 5) * 8));
  if (rhr7 && rhr60) rec -= Math.max(-10, Math.min(10, (rhr7 - rhr60) * 3));
  rec = Math.round(Math.max(0, Math.min(100, rec)));
  const recCol = rec >= 66 ? 'var(--t-sl)' : rec >= 40 ? 'var(--z3)' : 'var(--t-qual)';
  const recTxt = rec >= 66 ? 'Prêt pour une séance dure' : rec >= 40 ? 'Ok pour une séance normale' : 'Privilégie la récup';
  h += `<div class="card"><div class="k">Récupération du jour</div>
    <div class="rings">${ring(rec / 100, recCol, rec, 'récup')}${ring((sleepS ?? (sleepH ? sleepH / 3600 / 8 * 100 : 0)) / 100, '#6366f1', sleepS != null ? Math.round(sleepS) : (sleepH ? dur(sleepH) : '—'), 'sommeil')}${ring(Math.min(1, (w.ctl || 0) / 60), '#2563eb', Math.round(w.ctl || 0), 'forme')}</div>
    <div class="reco" style="border-color:${recCol}"><b style="color:${recCol}">${recTxt}</b><span class="muted small">Calculé sur ta fraîcheur (TSB ${tsb != null ? (tsb > 0 ? '+' : '') + tsb : '—'}), ta VFC et ta FC de repos des 7 derniers jours comparées à ta moyenne.</span></div></div>`;

  // 2. Cœur : VO2max, FC repos, FC max, VFC
  const vo2 = last('vo2max');
  h += `<div class="grid2">
    <div class="card tile">${gauge(vo2 ? Math.round(vo2) : null, 30, 70, [[30, 40, '#ef4444'], [40, 47, '#f59e0b'], [47, 54, '#22c55e'], [54, 61, '#3b82f6'], [61, 70, '#7c3aed']], 'VO2max', 'ml/kg/min')}
      <div class="tiny muted">${vo2 ? (vo2 >= 54 ? 'Excellent' : vo2 >= 47 ? 'Très bon' : vo2 >= 40 ? 'Bon' : 'Moyen') + ' (estimation Garmin)' : 'Pas encore remontée par Garmin'}</div></div>
    <div class="card tile"><div class="k">FC repos</div><div class="bignum">${rhr7 ? Math.round(rhr7) : (w.restingHR || '—')}<small> bpm</small></div>${spark(series('restingHR', 30), '#ef4444')}<div class="tiny muted">moy. 7 j · ${rhr60 ? 'base ' + Math.round(rhr60) : ''}</div></div>
    <div class="card tile"><div class="k">VFC (nuit)</div><div class="bignum">${hrv7 ? Math.round(hrv7) : '—'}<small> ms</small></div>${spark(series('hrv', 30), '#16a34a', {band: hrv60 ? [hrv60 - hrvSd, hrv60 + hrvSd] : null})}<div class="tiny muted">${hrv7 && hrv60 ? (hrv7 < hrv60 - hrvSd ? 'Sous ta normale ⚠︎' : hrv7 > hrv60 + hrvSd ? 'Au-dessus de ta normale' : 'Dans ta normale ✓') : 'bande = ta normale'}</div></div>
    <div class="card tile"><div class="k">FC max</div><div class="bignum">${rs.max || '—'}<small> bpm</small></div><div class="tiny muted" style="margin-top:6px">${rs.lthr ? 'Seuil (LTHR) : <b>' + rs.lthr + '</b> bpm<br>' : ''}Max vu sur 10 sem. : ${rs.maxSeen || '—'} bpm${rs.resting && rs.max ? '<br>Réserve : ' + (rs.max - rs.resting) + ' bpm' : ''}</div></div>
  </div>`;

  // 3. Zones cardio sur 4 semaines (donut) + tes zones
  const acts28 = (D?.activities || []).filter(a => isRun(a) && daysBetween(dOf(a), today()) <= 28);
  const zt = zoneTimes(acts28, rs); const zTot = zt.reduce((a, b) => a + b, 0);
  const easy = zTot ? Math.round((zt[0] + zt[1]) / zTot * 100) : null;
  h += `<div class="card"><div class="k">Zones cardio · 4 dernières semaines</div>
    <div class="zwrap">${donut(zt.map((v, i) => ({v, c: ZONE_COL[i]})), easy != null ? easy + '%' : '—', 'facile')}
    <div class="zlist">${zt.map((v, i) => `<div class="zrow"><i style="background:${ZONE_COL[i]}"></i><span>${ZONE_NOM[i]}</span><b>${zTot ? Math.round(v / zTot * 100) : 0}%</b><em>${dur(v) || '0'}</em></div>`).join('')}</div></div>
    <div class="reco" style="border-color:${easy >= 75 ? 'var(--t-sl)' : 'var(--z3)'}"><span class="small">${easy == null ? 'Pas de données cardio sur la période.' : easy >= 75 ? `Bon équilibre : ${easy} % en facile (objectif ~80 %).` : `Seulement ${easy} % en facile : ralentis tes footings et sorties longues (objectif ~80 %).`}</span></div>
    ${rs.zones ? `<div class="zbar">${rs.zones.slice(0, 5).map((b, i) => { const lo = i ? rs.zones[i - 1] + 1 : (rs.resting || 0); return `<div style="background:${ZONE_COL[i]}"><b>Z${i + 1}</b><span>${i ? lo : '<'}${i ? '–' : ''}${b}</span></div>`; }).join('')}</div><div class="tiny muted" style="margin-top:4px">Tes zones cardio course (bpm), réglées dans Intervals.icu.</div>` : ''}
  </div>`;

  // 4. Charge d'entraînement
  const acwr = w.ctl ? (w.atl / w.ctl) : null;
  h += `<div class="grid2">
    <div class="card tile">${gauge(acwr != null ? +acwr.toFixed(2) : null, 0.5, 2, [[0.5, 0.8, '#94a3b8'], [0.8, 1.3, '#22c55e'], [1.3, 1.5, '#f59e0b'], [1.5, 2, '#ef4444']], 'Ratio charge aiguë / chronique', '')}
      <div class="tiny muted">${acwr == null ? '' : acwr > 1.5 ? 'Hausse trop rapide : risque de blessure' : acwr > 1.3 ? 'Hausse soutenue, surveille' : acwr >= 0.8 ? 'Zone optimale' : 'Charge en baisse'}</div></div>
    <div class="card tile">${gauge(tsb, -40, 30, [[-40, -25, '#ef4444'], [-25, -10, '#f59e0b'], [-10, 5, '#22c55e'], [5, 30, '#3b82f6']], 'Fraîcheur (TSB)', '')}
      <div class="tiny muted">${tsb == null ? '' : tsb < -25 ? 'Très fatigué' : tsb < -10 ? 'En charge : normal en bloc' : tsb <= 5 ? 'Équilibré' : 'Frais : idéal avant une course'}</div></div>
  </div>
  <div class="card"><div class="k">Forme, fatigue, fraîcheur · 60 jours</div>${chartFit(W)}</div>
  <div class="card"><div class="k">Volume par semaine</div>${chartWeeks()}</div>`;

  // 5. Sommeil
  const nights = W.slice(-14);
  if (nights.some(n => n.sleepSecs)) {
    const mx = Math.max(...nights.map(n => n.sleepSecs || 0), 8 * 3600);
    h += `<div class="card"><div class="k">Sommeil · 14 nuits<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">moy. ${dur(avg(nights.map(n => n.sleepSecs)))}</span></div>
      <div class="sleep">${nights.map(n => { const s = n.sleepScore; const col = s == null ? '#6366f1' : s >= 80 ? '#6366f1' : s >= 60 ? '#a78bfa' : '#f59e0b'; return `<div><i style="height:${(n.sleepSecs || 0) / mx * 80}px;background:${col}"></i><span>${parseD(n.id).getDate()}</span></div>`; }).join('')}</div>
      <div class="legend"><span><i style="background:#6366f1"></i>Bonne nuit</span><span><i style="background:#a78bfa"></i>Moyenne</span><span><i style="background:#f59e0b"></i>Mauvaise</span>${last('weight') ? `<span>Poids : ${last('weight')} kg</span>` : ''}${last('steps') ? `<span>Pas hier : ${Number(last('steps')).toLocaleString('fr-FR')}</span>` : ''}</div></div>`;
  }

  // 6. Activités
  const acts = (D?.activities || []).slice().sort((a, b) => String(b.start_date_local).localeCompare(String(a.start_date_local))).slice(0, 15);
  if (acts.length) h += `<div class="card"><div class="k">Dernières activités<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">touche pour le détail et le tracé</span></div>${acts.map(a => { const t = actIcon(a); return `<div class="act" data-act="${esc(a.id)}"><div class="tico" style="background:${t.color}">${icon(t.icon)}</div><div style="flex:1;min-width:0"><div class="t">${esc(a.name || a.type || 'Activité')}</div><div class="m">${esc(dayLabel(dOf(a)))} · ${esc(dur(a.moving_time))}${a.distance ? ' · ' + esc(km(a.distance)) : ''}${a.total_elevation_gain ? ' · ' + Math.round(a.total_elevation_gain) + ' D+' : ''}</div></div><div class="m" style="text-align:right">${a.average_heartrate ? '♥ ' + Math.round(a.average_heartrate) : ''}${a.icu_training_load ? '<br>charge ' + esc(a.icu_training_load) : ''}</div></div>`; }).join('')}</div>`;
  h += `<p class="muted tiny" style="padding:0 6px">Données Garmin via Intervals.icu. Pas disponibles ici : Body Battery, Training Readiness, statut d'entraînement et prédictions de course Garmin (Garmin ne les partage pas avec Intervals.icu). Le score de récup ci-dessus est un équivalent calculé par l'app.</p>`;
  return h;
}
function chartFit(well) {
  const pts = well.filter(w => w.ctl != null).slice(-60);
  if (pts.length < 2) return '';
  const W = 600, H = 210, P = 6;
  const tsb = pts.map(p => p.ctl - p.atl);
  const max = Math.max(...pts.map(p => Math.max(p.ctl, p.atl)), 10);
  const minT = Math.min(...tsb, -15), maxT = Math.max(...tsb, 15);
  const x = i => P + i * (W - 2 * P) / (pts.length - 1);
  const y = v => H * 0.56 - v * (H * 0.56 - P) / max;
  const yt = v => H - P - (v - minT) * (H * 0.32) / (maxT - minT);
  const line = (arr, fy) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${fy(v).toFixed(1)}`).join('');
  const area = `${line(pts.map(p => p.ctl), y)}L${x(pts.length - 1)},${H * 0.56}L${x(0)},${H * 0.56}Z`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Forme, fatigue et fraîcheur sur 60 jours">
    <defs><linearGradient id="g1" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2563eb" stop-opacity=".25"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#g1)"/>
    <path d="${line(pts.map(p => p.atl), y)}" fill="none" stroke="#a855f7" stroke-width="2" opacity=".85"/>
    <path d="${line(pts.map(p => p.ctl), y)}" fill="none" stroke="#2563eb" stroke-width="3"/>
    <line x1="${P}" x2="${W - P}" y1="${yt(0)}" y2="${yt(0)}" stroke="currentColor" opacity=".15"/>
    <path d="${line(tsb, yt)}" fill="none" stroke="#ea580c" stroke-width="2"/>
  </svg><div class="legend"><span><i style="background:#2563eb"></i>Forme (CTL)</span><span><i style="background:#a855f7"></i>Fatigue (ATL)</span><span><i style="background:#ea580c"></i>Fraîcheur (TSB)</span></div>`;
}
function chartWeeks() {
  const m0 = monday(new Date()); const weeks = [];
  for (let i = -7; i <= 0; i++) {
    const s = ymd(addDays(m0, i * 7)), e = addDaysStr(s, 6);
    const a = (D?.activities || []).filter(x => dOf(x) >= s && dOf(x) <= e);
    weeks.push({s, run: a.filter(isRun).reduce((t, x) => t + (x.moving_time || 0), 0), gym: a.filter(x => x.type === 'WeightTraining').reduce((t, x) => t + (x.moving_time || 0), 0), dp: a.filter(isRun).reduce((t, x) => t + (x.total_elevation_gain || 0), 0)});
  }
  const max = Math.max(...weeks.map(w => w.run + w.gym), 3600);
  const W = 600, H = 170, bw = W / weeks.length;
  const bars = weeks.map((w, i) => {
    const hr = w.run / max * 120, hg = w.gym / max * 120, x = i * bw + 10;
    return `<rect x="${x}" y="${140 - hr}" width="${bw - 20}" height="${hr}" rx="6" fill="var(--t-sl)"/>
      <rect x="${x}" y="${140 - hr - hg}" width="${bw - 20}" height="${hg}" rx="4" fill="var(--t-salle)"/>
      <text x="${x + (bw - 20) / 2}" y="${134 - hr - hg}" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${w.run ? (w.run / 3600).toFixed(1).replace('.', ',') : ''}</text>
      <text x="${x + (bw - 20) / 2}" y="162" text-anchor="middle" font-size="13" fill="var(--muted)">${parseD(w.s).getDate()}/${parseD(w.s).getMonth() + 1}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" aria-label="Volume des 8 dernières semaines">${bars}</svg>
    <div class="legend"><span><i style="background:var(--t-sl)"></i>Course (h)</span><span><i style="background:var(--t-salle)"></i>Salle</span><span>D+ : ${weeks.slice(-4).map(w => Math.round(w.dp)).join(' · ')} m (4 dern. sem.)</span></div>`;
}
function actIcon(a) { return a.type === 'WeightTraining' ? TYPES.salle : isRun(a) ? ((a.total_elevation_gain || 0) > 300 ? TYPES.sl : TYPES.ef) : TYPES.note; }

// ---------- Analyse automatique d'une séance (calculée sur le téléphone dès que l'activité est dans Intervals) ----------
const paceStr = s => { const t = Math.round(s); return `${Math.floor(t / 60)}:${pad(t % 60)}/km`; };
const paceOf = a => a.distance > 500 && a.moving_time ? a.moving_time / (a.distance / 1000) : null;
function autoAnalysis(a) {
  const out = [], gym = a.type === 'WeightTraining', date = dOf(a);
  const planned = evOn(date).filter(e => e.category === 'WORKOUT' && isGym(e) === gym)[0];
  const before = (D?.activities || []).filter(x => x.id !== a.id && dOf(x) < date && daysBetween(dOf(x), date) <= 28 && (gym ? x.type === 'WeightTraining' : isRun(x)));
  const avg = l => l.length ? l.reduce((x, y) => x + y, 0) / l.length : null;
  if (planned?.moving_time && a.moving_time) {
    const r = a.moving_time / planned.moving_time;
    out.push(['Durée', `${dur(a.moving_time)} pour ${dur(planned.moving_time)} prévues : ${r < 0.85 ? 'plus court que prévu' : r > 1.15 ? 'plus long que prévu' : 'conforme au plan'}.`]);
  }
  const hr = a.average_heartrate, p = gym ? null : paceOf(a);
  if (p) {
    const ref = before.filter(x => paceOf(x) && x.average_heartrate).slice(0, 40);
    const rp = avg(ref.map(paceOf)), rh = avg(ref.map(x => x.average_heartrate));
    let t = `${paceStr(p)}${hr ? ` à ${Math.round(hr)} bpm` : ''}.`;
    if (ref.length >= 3 && hr) t += ` Moyenne de tes ${ref.length} courses des 4 semaines d'avant : ${paceStr(rp)} à ${Math.round(rh)} bpm.`;
    out.push(['Allure', t]);
  } else if (gym && hr) out.push(['Cardio', `${Math.round(hr)} bpm de moyenne${a.max_heartrate ? `, ${Math.round(a.max_heartrate)} max` : ''}.`]);
  if (!gym) {
    const z = zoneTimes([a], runSettings()), tot = z.reduce((x, y) => x + y, 0);
    if (tot) {
      const easy = Math.round((z[0] + z[1]) / tot * 100), ef = planned && ['ef', 'sl'].includes(typeOf(planned));
      out.push(['Intensité', `${easy} % du temps en zones faciles (Z1-Z2).${ef && easy < 60 ? ' Trop soutenu pour une séance facile : ralentis la prochaine fois.' : ''}`]);
    }
  }
  const load = a.icu_training_load, rl = avg(before.map(x => x.icu_training_load).filter(Boolean));
  if (load) out.push(['Charge', `${load}${rl && before.length >= 3 ? ` (moyenne récente : ${Math.round(rl)})` : ''}.`]);
  const fb = ((D?.wellness || []).find(w => w.id === date)?.comments || '').split('\n').filter(l => l.startsWith('[Retour app]') && /salle|muscu/i.test(l.split('|')[0]) === gym).pop();
  const pain = fb && /Douleur: (Légère|Forte)(?: \(([^)]*)\))?/.exec(fb);
  if (pain) out.push(['Douleur', `${pain[1].toLowerCase()}${pain[2] ? ' (' + pain[2].trim() + ')' : ''}. ${pain[1] === 'Forte' ? 'Ne cours pas dessus et consulte si ça dure.' : 'Reste en facile tant que ça tire, et arrête si ça augmente.'}`]);
  return out;
}
function autoHTML(a, link) {
  const l = autoAnalysis(a); if (!l.length) return '';
  return `<div class="card"${link ? ` data-act="${esc(a.id)}" style="cursor:pointer"` : ' style="margin-top:12px"'}><div class="k">${icon(actIcon(a).icon)} Analyse auto · ${esc(dayLabel(dOf(a)))}</div>${link ? `<div style="font-weight:800">${esc(a.name || 'Séance')}</div>` : ''}${l.map(x => `<div class="small" style="margin-top:6px"><b>${esc(x[0])} :</b> ${esc(x[1])}</div>`).join('')}<button class="btn ghost sm" data-x="chat-act" data-id="${esc(a.id)}">Analyser en détail avec le coach</button></div>`;
}
function lastActivity() {
  const a = (D?.activities || []).filter(x => x.start_date_local && (isRun(x) || x.type === 'WeightTraining')).sort((x, y) => y.start_date_local.localeCompare(x.start_date_local))[0];
  return a && daysBetween(dOf(a), today()) <= 1 ? a : null;
}
// Une ligne vide entre « Lignes 4x » et ses étapes : la montre ne garde qu'une répétition.
function repeatBugHTML() {
  const bad = workouts().filter(w => dOf(w) >= today() && daysBetween(today(), dOf(w)) <= 7 && /\d+x[ \t]*\r?\n[ \t]*\r?\n[ \t]*-/i.test(w.description || ''));
  return bad.map(w => `<div class="card"><div class="k">Séance à corriger</div><div class="small">${esc(dayLabel(dOf(w)))}, ${esc(w.name)} : les répétitions n'arriveront pas toutes sur ta montre. Demande au coach de la corriger.</div></div>`).join('');
}

// ---------- Détail d'une activité : tracé GPS, altitude, cardio, zones ----------
async function openActivity(id) {
  const a = (D?.activities || []).find(x => String(x.id) === String(id)); if (!a) return;
  const planned = evOn(dOf(a)).filter(e => isGym(e) === (a.type === 'WeightTraining'))[0];
  const pace = a.distance && a.moving_time && isRun(a) ? (() => { const s = a.moving_time / (a.distance / 1000); return `${Math.floor(s / 60)}:${pad(Math.round(s % 60))}/km`; })() : '';
  const stats = [
    ['Durée', dur(a.moving_time)], ['Distance', km(a.distance)], ['D+', a.total_elevation_gain ? Math.round(a.total_elevation_gain) + ' m' : ''], ['Allure', pace],
    ['FC moy.', a.average_heartrate ? Math.round(a.average_heartrate) + ' bpm' : ''], ['FC max', a.max_heartrate ? Math.round(a.max_heartrate) + ' bpm' : ''],
    ['Cadence', a.average_cadence ? Math.round(a.average_cadence * (a.average_cadence < 120 ? 2 : 1)) + ' ppm' : ''], ['Calories', a.calories ? Math.round(a.calories) + ' kcal' : ''],
    ['Charge', a.icu_training_load || ''], ['RPE', a.icu_rpe || ''],
  ].filter(s => s[1]);
  const rs = runSettings();
  const zt = zoneTimes([a], rs); const zTot = zt.reduce((x, y) => x + y, 0);
  openSheet(`<div class="h2">${esc(a.name || 'Activité')}</div><div class="muted small">${esc(dayLabel(dOf(a)))}${planned ? ' · prévu : ' + esc(planned.name) : ''}</div>
    ${a.type === 'WeightTraining' ? '' : `<div class="map" id="map"><div class="muted small" style="padding:16px">Chargement du tracé…</div></div><div class="elev" id="elev"></div>`}
    <div class="statgrid">${stats.map(s => `<div class="stat"><b>${esc(s[1])}</b><span>${esc(s[0])}</span></div>`).join('')}</div>
    ${zTot ? `<div class="card" style="margin-top:12px"><div class="k">Zones cardio</div><div class="zwrap">${donut(zt.map((v, i) => ({v, c: ZONE_COL[i]})), Math.round((zt[0] + zt[1]) / zTot * 100) + '%', 'facile')}<div class="zlist">${zt.map((v, i) => `<div class="zrow"><i style="background:${ZONE_COL[i]}"></i><span>${ZONE_NOM[i]}</span><b>${Math.round(v / zTot * 100)}%</b><em>${dur(v) || '0'}</em></div>`).join('')}</div></div></div>` : ''}
    ${autoHTML(a, false)}
    <div id="hrc"></div>`);
  if (a.type === 'WeightTraining') return;
  try {
    const st = await api(`/activity/${encodeURIComponent(a.id)}/streams.json?types=latlng,altitude,distance,heartrate`);
    const get = t => (st || []).find(s => s.type === t);
    const ll = get('latlng'), alt = get('altitude'), dist = get('distance'), hr = get('heartrate');
    let pts = [];
    if (ll) pts = ll.data2 ? ll.data.map((la, i) => [la, ll.data2[i]]) : ll.data;
    pts = (pts || []).filter(p => p && p[0] != null && p[1] != null && Math.abs(p[0]) > 0.0001);
    if (!pts.length) $('#map').innerHTML = '<div class="muted small" style="padding:16px">Pas de tracé GPS pour cette activité.</div>';
    else drawMap(pts);
    if (alt && alt.data?.length) $('#elev').innerHTML = elevSVG(alt.data, dist?.data);
    if (hr && hr.data?.length && $('#hrc')) $('#hrc').innerHTML = `<div class="card"><div class="k">Fréquence cardiaque</div>${hrSVG(hr.data, rs)}</div>`;
  } catch (e) {
    if ($('#map')) $('#map').innerHTML = `<div class="muted small" style="padding:16px">${esc(e.message)}</div>`;
  }
}
function hrSVG(hr, rs) {
  const W = 600, H = 120, step = Math.max(1, Math.floor(hr.length / 600));
  const v = hr.filter((_, i) => i % step === 0).map(x => x || null);
  const ok = v.filter(Boolean); if (ok.length < 2) return '';
  const mn = Math.min(...ok) - 5, mx = Math.max(...ok) + 5, r = mx - mn;
  const Y = y => H - 4 - (y - mn) / r * (H - 8);
  const bands = (rs.zones || []).slice(0, 5).map((b, i) => { const lo = i ? rs.zones[i - 1] : mn; const y1 = Y(Math.min(b, mx)), y2 = Y(Math.max(lo, mn)); return y2 > y1 ? `<rect x="0" y="${y1}" width="${W}" height="${y2 - y1}" fill="${ZONE_COL[i]}" opacity=".13"/>` : ''; }).join('');
  const d = v.map((y, i) => y ? `${i && v[i - 1] ? 'L' : 'M'}${(i / (v.length - 1) * W).toFixed(1)},${Y(y).toFixed(1)}` : '').join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="display:block;width:100%;height:120px">${bands}<path d="${d}" fill="none" stroke="#ef4444" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg><div class="muted small" style="display:flex;justify-content:space-between"><span>${Math.round(Math.min(...ok))} bpm</span><span>bandes = tes zones</span><span>${Math.round(Math.max(...ok))} bpm</span></div>`;
}
function svgTrace(pts) {
  const la = pts.map(p => p[0]), lo = pts.map(p => p[1]);
  const mnA = Math.min(...la), mxA = Math.max(...la), mnO = Math.min(...lo), mxO = Math.max(...lo);
  const k = Math.cos(((mnA + mxA) / 2) * Math.PI / 180);
  const w = (mxO - mnO) * k || 1e-6, h = (mxA - mnA) || 1e-6, s = 280 / Math.max(w, h);
  const step = Math.max(1, Math.floor(pts.length / 800));
  const d = pts.filter((_, i) => i % step === 0).map((p, i) => `${i ? 'L' : 'M'}${(10 + (p[1] - mnO) * k * s).toFixed(1)},${(10 + (mxA - p[0]) * s).toFixed(1)}`).join('');
  return `<svg viewBox="0 0 ${20 + w * s} ${20 + h * s}" style="width:100%;height:100%"><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function drawMap(pts, wpts = []) {
  const el = $('#map');
  const fallback = () => { el.innerHTML = svgTrace(pts); };
  const go = () => {
    try {
      el.innerHTML = '';
      const map = L.map(el, {zoomControl: false, attributionControl: true});
      L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {maxZoom: 16, attribution: '© OpenStreetMap, © OpenTopoMap'}).addTo(map);
      const line = L.polyline(pts, {color: '#ea580c', weight: 4}).addTo(map);
      L.circleMarker(pts[0], {radius: 6, color: '#fff', fillColor: '#16a34a', fillOpacity: 1, weight: 2}).addTo(map);
      L.circleMarker(pts[pts.length - 1], {radius: 6, color: '#fff', fillColor: '#dc2626', fillOpacity: 1, weight: 2}).addTo(map);
      wpts.forEach(w => L.circleMarker([w[0], w[1]], {radius: 5, color: '#fff', fillColor: '#2563eb', fillOpacity: 1, weight: 2}).bindTooltip(esc(w[2])).addTo(map));
      map.fitBounds(line.getBounds(), {padding: [16, 16]});
    } catch (e) { fallback(); }
  };
  if (window.L) return go();
  if (!navigator.onLine) return fallback();
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.integrity = 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H'; css.crossOrigin = ''; document.head.appendChild(css);
  const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.integrity = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH'; s.crossOrigin = ''; s.onload = go; s.onerror = fallback; document.head.appendChild(s);
  setTimeout(() => { if (!window.L) fallback(); }, 6000);
}
function elevSVG(alt, dist) {
  const n = alt.length, W = 600, H = 90; const step = Math.max(1, Math.floor(n / 600));
  const a = alt.filter((_, i) => i % step === 0); const mn = Math.min(...a), mx = Math.max(...a); const r = (mx - mn) || 1;
  const d = a.map((v, i) => `${i ? 'L' : 'M'}${(i / (a.length - 1) * W).toFixed(1)},${(H - 8 - (v - mn) / r * (H - 20)).toFixed(1)}`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}L${W},${H}L0,${H}Z" fill="var(--t-sl)" opacity=".25"/><path d="${d}" fill="none" stroke="var(--t-sl)" stroke-width="2"/></svg><div class="muted small" style="display:flex;justify-content:space-between"><span>${Math.round(mn)} m</span><span>Altitude</span><span>${Math.round(mx)} m</span></div>`;
}

// ---------- Séances (bibliothèque) ----------
function vSeances() {
  const all = [...(window.BIBLIO || []), ...(window.SALLE || [])];
  const types = ['Tout', ...new Set(all.map(b => b.type))];
  const col = t => ({'Côtes': TYPES.cote.color, 'VMA': TYPES.qual.color, 'Seuil': TYPES.qual.color, 'Fartlek': TYPES.qual.color, 'Sortie longue': TYPES.sl.color, 'Descente': TYPES.cote.color, 'Endurance': TYPES.ef.color, 'Affûtage': TYPES.race.color, 'Salle': TYPES.salle.color}[t] || 'var(--muted)');
  const list = all.filter(b => libFilter === 'Tout' || b.type === libFilter);
  return `${routesCardHTML()}<div class="card"><div class="k">D'où viennent tes séances</div>
    <p style="margin:0 0 8px">Le plan est écrit dans <b>Intervals.icu</b> par ton coach, jusqu'au jour de la course. Chaque séance s'appuie sur cette banque de séances reconnues, avec leur source. Les allures et zones viennent de <b>ton test 30'</b> et de tes sorties Garmin.</p>
    ${(window.PRINCIPES || []).map(p => `<div class="kv"><b>${esc(p[0])}</b>${esc(p[1])}</div>`).join('')}</div>
    <div class="chips">${types.map(t => `<button class="chip ${t === libFilter ? 'on' : ''}" data-lib="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <div class="card">${list.map(b => `<details class="lib"><summary><span class="bar2" style="background:${col(b.type)}"></span><div style="flex:1;min-width:0"><div style="font-weight:800">${esc(b.seance)}</div><div class="muted small">${esc(b.type)} · ${esc(b.source)}</div></div><span class="muted">›</span></summary>
      <div class="kv"><b>Contenu</b>${esc(b.contenu)}</div><div class="kv"><b>Objectif</b>${esc(b.objectif)}</div><div class="kv"><b>Phase</b>${esc(b.phase)}</div><div class="kv"><b>Source</b>${esc(b.source)}</div></details>`).join('')}</div>`;
}

// ---------- Version / mises à jour ----------
const APP_VERSION = '5.8';
let NEW_VERSION = null;
const vnum = v => String(v || '0').split('.').map(Number).reduce((a, n) => a * 1000 + (n || 0), 0);
async function checkVersion(inSheet) {
  try {
    const r = await fetch('version.json?t=' + Date.now(), {cache: 'no-store'});
    const j = await r.json();
    const msg = document.getElementById('vmsg');
    if (vnum(j.version) > vnum(APP_VERSION)) {
      NEW_VERSION = j.version;
      if (msg) msg.textContent = `Nouvelle version ${j.version} disponible`;
      if (!inSheet) updateBanner();
    } else if (msg) msg.textContent = "Tu as la dernière version ✓";
  } catch (e) { const msg = document.getElementById('vmsg'); if (msg) msg.textContent = 'Hors ligne : impossible de vérifier'; }
}
function updateBanner() {
  if (document.getElementById('upd')) return;
  const b = document.createElement('div'); b.id = 'upd'; b.className = 'upd';
  b.innerHTML = `<div><b>Nouvelle version ${esc(NEW_VERSION)}</b><span>Touchez pour mettre à jour</span></div><button class="btn sm" data-act="update">Mettre à jour</button>`;
  document.body.appendChild(b);
}
async function forceUpdate() {
  toast('Mise à jour en cours…');
  try {
    if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
  } catch (e) {}
  location.replace(location.pathname + '?t=' + Date.now());
}
function splash() {
  if (sessionStorage.getItem('splashed')) return;
  sessionStorage.setItem('splashed', '1');
  const r = race(); const n = r ? daysBetween(today(), r.date) : null;
  const s = document.createElement('div'); s.className = 'splash';
  s.innerHTML = `<div class="sp-in"><img src="icon-192.png" alt=""><div class="sp-t">Coach</div>${n != null && n >= 0 ? `<div class="sp-j">J-${n} · ${esc(r.name)}</div>` : ''}</div>
  <div class="sp-skip">Touchez pour passer</div>`;
  document.body.appendChild(s);
  // Barre d'état de la couleur du ciel pendant l'animation, puis couleur de la page
  let done = false, stop = null;
  const end = () => { if (done) return; done = true; stop && stop(); s.classList.add('out'); setTimeout(() => s.remove(), 650); };
  s.addEventListener('click', end);
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  try { if (!reduce && typeof splash3d === 'function') stop = splash3d(s, end); else setTimeout(end, 1200); }
  catch (e) { setTimeout(end, 800); }
  setTimeout(end, 7000); // garde-fou
}

// ---------- Réglages ----------
function settingsSheet() {
  const k = getKey();
  setTimeout(() => checkVersion(true), 50);
  openSheet(`<div class="h2">Réglages</div>
    <div class="card"><div class="k">Connexion Intervals.icu</div>
    <div class="muted small">Ta clé API : intervals.icu → Settings → Developer Settings → API Key. Elle reste uniquement sur ce téléphone.</div>
    <label>Clé API</label><input type="password" id="key" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(k)}" placeholder="Colle ta clé ici">
    <button class="btn" data-act="savekey">Enregistrer et tester</button><div id="kmsg"></div>
    ${k ? '<button class="btn ghost sm" data-act="forget">Effacer la clé de ce téléphone</button>' : ''}</div>
    ${claudeKeyCard()}
    <div class="card"><div class="k">Application</div>
    <div class="vrow"><div><b>Version ${APP_VERSION}</b><div class="muted small" id="vmsg">Vérification…</div></div><button class="btn sm" data-act="update">Mettre à jour l'app</button></div></div>
    <div class="card muted small"><div class="k">Comment ça marche</div>Le plan, ta forme et tes sorties sont lus en direct dans Intervals.icu à chaque ouverture. Quand le coach modifie ton plan, l'app est à jour toute seule. Pour lui parler, utilise la bulle en haut de l'écran.</div>`);
}
async function saveKey() {
  const v = $('#key').value.trim(); if (!v) return;
  localStorage.setItem('icu_key', v);
  try {
    const a = await api('/athlete/0');
    $('#kmsg').innerHTML = `<div class="msg ok">Connecté ✓ ${esc(a?.name || '')}</div>`;
    D = null; localStorage.removeItem('cache');
    setTimeout(() => { closeSheet(); go('today'); load(); }, 700);
  } catch (e) { $('#kmsg').innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
}

// ---------- Feuille du bas / toast ----------
function openSheet(html) {
  $('#sheet')?.remove();
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'sheet';
  bg.innerHTML = `<div class="sheet"><div class="sheet-bar"><button class="back" data-act="back" aria-label="Retour"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>Retour</button><span class="grab"></span><button class="x" data-act="back" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${html}</div>`;
  bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); });
  document.body.appendChild(bg);
  document.body.classList.add('noscroll');
  if (!history.state?.sheet) history.pushState({sheet: 1}, '');
}
function closeSheet() {
  const s = $('#sheet'); if (!s) return;
  s.remove(); document.body.classList.remove('noscroll');
  if (history.state?.sheet) history.back();
}
window.addEventListener('popstate', () => { $('#sheet')?.remove(); document.body.classList.remove('noscroll'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
function toast(t) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(env(safe-area-inset-bottom) + 80px);z-index:60;background:var(--ink);color:var(--card);padding:12px 14px;border-radius:14px;font-size:14px;box-shadow:0 8px 30px rgba(0,0,0,.2)';
  el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 3500);
}

// ---------- Rendu ----------
const TITLES = {today: "Aujourd'hui", semaine: 'Semaine', retour: 'Retour', forme: 'Forme', progres: 'Progrès', seances: 'Séances'};
let lastView = null;
function go(v) { view = v; document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); render(); window.scrollTo(0, 0); }
function setSync() {
  $('#refresh').classList.toggle('spin', loading);
  if (loading) { $('#sync').textContent = 'Synchronisation…'; return; }
  if (!getKey()) { $('#sync').textContent = 'Non connecté'; return; }
  if (D?.at) { const d = new Date(D.at); $('#sync').textContent = `À jour · ${d.toLocaleDateString('fr-FR', {weekday: 'short', day: 'numeric', month: 'short'})} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
}
function render() {
  $('#title').textContent = TITLES[view];
  setSync();
  if (!getKey() && view !== 'seances') {
    $('#main').innerHTML = heroHTML() + `<div class="card"><div class="h2">Bienvenue 👋</div><p>Connecte l'app à Intervals.icu avec ta clé API (une seule fois) pour voir ton plan, ta forme et tes sorties.</p><button class="btn" data-act="settings">Connecter Intervals.icu</button></div>`;
    return;
  }
  const fn = {today: vToday, semaine: vSemaine, retour: vRetour, forme: vForme, progres: vProgres, seances: vSeances}[view];
  const err = D?.error ? `<div class="msg err" style="margin:0 0 12px">${esc(D.error)}</div>` : '';
  const m = $('#main');
  m.innerHTML = err + (D || view === 'seances' ? fn() : '<div class="card muted">Chargement…</div>');
  if (lastView !== view) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); lastView = view; }
}

// Délégation des événements (pas de gestionnaires inline)
document.addEventListener('click', e => {
  const el = e.target.closest('[data-x],[data-v],[data-go],[data-day],[data-wk],[data-week],[data-r],[data-act],[data-lieu],[data-lib],[data-gym],[data-ev],#sendR');
  if (!el) return;
  if (el.dataset.x) return extraAction(el);
  if (el.closest('nav') && el.dataset.v) { haptic(); return go(el.dataset.v); }
  if (el.id === 'sendR') return sendRetour();
  if (el.dataset.go) return go(el.dataset.go);
  if (el.dataset.day) { selDay = el.dataset.day === today() ? null : el.dataset.day; return render(); }
  if (el.dataset.wk) { weekOffset += +el.dataset.wk; return render(); }
  if (el.dataset.week != null && el.dataset.week !== '') { weekOffset = +el.dataset.week; return render(); }
  if (el.dataset.r) {
    R.seance = $('#rSeance')?.value || R.seance; R.com = $('#rCom')?.value ?? R.com; R.zone = $('#rZone')?.value ?? R.zone;
    const f = el.dataset.r, v = el.dataset.v; R[f] = (f === 'rpe' || f === 'forme') ? +v : v; if (f === 'date') R.seance = ''; return render();
  }
  if (el.dataset.lieu) return setLieu(el.dataset.lieu);
  if (el.dataset.lib) { libFilter = el.dataset.lib; return render(); }
  if (el.dataset.gym) return toggleGym(el.dataset.gym, +el.dataset.i);
  if (el.dataset.ev) { const ev = (D?.events || []).find(x => String(x.id) === el.dataset.ev); if (ev) openSheet(sessionCard(ev, {label: dayLabel(dOf(ev))})); return; }
  const a = el.dataset.act;
  if (a === 'back') { haptic(); return closeSheet(); }
  if (a === 'lieu') return lieuSheet();
  if (a === 'geo') return geoLieu();
  if (a === 'settings') return settingsSheet();
  if (a === 'savekey') return saveKey();
  if (a === 'update') return forceUpdate();
  if (a === 'forget') { localStorage.removeItem('icu_key'); localStorage.removeItem('cache'); D = null; closeSheet(); return render(); }
  if (a) return openActivity(a);
});
$('#refresh').addEventListener('click', load);
$('#gear').addEventListener('click', settingsSheet);
$('#talk').addEventListener('click', () => chatSheet());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkVersion();
  if (!D?.at || Date.now() - D.at > 5 * 60 * 1000) load();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(r => r.update?.()).catch(() => {});
splash();
render();
load();
setTimeout(checkVersion, 1500);
