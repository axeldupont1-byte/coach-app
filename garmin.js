'use strict';
/* Valeurs exactes de la montre : l'app lit le résumé écrit par la Garmin dans le fichier .fit
   d'origine, qu'Intervals.icu reçoit de Garmin Connect après chaque séance. Aucun mot de passe
   Garmin, aucun serveur. Le fichier n'est pas gardé : seules quelques valeurs restent sur le téléphone. */

const GARMIN_RECENT = 28; // jours toujours relus en premier
const GARMIN_OLD = 8;     // anciennes séances complétées à chaque ouverture (un fichier peut peser 500 Ko)
let GARMIN = {}; try { GARMIN = JSON.parse(STORE.getItem('garmin')) || {}; } catch (e) {} // id d'activité -> valeurs, ou {x: nombre d'échecs}

// ---------- Lecture du fichier .fit ----------
// Champs du message « session » : numéro -> [nom, échelle]
const FIT_SESSION = {7: ['ecoule', 1000], 8: ['t', 1000], 9: ['dist', 100], 11: ['cal', 1], 16: ['fc', 1], 17: ['fcmax', 1], 18: ['cad', 1], 22: ['dp', 1], 23: ['dm', 1], 24: ['te', 10], 92: ['cadf', 128], 137: ['tea', 10], 168: ['load', 65536]};
// Type de base -> [taille, lecture, valeur « vide »]
const FIT_BASE = {
  0x00: [1, 'getUint8', 0xff], 0x01: [1, 'getInt8', 0x7f], 0x02: [1, 'getUint8', 0xff], 0x0a: [1, 'getUint8', 0],
  0x83: [2, 'getInt16', 0x7fff], 0x84: [2, 'getUint16', 0xffff], 0x8b: [2, 'getUint16', 0],
  0x85: [4, 'getInt32', 0x7fffffff], 0x86: [4, 'getUint32', 0xffffffff], 0x8c: [4, 'getUint32', 0],
};
function fitSummary(buf) {
  const v = new DataView(buf), txt = o => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buf.byteLength < 14 || txt(8) !== '.FIT') throw new Error('Fichier .fit attendu');
  const defs = {}, sessions = [];
  let maker = null, p = v.getUint8(0);
  const end = Math.min(buf.byteLength, p + v.getUint32(4, true));
  while (p < end) {
    const h = v.getUint8(p++), compact = h & 0x80, local = compact ? (h >> 5) & 3 : h & 15;
    if (!compact && h & 0x40) { // définition d'un message
      const le = v.getUint8(p + 1) === 0, num = v.getUint16(p + 2, le), n = v.getUint8(p + 4), f = [];
      p += 5;
      let size = 0;
      for (let i = 0; i < n; i++, p += 3) { const s = v.getUint8(p + 1); f.push([v.getUint8(p), size, s, v.getUint8(p + 2)]); size += s; }
      if (h & 0x20) { const d = v.getUint8(p++); for (let i = 0; i < d; i++, p += 3) size += v.getUint8(p + 1); }
      defs[local] = {le, num, f, size};
      continue;
    }
    const d = defs[local];
    if (!d) throw new Error('Fichier .fit illisible');
    if (d.num === 18 || d.num === 0) {
      const m = {};
      for (const [id, off, size, base] of d.f) {
        const b = FIT_BASE[base]; if (!b || size !== b[0]) continue;
        const x = v[b[1]](p + off, d.le); if (x !== b[2]) m[id] = x;
      }
      if (d.num === 0) maker = m[1] ?? maker; else sessions.push(m);
    }
    p += d.size;
  }
  if (sessions.length !== 1) throw new Error('Résumé de séance absent ou multiple');
  const out = {};
  for (const [id, [nom, ech]] of Object.entries(FIT_SESSION)) if (sessions[0][id] != null) out[nom] = Math.round(sessions[0][id] / ech * 1000) / 1000;
  if (out.cad != null) out.cad = Math.round((out.cad + (out.cadf || 0)) * 100) / 100;
  delete out.cadf;
  out.garmin = maker === 1;
  return out;
}
async function fitBytes(r) {
  const buf = await r.arrayBuffer(), b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// ---------- Valeurs de la montre posées sur les activités d'Intervals ----------
const garminOk = a => PROFIL.fit && (isRun(a) || a.type === 'WeightTraining') && a.source !== 'STRAVA' && a.source !== 'MANUAL';
const garminTodo = a => { const g = GARMIN[a.id]; return garminOk(a) && (!g || g.x < 3); };
function garminApply(a) {
  const g = GARMIN[a.id]; if (!g || g.x || !g.garmin) return;
  a.g = g;
  const pose = (k, v) => { if (v != null) a[k] = v; };
  pose('moving_time', g.t); pose('total_elevation_gain', g.dp); pose('calories', g.cal);
  pose('average_heartrate', g.fc); pose('max_heartrate', g.fcmax);
  if (g.dist) a.distance = g.dist;
  if (isRun(a)) pose('average_cadence', g.cad);
}
const garminApplyAll = l => (l || []).forEach(garminApply);
async function garminRead(a) {
  try {
    const r = await fetch(`${API}/activity/${encodeURIComponent(a.id)}/file`, {headers: {Authorization: 'Basic ' + btoa('API_KEY:' + getKey())}});
    if ([401, 403, 429].includes(r.status) || r.status >= 500) return false; // clé, limite ou panne : on réessaiera à la prochaine ouverture
    if (!r.ok) throw new Error('Intervals.icu a répondu ' + r.status);
    GARMIN[a.id] = fitSummary(await fitBytes(r));
  } catch (e) {
    if (e instanceof TypeError) return false; // réseau coupé : pas un échec du fichier
    GARMIN[a.id] = {x: (GARMIN[a.id]?.x || 0) + 1};
    try { LS.set('garmin', GARMIN); } catch (x) {}
    return false;
  }
  try { LS.set('garmin', GARMIN); } catch (e) {} // mémoire pleine : relu à la prochaine ouverture
  garminApply(a);
  return !!a.g;
}
let garminBusy = false;
async function garminSync() {
  if (garminBusy || !getKey() || !navigator.onLine) return;
  garminBusy = true;
  try {
    const l = (D?.activities || []).filter(garminTodo).sort((a, b) => String(b.start_date_local).localeCompare(String(a.start_date_local)));
    const recent = l.filter(a => daysBetween(dOf(a), today()) <= GARMIN_RECENT), old = l.filter(a => !recent.includes(a)).slice(0, GARMIN_OLD);
    for (const lot of [recent.slice(0, 3), recent.slice(3), old]) {
      let neuf = false;
      for (let i = 0; i < lot.length; i += 3) neuf = (await Promise.all(lot.slice(i, i + 3).map(garminRead))).some(Boolean) || neuf;
      if (!neuf) continue;
      garminApplyAll(D?.activities);
      try { LS.set('cache', D); } catch (e) {}
      render();
    }
  } finally { garminBusy = false; }
}
