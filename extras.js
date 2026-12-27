'use strict';
/* Modules complémentaires : météo, course, nutrition, progrès, récup, chaussures, bilan, effets.
   Tout est calculé sur le téléphone à partir des données Intervals.icu ; les estimations sont présentées comme telles. */

// ---------- Effets : vibration ----------
// iOS ne gère pas navigator.vibrate : on déclenche le retour haptique natif d'un interrupteur (iOS 18+).
(function () {
  const lab = document.createElement('label'); lab.id = 'hapt'; lab.style.cssText = 'position:fixed;left:-99px;top:-99px;opacity:0;pointer-events:none';
  lab.innerHTML = '<input type="checkbox" switch>'; document.addEventListener('DOMContentLoaded', () => document.body.appendChild(lab));
  if (document.body) document.body.appendChild(lab);
})();
function haptic() { try { if (navigator.vibrate) navigator.vibrate(12); else document.getElementById('hapt')?.click(); } catch (e) {} }

// ---------- Météo (Open-Meteo, gratuit, sans clé) ----------
const WMO = {0: ['☀️', 'Grand soleil'], 1: ['🌤', 'Plutôt beau'], 2: ['⛅', 'Nuageux'], 3: ['☁️', 'Couvert'], 45: ['🌫', 'Brouillard'], 48: ['🌫', 'Brouillard givrant'], 51: ['🌦', 'Bruine'], 53: ['🌦', 'Bruine'], 55: ['🌧', 'Bruine forte'], 56: ['🌧', 'Bruine verglaçante'], 57: ['🌧', 'Bruine verglaçante'], 61: ['🌧', 'Pluie faible'], 63: ['🌧', 'Pluie'], 65: ['🌧', 'Forte pluie'], 66: ['🌧', 'Pluie verglaçante'], 67: ['🌧', 'Pluie verglaçante'], 71: ['🌨', 'Neige faible'], 73: ['🌨', 'Neige'], 75: ['❄️', 'Forte neige'], 77: ['🌨', 'Grésil'], 80: ['🌦', 'Averses'], 81: ['🌧', 'Averses'], 82: ['⛈', 'Fortes averses'], 85: ['🌨', 'Averses de neige'], 86: ['🌨', 'Averses de neige'], 95: ['⛈', 'Orage'], 96: ['⛈', 'Orage + grêle'], 99: ['⛈', 'Orage + grêle']};
const wmo = c => WMO[c] || ['🌡', ''];
function meteoPlace() {
  const l = lieu();
  if (l && l.id !== 'autre' && LIEUX[l.id]) return {lat: LIEUX[l.id].lat, lng: LIEUX[l.id].lng, nom: LIEUX[l.id].nom};
  if (l && l.geo) return {lat: l.geo[0], lng: l.geo[1], nom: 'ta position'};
  const d = LIEUX[PROFIL.lieuDefaut];
  return d ? {lat: d.lat, lng: d.lng, nom: d.nom + ' (par défaut)'} : null; // pas de lieu connu : pas de météo
}
let METEO = (() => { try { return JSON.parse(STORE.getItem('meteo')); } catch (x) { return null; } })();
async function loadMeteo(force) {
  const p = meteoPlace(); if (!p) return; const key = p.lat.toFixed(2) + ',' + p.lng.toFixed(2);
  if (!force && METEO && METEO.key === key && Date.now() - METEO.at < 3600e3) return;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lng.toFixed(2)}&hourly=temperature_2m,apparent_temperature,precipitation_probability,wind_speed_10m,weather_code&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,wind_speed_10m_max&timezone=auto&forecast_days=7`;
    const r = await fetch(u); if (!r.ok) return;
    const j = await r.json();
    METEO = {key, at: Date.now(), nom: p.nom, j}; LS.set('meteo', METEO);
    render();
  } catch (e) {}
}
function meteoDay(date) {
  const j = METEO?.j; if (!j?.daily) return null;
  const i = j.daily.time.indexOf(date); if (i < 0) return null;
  const hour = h => { const k = j.hourly.time.indexOf(`${date}T${pad(h)}:00`); return k < 0 ? null : {h, t: j.hourly.temperature_2m[k], ta: j.hourly.apparent_temperature[k], p: j.hourly.precipitation_probability[k], w: j.hourly.wind_speed_10m[k], c: j.hourly.weather_code[k]}; };
  return {code: j.daily.weather_code[i], tmin: j.daily.temperature_2m_min[i], tmax: j.daily.temperature_2m_max[i], pmax: j.daily.precipitation_probability_max[i], wmax: j.daily.wind_speed_10m_max[i],
    sunrise: j.daily.sunrise[i].slice(11, 16), sunset: j.daily.sunset[i].slice(11, 16), slots: [8, 12, 18].map(hour).filter(Boolean)};
}
function tenue(s, longue, sunset) {
  const t = s.ta ?? s.t, out = [];
  if (t <= 0) out.push('collant chaud, 2 couches en haut, gants et bonnet');
  else if (t <= 6) out.push('collant, maillot manches longues technique, gants fins, bandeau');
  else if (t <= 12) out.push('short ou corsaire, manches longues fines');
  else if (t <= 18) out.push('short et t-shirt');
  else out.push('short, débardeur, casquette, et bois plus');
  if (s.w >= 25) out.push('coupe-vent (vent ' + Math.round(s.w) + ' km/h)');
  if (s.p >= 50) out.push('veste imperméable');
  if (longue && t <= 10) out.push('couverture de survie et couche chaude dans le sac');
  if (s.h >= 17 && sunset && sunset < '18:30') out.push('frontale et gilet visible (nuit à ' + sunset + ')');
  return out;
}
function meteoHTML(date, e) {
  const m = meteoDay(date); if (!m) return '';
  const best = m.slots.slice().sort((a, b) => (a.p - b.p) || (Math.abs(12 - a.ta) - Math.abs(12 - b.ta)))[0];
  const longue = e && typeOf(e) === 'sl';
  return `<div class="meteo"><div class="mt-top"><span class="mt-ic">${wmo(m.code)[0]}</span><div style="flex:1"><b>${Math.round(m.tmin)}° / ${Math.round(m.tmax)}°</b> · ${esc(wmo(m.code)[1])}<div class="tiny muted">${esc(METEO.nom)} · 🌅 ${m.sunrise} · 🌇 ${m.sunset}${m.pmax ? ' · pluie ' + m.pmax + ' %' : ''}</div></div></div>
    <div class="slots">${m.slots.map(s => `<div class="${s === best ? 'best' : ''}"><span>${s.h}h</span><b>${wmo(s.c)[0]} ${Math.round(s.t)}°</b><em>${s.p ?? 0} % · ${Math.round(s.w)} km/h</em></div>`).join('')}</div>
    ${e && typeOf(e) !== 'salle' ? `<div class="tiny" style="margin-top:8px">👕 <b>Tenue conseillée (${best.h}h)</b> : ${esc(tenue(best, longue, m.sunset).join(' · '))}</div>` : ''}</div>`;
}
const meteoMini = date => { const m = meteoDay(date); return m ? `<span class="mmini">${wmo(m.code)[0]} ${Math.round(m.tmax)}°</span>` : ''; };

// ---------- Nutrition / hydratation ----------
function fuelHTML(e, date) {
  const t = typeOf(e); if (t === 'note' || t === 'race') return '';
  const sec = e.moving_time || e.duration || 0, h = sec / 3600;
  const dp = +((/(\d{3,4})\s*D\+/.exec(e.name || '') || [])[1] || 0);
  const m = meteoDay(date); const hot = m && m.tmax >= 22;
  let avant, pendant, apres;
  if (t === 'salle') { avant = 'Collation 1-2 h avant (fruit + yaourt ou tartine).'; pendant = 'Eau à volonté.'; apres = 'Dans l\'heure : 25-30 g de protéines (repas, skyr, œufs, whey) + féculents.'; }
  else if (h < 1) { avant = 'Rien de spécial, dernier repas 2 h avant.'; pendant = 'Eau si besoin.'; apres = t === 'qual' || t === 'cote' ? 'Collation protéinée + glucides dans l\'heure.' : 'Repas normal.'; }
  else if (h < 1.6) { avant = 'Repas riche en glucides 2-3 h avant.'; pendant = `${hot ? '600-750' : '400-500'} ml/h, 1 gel ou barre après 45-60 min.`; apres = 'Boisson + 20-25 g de protéines et des glucides dans l\'heure.'; }
  else { const g = h >= 2.5 ? '60-80' : '40-60'; avant = 'Repas glucidique 3 h avant, 500 ml d\'eau.'; pendant = `${hot ? '600-800' : '500-600'} ml/h, ${g} g de glucides/h dès la 1re heure (≈ 1 gel toutes les 30-40 min)${hot || h >= 2.5 ? ', sel 300-500 mg/h' : ''}. Teste ce que tu prendras en course.`; apres = 'Récup : 1 L de boisson dans les 2 h, 25-30 g de protéines + 1 g/kg de glucides.'; }
  if (dp >= 500) pendant += ' Mange dans les montées en marchant.';
  return `<details class="fuel"><summary>🍌 Nutrition & hydratation <span class="muted">›</span></summary><div class="kv"><b>Avant</b>${esc(avant)}</div><div class="kv"><b>Pendant</b>${esc(pendant)}</div><div class="kv"><b>Après</b>${esc(apres)}</div></details>`;
}

// ---------- Course objectif : compte à rebours, estimation, plan de passage ----------
function raceEstimate() {
  const r = race(); if (!r) return null;
  const km = +((/(\d+)\s*km/i.exec(r.info) || [])[1] || (PROFIL.course ? 35 : 0)), dp = +((/(\d{3,4})\s*m?\s*D\+/i.exec(r.info) || [])[1] || (PROFIL.course ? 1300 : 0));
  if (!km) return null;
  const keff = km + dp / 100;
  const runs = (D?.activities || []).filter(a => isRun(a) && (a.total_elevation_gain || 0) >= 250 && (a.moving_time || 0) >= 4500 && a.distance);
  if (runs.length < 2) return {km, dp, keff, n: runs.length};
  const speeds = runs.map(a => (a.distance / 1000 + (a.total_elevation_gain || 0) / 100) / (a.moving_time / 3600)).sort((a, b) => b - a).slice(0, 4);
  const v = avg(speeds) * 1.04; // effort course un peu plus soutenu qu'en sortie longue facile
  const fatigue = 1 + Math.max(0, keff - 30) * 0.004; // ralentissement sur la longueur
  const t = keff / v * fatigue * 3600;
  return {km, dp, keff, n: runs.length, t, lo: t * 0.94, hi: t * 1.07, v};
}
const hm = s => `${Math.floor(s / 3600)}h${pad(Math.round(s % 3600 / 60))}`;
const cpsDefaut = est => [{nom: 'Départ', km: 0, dp: 0}, ...(est ? [{nom: 'Arrivée', km: est.km, dp: est.dp}] : [])];
function raceSheet() {
  const r = race(); if (!r) return;
  const est = raceEstimate();
  const cps = LS.get('ravitos', cpsDefaut(est));
  const ok = est && est.t;
  const pass = ok ? cps.slice().sort((a, b) => a.km - b.km).map(c => ({...c, t: est.t * (c.km + c.dp / 100) / est.keff})) : [];
  const hours = ok ? est.t / 3600 : 4.5; const chiffre = ok || PROFIL.course; // sans estimation ni course connue, pas de total inventé
  openSheet(`<div class="hero" style="margin-top:4px"><svg class="mtn" viewBox="0 0 200 90"><path d="M0 90L45 30l25 28 35-50 40 55 25-20 30 47z" fill="#fff"/></svg>
    <div class="lab">Jour J · ${esc(dayLabel(r.date))}</div><div class="name">${esc(r.name)}</div><div class="info">${esc(r.info)}</div>
    <div class="cd" id="cd"></div></div>
    <div class="card"${ok ? sk('chrono') : ''}><div class="k">Estimation de chrono</div>
    ${ok ? `<div class="bignum">${hm(est.t)}</div><div class="muted small">fourchette ${hm(est.lo)} – ${hm(est.hi)}</div>
      <p class="tiny muted">Estimation, pas une promesse : calculée sur tes ${est.n} sorties trail récentes (vitesse en « km-effort » = km + D+/100), avec un léger bonus d'effort course et une marge de fatigue. Elle s'affinera avec tes ${PROFIL.course ? 'sorties longues de janvier-février' : 'prochaines sorties longues'}.</p>`
      : `<p class="muted small">${est ? '' : 'La distance manque : écris-la dans le nom de la course, par exemple « Mon trail — 42 km / 2000 D+ ». '}Pas encore assez de sorties trail longues (≥ 1h15 et 250 m D+) pour estimer un chrono fiable.</p>`}</div>
    <div class="card"><div class="k">Plan de passage & ravitos<span class="sp"></span><span style="text-transform:none;letter-spacing:0;font-weight:500">${ok ? 'heures estimées' : ''}</span></div>
      ${pass.length ? pass.map((c, i) => `<div class="cp"><i></i><div style="flex:1"><b>${esc(c.nom)}</b><div class="tiny muted">km ${esc(c.km)} · ${esc(c.dp)} m D+ cumulés</div></div><b>${i ? hm(c.t) : '0h00'}</b>${c.nom !== 'Départ' && c.nom !== 'Arrivée' ? `<button class="x" data-x="delcp" data-i="${i}">✕</button>` : ''}</div>`).join('') : cps.map(c => `<div class="cp"><i></i><b>${esc(c.nom)}</b> · km ${esc(c.km)}</div>`).join('')}
      <div class="row" style="margin-top:10px"><input type="text" id="cpN" placeholder="Ravito / point"><input type="text" id="cpK" placeholder="km" inputmode="decimal" style="max-width:70px"><input type="text" id="cpD" placeholder="D+" inputmode="numeric" style="max-width:76px"></div>
      <button class="btn ghost sm" data-x="addcp">Ajouter un point de passage</button>
      <p class="tiny muted">${PROFIL.course ? "Les ravitos officiels ne sont pas encore publiés : ajoute-les dès que l'organisation sort le road-book." : "Ajoute les ravitos dès que l'organisation publie le road-book."}</p></div>
    <div class="card"><div class="k">Nutrition de course (${ok ? '≈ ' + hm(est.t) : 'estimée'})</div>
      <div class="kv"><b>Glucides</b>60-80 g/h${chiffre ? ` → environ <strong>${Math.round(hours * 70)} g</strong> au total, soit ${Math.round(hours * 70 / 25)} gels ou équivalents` : ', en gels ou équivalents'} (barres, pâtes de fruits).</div>
      <div class="kv"><b>Eau</b>500-750 ml/h selon la météo${chiffre ? ` → ${(hours * 0.6).toFixed(1).replace('.', ',')} L sur la course` : ''}, à répartir entre ton sac et les ravitos.</div>
      <div class="kv"><b>Sel</b>300-500 mg/h s'il fait doux ou que tu transpires beaucoup.</div>
      <div class="kv"><b>Règle d'or</b>Rien de nouveau le jour J : teste tout sur tes sorties longues.</div></div>
    <div class="card"><div class="k">Check-list matériel</div>${['Chaussures trail rodées (≥ 50 km)', 'Sac ou ceinture avec 1 L de réserve', 'Gobelet (souvent obligatoire)', 'Gels / barres testés', 'Couverture de survie, sifflet', 'Coupe-vent', 'Dossard, épingles, puce', 'Vérifier le matériel obligatoire du règlement'].map((x, i) => { const k = 'chk:' + i; const on = LS.get('racechk', {})[k]; return `<div class="ex ${on ? 'on' : ''}" data-x="rchk" data-k="${k}"><span class="box">${on ? '✓' : ''}</span><div class="nm">${esc(x)}</div></div>`; }).join('')}</div>`);
  tickCountdown();
}
let cdTimer = null;
function tickCountdown() {
  clearInterval(cdTimer);
  const r = race(); if (!r) return;
  const f = () => {
    const el = document.getElementById('cd'); if (!el) return clearInterval(cdTimer);
    const ms = parseD(r.date).getTime() + 8 * 3600e3 - Date.now(); // départ supposé vers 8h
    const d = Math.max(0, Math.floor(ms / 864e5)), hh = Math.max(0, Math.floor(ms % 864e5 / 36e5)), mm = Math.max(0, Math.floor(ms % 36e5 / 6e4));
    el.innerHTML = `<div><b>${d}</b><span>jours</span></div><div><b>${hh}</b><span>heures</span></div><div><b>${mm}</b><span>min</span></div><div><b>${Math.floor(d / 7)}</b><span>sem.</span></div>`;
  };
  f(); cdTimer = setInterval(f, 30000);
}

// ---------- Récup : douleurs, étirements, alertes ----------
function painLog() {
  const out = [];
  (D?.wellness || []).forEach(w => String(w.comments || '').split('\n').forEach(l => {
    const m = /\[Retour app\]\s*(.*?)\s*\|.*Douleur:\s*(Légère|Forte)(?:\s*\(([^)]*)\))?/.exec(l);
    if (m) out.push({date: w.id, seance: m[1], niveau: m[2], zone: (m[3] || 'non précisée').trim().toLowerCase()});
  }));
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
function alertsHTML() {
  const w = wellLast() || {}; const out = [];
  const acwr = w.ctl ? w.atl / w.ctl : null;
  if (acwr && acwr > 1.5) out.push(['r', 'Charge en hausse très rapide', `Ta fatigue récente est ${acwr.toFixed(1)}× ta charge habituelle : c'est une hausse très rapide. Garde les footings vraiment faciles cette semaine.`]);
  else if (acwr && acwr > 1.3) out.push(['o', 'Charge en hausse', 'Tu montes vite en charge : sommeil, nutrition et footings bien lents.']);
  const W = D?.wellness || []; const h7 = avg(W.slice(-3).map(x => x.hrv)), h60 = avg(W.slice(-60).map(x => x.hrv)), s = sd(W.slice(-60).map(x => x.hrv));
  if (h7 && h60 && s && h7 < h60 - 1.5 * s) out.push(['o', 'VFC basse', 'Ta VFC des 3 dernières nuits est nettement sous ta normale. Si la séance du jour est intense, fais-la plus facile ou décale-la.']);
  const p = painLog().filter(x => daysBetween(x.date, today()) <= 10);
  const zones = {}; p.forEach(x => zones[x.zone] = (zones[x.zone] || 0) + 1);
  Object.entries(zones).filter(([, n]) => n >= 2).forEach(([z]) => out.push(['r', `Douleur répétée : ${z}`, 'Signalée plusieurs fois en 10 jours. Si elle augmente pendant l\'effort, fait boiter ou est sur l\'os : stop course et consulte (médecin du sport / kiné).']));
  return out.map(a => `<div class="alert ${a[0]}"><b>${a[0] === 'r' ? '⚠️' : '💡'} ${esc(a[1])}</b><span>${esc(a[2])}</span></div>`).join('');
}
const STRETCH = ['Mollets jambe tendue, 2 × 30 s', 'Soléaire genou fléchi, 2 × 30 s', 'Ischio-jambiers, 2 × 30 s', 'Psoas (fente basse), 2 × 30 s', 'Fessiers (figure 4), 2 × 30 s', 'Quadriceps debout, 2 × 30 s', 'Mobilité chevilles, 10 cercles', 'Releveurs du pied / tibia, 15 répétitions'];
function stretchHTML() {
  const t = today(); const ran = actsOn(t).some(isRun); if (!ran) return '';
  const key = 'str:' + t; const d = LS.get(key, []); const n = d.filter(Boolean).length;
  return `<div class="card"><div class="k">🧘 Étirements & mobilité · 8 min<span class="sp"></span>${n}/${STRETCH.length}</div><div class="prog"><i style="width:${n / STRETCH.length * 100}%;background:var(--t-sl)"></i></div>
    ${STRETCH.map((x, i) => `<div class="ex ${d[i] ? 'on' : ''}" data-gym="${key}" data-i="${i}"><span class="box" style="${d[i] ? 'background:var(--t-sl);border-color:var(--t-sl)' : ''}">${d[i] ? '✓' : ''}</span><div class="nm">${esc(x)}</div></div>`).join('')}</div>`;
}

// ---------- Bilan de la semaine ----------
function weekStats(s) {
  const e = addDaysStr(s, 6);
  const plan = workouts().filter(w => dOf(w) >= s && dOf(w) <= e);
  const acts = (D?.activities || []).filter(a => dOf(a) >= s && dOf(a) <= e);
  const runs = acts.filter(isRun);
  const doneDays = plan.filter(p => actsOn(dOf(p)).some(a => (a.type === 'WeightTraining') === isGym(p)));
  return {s, e, plan, acts, runs, t: runs.reduce((a, x) => a + (x.moving_time || 0), 0), km: runs.reduce((a, x) => a + (x.distance || 0), 0) / 1000,
    dp: runs.reduce((a, x) => a + (x.total_elevation_gain || 0), 0), load: acts.reduce((a, x) => a + (x.icu_training_load || 0), 0),
    gym: acts.filter(a => a.type === 'WeightTraining').length, adh: plan.length ? Math.round(doneDays.length / plan.length * 100) : null,
    best: runs.slice().sort((a, b) => (b.icu_training_load || 0) - (a.icu_training_load || 0))[0]};
}
function recapHTML(force, sOverride) {
  const now = new Date(); const dow = now.getDay(), hr = now.getHours();
  const show = force || (dow === 0 && hr >= 17) || (dow === 1 && hr < 12);
  if (!show) return '';
  const m = monday(now); const s = sOverride || (dow === 1 && !force ? ymd(addDays(m, -7)) : ymd(m));
  const w = weekStats(s), p = weekStats(addDaysStr(s, -7));
  const arrow = (a, b) => b ? (a > b * 1.05 ? '<em class="up">▲</em>' : a < b * 0.95 ? '<em class="down">▼</em>' : '<em>＝</em>') : '';
  const note = notes()[0];
  const nxt = workouts().filter(x => dOf(x) > w.e && dOf(x) <= addDaysStr(w.e, 7) && ['sl', 'qual', 'cote'].includes(typeOf(x)));
  return `<div class="card recap"><div class="k">📊 Bilan de la semaine · ${esc(dayLabel(w.s))} → ${esc(dayLabel(w.e))}</div>
    <div class="statgrid">
      <div class="stat"${sk('wk:t:' + s)}><b>${dur(w.t) || '0'} ${arrow(w.t, p.t)}</b><span>course</span></div>
      <div class="stat"${sk('wk:km:' + s)}><b>${w.km.toFixed(1).replace('.', ',')} ${arrow(w.km, p.km)}</b><span>km</span></div>
      <div class="stat"${sk('wk:dp:' + s)}><b>${Math.round(w.dp)} ${arrow(w.dp, p.dp)}</b><span>m D+</span></div>
      <div class="stat"${sk('wk:adh:' + s)}><b>${w.adh != null ? w.adh + ' %' : '—'}</b><span>plan respecté</span></div>
      <div class="stat"${sk('wk:gym:' + s)}><b>${w.gym}</b><span>salle</span></div>
      <div class="stat"${sk('wk:load:' + s)}><b>${Math.round(w.load)} ${arrow(w.load, p.load)}</b><span>charge</span></div></div>
    ${w.best ? `<div class="tiny" style="margin-top:10px">🏅 Séance la plus costaude : <b>${esc(w.best.name || 'sortie')}</b> (${esc(dayLabel(dOf(w.best)))}, charge ${esc(w.best.icu_training_load || '—')})</div>` : ''}
    ${note ? `<div class="reco" style="border-color:var(--brand)"><b>💬 ${esc(note.name || 'Mot du coach')}</b><span class="small">${esc(note.description || '')}</span></div>` : ''}
    ${nxt.length ? `<div class="tiny muted" style="margin-top:10px">À venir : ${nxt.map(x => esc(JOURS[parseD(dOf(x)).getDay()] + ' ' + x.name)).join(' · ')}</div>` : ''}</div>`;
}

// ---------- Progrès : records, badges, séries, comparaison ----------
function weeksBack(n) { const m = monday(new Date()); return Array.from({length: n}, (_, i) => ymd(addDays(m, -7 * (n - 1 - i)))); }
function progressData() {
  const A = D?.activities || []; const runs = A.filter(isRun);
  const max = (arr, f) => arr.reduce((b, x) => (f(x) > (b ? f(b) : -1) ? x : b), null);
  const longest = max(runs, a => a.moving_time || 0), farthest = max(runs, a => a.distance || 0), climb = max(runs, a => a.total_elevation_gain || 0);
  const flat10 = runs.filter(a => (a.distance || 0) >= 10000 && (a.total_elevation_gain || 0) < 150);
  const fastest = flat10.reduce((b, a) => { const p = a.moving_time / (a.distance / 1000); return !b || p < b.p ? {a, p} : b; }, null);
  const ws = weeksBack(52).map(s => weekStats(s));
  const bestW = max(ws, w => w.t), bestDp = max(ws, w => w.dp);
  // série : semaines consécutives avec ≥ 3 sorties course (la semaine en cours compte si déjà atteinte)
  let streak = 0; for (let i = ws.length - 1; i >= 0; i--) { const n = ws[i].runs.length; if (n >= 3) streak++; else if (i === ws.length - 1) continue; else break; }
  const last4 = ws.slice(-5, -1); const pl = last4.reduce((a, w) => a + w.plan.length, 0);
  const done4 = last4.reduce((a, w) => a + (w.adh != null ? w.adh * w.plan.length / 100 : 0), 0);
  const adh4 = pl ? Math.round(done4 / pl * 100) : null;
  const month = runs.filter(a => daysBetween(dOf(a), today()) < 30).reduce((t, a) => t + (a.distance || 0), 0) / 1000;
  const totalKm = runs.reduce((t, a) => t + (a.distance || 0), 0) / 1000, totalDp = runs.reduce((t, a) => t + (a.total_elevation_gain || 0), 0);
  const nRetours = LS.get('retours', []).length + painLog().length;
  const gyms = A.filter(a => a.type === 'WeightTraining').length;
  const badges = [
    ['🥾', 'Première 2 h', (longest?.moving_time || 0) >= 7200], ['⛰', 'Première 3 h', (longest?.moving_time || 0) >= 10800],
    ['🧗', '500 m D+ en une sortie', (climb?.total_elevation_gain || 0) >= 500], ['🏔', '1000 m D+ en une sortie', (climb?.total_elevation_gain || 0) >= 1000],
    ['📈', 'Semaine à 5 h de course', (bestW?.t || 0) >= 18000], ['🗻', '1500 m D+ en une semaine', (bestDp?.dp || 0) >= 1500],
    ['💯', '100 km en 30 jours', month >= 100], ['🔥', '4 semaines d\'affilée à 3 sorties', streak >= 4],
    ['🎯', 'Plan respecté à 90 % (4 sem.)', (adh4 || 0) >= 90], ['🏋️', '10 séances de salle', gyms >= 10],
    ['📝', '10 retours au coach', nRetours >= 10], ['🌍', '1000 km dans l\'année', totalKm >= 1000],
  ];
  // Avancée de chaque badge, dans le même ordre : [où tu en es, objectif, format, explication]
  const h = v => dur(v) || '0', m = v => Math.round(v) + ' m', k = v => Math.round(v) + ' km', n = v => String(v), lg = longest?.moving_time || 0, cl = climb?.total_elevation_gain || 0;
  const long = 'Courir (ou marcher en montée) aussi longtemps en une seule sortie. C\'est ce qui prépare le plus au temps passé debout en trail.', up = 'Cumuler autant de montée en une seule sortie, pour habituer les cuisses à monter et surtout à redescendre.';
  const goals = [[lg, 7200, h, long], [lg, 10800, h, long], [cl, 500, m, up], [cl, 1000, m, up],
    [bestW?.t || 0, 18000, h, 'Additionner 5 heures de course dans une même semaine, réparties sur plusieurs sorties.'], [bestDp?.dp || 0, 1500, m, 'Monter 1500 m en une semaine' + (PROFIL.course ? ', soit plus que le dénivelé du Trail des Glanum.' : ', toutes sorties comprises.')],
    [month, 100, k, 'Courir 100 km sur 30 jours glissants.'], [streak, 4, n, 'Faire au moins 3 sorties course par semaine pendant 4 semaines de suite.'],
    [adh4 || 0, 90, v => v + ' %', 'Faire 9 séances prévues sur 10 pendant 4 semaines, le bon jour.'], [gyms, 10, n, 'Faire 10 séances de musculation sur les 12 derniers mois.'],
    [nRetours, 10, n, 'Envoyer 10 retours de séance. C\'est ce qui permet au coach d\'adapter ton plan.'], [totalKm, 1000, k, 'Courir 1000 km sur les 12 derniers mois.']];
  return {longest, farthest, climb, fastest, bestW, bestDp, streak, adh4, month, totalKm, totalDp, badges, goals, ws};
}
function vProgres() {
  const P = progressData();
  const cur = P.ws[P.ws.length - 1], prev = P.ws[P.ws.length - 2];
  const cmp = (key, lab, a, b, fmt) => { const pct = b ? Math.round((a - b) / b * 100) : null; const mx = Math.max(a, b, 1); return `<div class="cmp"${sk(`wk:${key}:${cur.s}`)}><div class="cmp-h"><span>${lab}</span><b>${fmt(a)}</b>${pct != null ? `<em class="${pct > 0 ? 'up' : pct < 0 ? 'down' : ''}">${pct > 0 ? '+' : ''}${pct} %</em>` : ''}</div><div class="cmp-b"><i style="width:${a / mx * 100}%"></i></div><div class="cmp-b prev"><i style="width:${b / mx * 100}%"></i></div></div>`; };
  const earned = P.badges.filter(b => b[2]).length;
  let h = `<div class="card"><div class="k">Cette semaine vs la précédente</div>
    ${cmp('t', 'Course', cur.t, prev.t, v => dur(v) || '0')}${cmp('km', 'Distance', cur.km, prev.km, v => v.toFixed(1).replace('.', ',') + ' km')}${cmp('dp', 'D+', cur.dp, prev.dp, v => Math.round(v) + ' m')}${cmp('load', 'Charge', cur.load, prev.load, v => Math.round(v))}
    <div class="legend"><span><i style="background:var(--brand)"></i>Cette semaine</span><span><i style="background:var(--line)"></i>Semaine dernière</span></div></div>`;
  h += `<div class="grid2"><div class="card tile"${sk('streak')} style="text-align:center"><div class="k" style="justify-content:center">Série en cours</div><div class="bignum">🔥 ${P.streak}</div><div class="tiny muted">semaine${P.streak > 1 ? 's' : ''} d'affilée à 3 sorties ou plus</div></div>
    <div class="card tile"${sk('adh4')} style="text-align:center"><div class="k" style="justify-content:center">Plan respecté</div>${ring((P.adh4 || 0) / 100, 'var(--t-sl)', P.adh4 != null ? P.adh4 + '%' : '—', '4 sem.', 96)}</div></div>`;
  const rec = [
    ['⏱', 'Plus longue sortie', P.longest && dur(P.longest.moving_time), P.longest],
    ['📏', 'Plus longue distance', P.farthest && km(P.farthest.distance), P.farthest],
    ['⛰', 'Plus de D+ en une sortie', P.climb && Math.round(P.climb.total_elevation_gain) + ' m', P.climb],
    ['⚡', 'Meilleure allure ≥ 10 km (plat)', P.fastest && `${Math.floor(P.fastest.p / 60)}:${pad(Math.round(P.fastest.p % 60))}/km`, P.fastest?.a],
    ['📈', 'Plus grosse semaine', P.bestW && dur(P.bestW.t), null, P.bestW && 'sem. du ' + dayLabel(P.bestW.s), P.bestW && 'wk:t:' + P.bestW.s],
    ['🗻', 'Plus de D+ en une semaine', P.bestDp && Math.round(P.bestDp.dp) + ' m', null, P.bestDp && 'sem. du ' + dayLabel(P.bestDp.s), P.bestDp && 'wk:dp:' + P.bestDp.s],
  ].filter(r => r[2]);
  h += `<div class="card"><div class="k">Records · 12 derniers mois</div>${rec.map(r => `<div class="act" ${r[3] ? `data-act="${esc(r[3].id)}" role="button" tabindex="0"` : sk(r[5])}><div class="rec-ic">${r[0]}</div><div style="flex:1;min-width:0"><div class="m">${esc(r[1])}</div><div class="t">${esc(r[2])}</div></div><div class="m" style="text-align:right">${esc(r[3] ? dayLabel(dOf(r[3])) : r[4] || '')}</div></div>`).join('')}
    <div class="tiny muted" style="margin-top:8px">Sur l'année : ${Math.round(P.totalKm)} km et ${Math.round(P.totalDp).toLocaleString('fr-FR')} m D+.</div></div>`;
  h += `<div class="card"><div class="k">Badges<span class="sp"></span>${earned}/${P.badges.length}</div><div class="badges">${P.badges.map((b, i) => `<div class="badge ${b[2] ? 'on' : ''}"${sk('badge:' + i)}><span>${b[0]}</span><b>${esc(b[1])}</b></div>`).join('')}</div></div>`;
  // Douleurs
  const pl = painLog().filter(x => daysBetween(x.date, today()) <= 45);
  h += `<div class="card"><div class="k">Suivi des douleurs · 45 jours</div>${pl.length ? pl.map(x => `<div class="act" style="cursor:default"><div class="rec-ic" style="background:${x.niveau === 'Forte' ? 'color-mix(in srgb,var(--t-qual) 18%,transparent)' : 'color-mix(in srgb,var(--z3) 20%,transparent)'}">${x.niveau === 'Forte' ? '🔴' : '🟠'}</div><div style="flex:1"><div class="t" style="text-transform:capitalize">${esc(x.zone)}</div><div class="m">${esc(dayLabel(x.date))} · ${esc(x.seance)}</div></div><span class="pill" style="margin:0">${esc(x.niveau)}</span></div>`).join('') : '<div class="muted small">Aucune douleur signalée 👍 Signale-les dans tes retours de séance, je les suis ici.</div>'}</div>`;
  h += shoesHTML();
  return h;
}

// ---------- Chaussures ----------
let GEAR = null, SHOES = [];
async function loadGear() { if (GEAR !== null) return; GEAR = []; try { const g = await api('/athlete/0/gear'); GEAR = (g || []).filter(x => /shoe/i.test(x.type || '') && !x.retired); render(); } catch (e) { GEAR = []; } }
function shoesHTML() {
  loadGear();
  const local = LS.get('shoes', []);
  const runs = (D?.activities || []).filter(isRun);
  const list = [
    ...(GEAR || []).map(g => ({nom: g.name, km: (g.distance || 0) / 1000, src: 'Intervals'})),
    ...local.map((s, i) => ({nom: s.nom, km: (+s.base || 0) + runs.filter(a => dOf(a) >= s.start && (!s.end || dOf(a) <= s.end)).reduce((t, a) => t + (a.distance || 0), 0) / 1000, i, src: 'app', start: s.start})),
  ];
  SHOES = list;
  return `<div class="card"><div class="k">👟 Chaussures</div>
    ${list.length ? list.map(s => { const pct = Math.min(1, s.km / 800); const col = s.km >= 700 ? 'var(--t-qual)' : s.km >= 550 ? 'var(--z3)' : 'var(--t-sl)'; return `<div class="shoe"${sk('shoe:' + list.indexOf(s))}><div style="display:flex;gap:8px;align-items:baseline"><b style="flex:1">${esc(s.nom)}</b><span class="small"><b>${Math.round(s.km)}</b> / 800 km</span>${s.src === 'app' ? `<button class="x" data-x="delshoe" data-i="${s.i}">✕</button>` : ''}</div><div class="prog"><i style="width:${pct * 100}%;background:${col}"></i></div><div class="tiny muted">${s.km >= 700 ? '⚠️ Usure avancée : prévois une nouvelle paire et alterne.' : s.km >= 550 ? 'Bientôt à remplacer : commence à en roder une nouvelle.' : 'En forme.'}${s.start ? ' · depuis le ' + esc(dayLabel(s.start)) : ''}</div></div>`; }).join('') : '<div class="muted small">Ajoute ta paire actuelle : l\'app additionne tes km de course depuis la date de début.</div>'}
    <div class="row" style="margin-top:10px"><input type="text" id="shN" placeholder="Modèle"><input type="text" id="shK" placeholder="km déjà faits" inputmode="numeric" style="max-width:120px"></div>
    <button class="btn ghost sm" data-x="addshoe">Ajouter une paire (à partir d'aujourd'hui)</button></div>`;
}

// ---------- Actions ----------
function extraAction(el) {
  const x = el.dataset.x;
  if (/^chat/.test(x)) return chatAction(el);
  if (/^gpx/.test(x)) return gpxAction(el);
  if (/^stat/.test(x)) return statAction(el);
  if (x === 'race') return raceSheet();
  if (x === 'recap') return openSheet(recapHTML(true, el.dataset.s));
  if (x === 'addcp') {
    const n = $('#cpN').value.trim(), k = parseFloat(($('#cpK').value || '').replace(',', '.')), d = parseInt($('#cpD').value || '0', 10);
    if (!n || isNaN(k)) return toast('Indique au moins un nom et un km.');
    const est = raceEstimate(); const cps = LS.get('ravitos', cpsDefaut(est));
    cps.push({nom: n, km: k, dp: isNaN(d) ? 0 : d}); LS.set('ravitos', cps); haptic(); return raceSheet();
  }
  if (x === 'delcp') { const est = raceEstimate(); const cps = LS.get('ravitos', []).sort((a, b) => a.km - b.km); cps.splice(+el.dataset.i, 1); LS.set('ravitos', cps); return raceSheet(); }
  if (x === 'rchk') { const c = LS.get('racechk', {}); c[el.dataset.k] = !c[el.dataset.k]; LS.set('racechk', c); haptic(); el.classList.toggle('on'); el.querySelector('.box').textContent = c[el.dataset.k] ? '✓' : ''; return; }
  if (x === 'addshoe') { const n = $('#shN').value.trim(); if (!n) return toast('Indique le modèle.'); const s = LS.get('shoes', []); s.push({nom: n, base: parseInt($('#shK').value || '0', 10) || 0, start: today()}); LS.set('shoes', s); haptic(); return render(); }
  if (x === 'delshoe') { const s = LS.get('shoes', []); s.splice(+el.dataset.i, 1); LS.set('shoes', s); return render(); }
}
