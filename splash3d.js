'use strict';
// Animation d'ouverture : un coureur enchaîne les sommets de la saison (les mêmes que l'écran Entraînement)
// jusqu'à celui de la course, pendant que le soleil gagne les Alpilles. Canvas 2D, sans dépendance.
// peaks : [{m: mètres de montée}], le dernier est la course. still : une seule image, sans mouvement.
function splash3d(host, onEnd, {peaks = [], still = false} = {}) {
  const DUR = still ? 1300 : 3400;
  const cv = document.createElement('canvas'); cv.className = 'sp-cv'; host.prepend(cv);
  const ctx = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight, wide = W >= 900;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => t * t * (3 - 2 * t);
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const DARK = '#1c1c1c', CREAM = '#efede6', ORANGE = '#d2691e';

  document.fonts?.load?.('600 20px "Barlow Condensed"'); document.fonts?.load?.('800 20px "Barlow Condensed"');

  // ---------- La crête : un sommet par grosse sortie ----------
  const P = peaks.length > 1 ? peaks : [550, 700, 1000, 1300].map(m => ({m}));
  const step = wide ? Math.min(W * .38, 620) : W * .86, top = Math.max(...P.map(p => p.m), 600);
  const BASE = H * (wide ? .86 : .82), sc = H * (wide ? .4 : .34) / top, X0 = W * .5;
  const xs = P.map((_, i) => X0 + i * step), hs = P.map(p => Math.max(p.m, 120) * sc);
  const half = hs.map(h => step * .5 + h * .42), SUMX = xs[xs.length - 1], WW = SUMX + W;
  const smoothY = x => {
    let v = H * .035 + Math.sin(x / step * 2.1) * H * .012;
    for (let i = 0; i < xs.length; i++) { const t = Math.abs(x - xs[i]) / half[i]; if (t < 1) v = Math.max(v, hs[i] * Math.pow(1 - t, 1.12)); }
    return BASE - v;
  };
  const noise = (n, w) => { const a = Array.from({length: n}, () => rnd() * 2 - 1); return x => { const q = Math.abs(x) / w, i = Math.floor(q) % (n - 1), f = q % 1; return a[i] * (1 - f) + a[i + 1] * f; }; };
  const jag = noise(900, wide ? 11 : 8), jagB = noise(700, wide ? 16 : 11), jagC = noise(200, step * .45);
  const near = x => { let d = 1e9; for (const X of xs) d = Math.min(d, Math.abs(x - X)); return Math.min(1, d / (step * .08)); };
  const groundY = x => smoothY(x) + jag(x) * H * .007 * near(x);
  const backY = x => BASE - H * .1 - (jagC(x) + 1) * H * .055 - jagB(x) * H * .008;
  // versant éclairé de chaque sommet, à droite
  const faces = xs.map((X, i) => {
    let w = 0; while (w < half[i] * .6 && smoothY(X + w + 4) >= smoothY(X + w)) w += 4; // s'arrête au creux
    const r = []; for (let k = 0; k <= 24; k++) { const x = X + w * k / 24; r.push([x, groundY(x)]); }
    const [ex, ey] = r[r.length - 1], ty = r[0][1], hh = ey - ty;
    [[.8, .99], [.6, .93], [.46, .84], [.34, .75], [.3, .58], [.19, .49], [.16, .31], [.06, .18]].forEach(([t, f]) => r.push([X + (ex - X) * t, ty + hh * f + 2]));
    return r;
  });
  // sapins en silhouette, dans les creux
  const trees = (y, gap, lo, h0) => { const l = []; for (let x = -W; x < WW + W; x += gap * (.35 + rnd() * 1.3)) if (y(x) > lo) l.push([x, h0 * (.55 + rnd() * .9)]); return l; };
  const tA = trees(groundY, wide ? 38 : 28, BASE - H * .075, H * .062), tB = trees(backY, wide ? 22 : 16, 0, H * .04);
  const fir = (x, y, h) => {
    ctx.moveTo(x, y - h); for (let k = 1; k <= 4; k++) { ctx.lineTo(x + h * .062 * k, y - h * (1 - k * .24)); ctx.lineTo(x + h * .03 * k, y - h * (1.02 - k * .24)); }
    ctx.lineTo(x + h * .03, y + 4); ctx.lineTo(x - h * .03, y + 4);
    for (let k = 4; k >= 1; k--) { ctx.lineTo(x - h * .03 * k, y - h * (1.02 - k * .24)); ctx.lineTo(x - h * .062 * k, y - h * (1 - k * .24)); } ctx.closePath();
  };
  function ridge(y, list, col, from) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(from - 20, H * 1.4);
    for (let x = from - 20; x <= from + W + 20; x += 3) ctx.lineTo(x, y(x)); ctx.lineTo(from + W + 20, H * 1.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); for (const [x, h] of list) if (x > from - 40 && x < from + W + 40) fir(x, y(x), h); ctx.fill();
  }

  // ---------- Le ciel : le vrai relief des Alpilles ----------
  const img = new Image(); let imgAt = 0; img.onload = () => { imgAt = performance.now(); if (still) frame(t0 + DUR); };
  img.src = wide ? 'relief.jpg' : 'relief-ph.jpg';
  const skyH = H * (wide ? .92 : 1.02);

  // ---------- Le parcours, à vitesse régulière ----------
  const START = xs[0] - step * .62, samp = []; let L = 0;
  const pathY = x => (smoothY(x - 5) + smoothY(x) * 2 + smoothY(x + 5)) / 4;
  for (let x = START; x <= SUMX; x += 3) { const y = x > SUMX - 5 ? smoothY(x) : pathY(x), q = samp[samp.length - 1]; if (q) L += Math.hypot(3, (y - q[1]) * .55); samp.push([x, y, L]); }
  const along = s => {
    const v = clamp(s, 0, 1) * L; let lo = 0, hi = samp.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (samp[m][2] < v) lo = m; else hi = m; }
    const a = samp[lo], b = samp[hi], f = (v - a[2]) / ((b[2] - a[2]) || 1);
    return {x: a[0] + 3 * f, y: a[1] + (b[1] - a[1]) * f, slope: Math.atan2(a[1] - b[1], 3)};
  };

  function limb(a, m, b, w0, w1) {
    const cx = 2 * m[0] - (a[0] + b[0]) / 2, cy = 2 * m[1] - (a[1] + b[1]) / 2, l = [], r = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, u = 1 - t, x = u * u * a[0] + 2 * u * t * cx + t * t * b[0], y = u * u * a[1] + 2 * u * t * cy + t * t * b[1];
      const dx = 2 * u * (cx - a[0]) + 2 * t * (b[0] - cx), dy = 2 * u * (cy - a[1]) + 2 * t * (b[1] - cy), n = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
      l.push([x - dy / n * w, y + dx / n * w]); r.push([x + dy / n * w, y - dx / n * w]);
    }
    ctx.beginPath(); l.concat(r.reverse()).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
  }
  const pt = (o, a, n) => [o[0] + Math.sin(a) * n, o[1] + Math.cos(a) * n];
  function runner(x, y, ph, s, slope, stop) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-clamp(slope, -.9, .9) * .22 * (1 - stop));
    const amp = 1 - stop, bob = -Math.abs(Math.cos(ph)) * 2.2 * amp, lean = 1 - stop * .9;
    const hip = [0, -25 + bob], sh = [8 * lean, -43 + bob], head = [13.5 * lean, -52.5 + bob];
    const ang = (p, k) => [.8 * Math.sin(p) * amp + k * .16 * stop, (.2 + 1.4 * Math.max(0, Math.sin(p - 1.2))) * amp];
    // le pied d'appui touche le sol
    const low = (p, k) => { const [th, kb] = ang(p, k); return hip[1] + 13 * Math.cos(th) + 13 * Math.cos(th - kb); };
    ctx.translate(0, -Math.max(low(ph, 1), low(ph + Math.PI, -1)) * .85);
    const leg = (p, k) => { const [th, kb] = ang(p, k), kn = pt(hip, th, 13), ft = pt(kn, th - kb, 13); limb(hip, kn, ft, 7, 2.6); limb(ft, [ft[0] + 2.4, ft[1] + .4], [ft[0] + 5, ft[1] + .6], 2.6, 1.6); };
    // bras levés à l'arrivée
    const arm = (p, k) => { const ua = -1.05 * Math.sin(p) * amp + k * 2.5 * stop, el = pt(sh, ua, 10), hd = pt(el, ua + 1.6 * amp + k * .25 * stop, 10); limb(sh, el, hd, 4.4, 2); };
    ctx.fillStyle = '#b9b5a6'; arm(ph, -1); leg(ph + Math.PI, -1);
    ctx.fillStyle = ORANGE; limb([hip[0] - .5, hip[1] + 2], [4 * lean, -34 + bob], [sh[0], sh[1] - 2], 6.5, 9);
    ctx.fillStyle = CREAM; leg(ph, 1); arm(ph + Math.PI, 1);
    ctx.beginPath(); ctx.arc(head[0], head[1], 5.4, 0, 7); ctx.fill();
    ctx.restore();
  }

  // ---------- Boucle ----------
  // départ et arrivée en douceur, vitesse constante entre les deux
  const ease = k => { const a = .08, b = .14, v = 1 / (1 - a / 2 - b / 2); return k < a ? v * k * k / (2 * a) : k > 1 - b ? 1 - v * (1 - k) * (1 - k) / (2 * b) : v * (k - a / 2); };
  const t0 = performance.now(); let raf, ended = false, frozen = false;
  const big = wide ? 40 : 27, small = wide ? 24 : 18;
  function frame(now) {
    const T = clamp((now - t0) / DUR, 0, 1), k = still ? 1 : clamp(T / .8, 0, 1), stop = still ? 1 : clamp((T - .78) / .08, 0, 1);
    const r = along(ease(k));
    const at = wide ? .4 + .24 * smooth(k) : .5, camX = r.x - W * at, camY = Math.min(0, (r.y - H * .62) * .3), e = smooth(clamp(T * 1.25, 0, 1));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H * .6); g.addColorStop(0, '#3e504c'); g.addColorStop(1, '#8b8f80'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (imgAt) {
      const s = Math.max(W * 1.12 / img.width, skyH / img.height) * 1.22, iw = img.width * s, ih = img.height * s;
      ctx.drawImage(img, -(iw - W) * (.35 + .5 * k), -(ih - skyH) * .42 - camY * .15, iw, ih);
    }
    // la nuit se lève
    ctx.fillStyle = `rgba(13,21,16,${.86 * (1 - e)})`; ctx.fillRect(0, 0, W, H);
    const sh = ctx.createLinearGradient(0, 0, wide ? W * .75 : 0, wide ? 0 : H * .5); sh.addColorStop(0, `rgba(19,31,21,${wide ? .66 : .5})`); sh.addColorStop(1, 'rgba(19,31,21,0)'); ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(-camX * .45, -camY * .5); ridge(backY, tB, '#202e25', camX * .45); ctx.restore();
    ctx.translate(-camX, -camY); ridge(groundY, tA, DARK, camX);
    faces.forEach((f, i) => {
      if (xs[i] < camX - step || xs[i] > camX + W + step) return;
      const on = i === xs.length - 1 ? stop : clamp((r.x - xs[i]) / (step * .12), 0, 1);
      ctx.beginPath(); f.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
      ctx.fillStyle = '#2b352d'; ctx.fill(); if (on) { ctx.globalAlpha = on; ctx.fillStyle = '#a85218'; ctx.fill(); ctx.globalAlpha = 1; }
    });
    // trace laissée derrière lui
    ctx.strokeStyle = ORANGE; ctx.lineWidth = wide ? 6 : 4.5; ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); let first = true;
    for (const q of samp) { if (q[0] > r.x) break; if (q[0] < camX - 10) continue; first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.lineTo(r.x, r.y); ctx.stroke();
    const rs = wide ? 2.2 : 1.75;
    runner(r.x, r.y - 1, (r.x - START) / (wide ? 30 : 24), rs, r.slope, stop);
    ctx.textAlign = 'center';
    P.forEach((p, i) => {
      const last = i === xs.length - 1, d = Math.abs(r.x - xs[i]) / step, y = groundY(xs[i]);
      if (!p.m || d > 2.2 || (last && !stop)) return;
      // laisse passer le coureur : le chiffre s'efface quand il est dessus
      const a = last ? stop : clamp((d - .1) / .14, 0, 1) * .9 * (r.x > xs[i] ? clamp((1 - d) / .3, 0, 1) : 1);
      ctx.globalAlpha = a; ctx.fillStyle = CREAM; ctx.font = `${last ? 800 : 600} ${last ? big : small}px "Barlow Condensed","Arial Narrow",sans-serif`;
      ctx.fillText(p.m + ' m', xs[i], y - (last ? 74 * rs + 8 : 14)); ctx.globalAlpha = 1;
    });
    if (frozen) return;
    if (T >= 1 && !still) return finish();
    if (!still) raf = requestAnimationFrame(frame);
  }
  function finish() { if (ended) return; ended = true; cancelAnimationFrame(raf); onEnd && onEnd(); }
  if (still) { frame(t0 + DUR); setTimeout(finish, DUR); } else raf = requestAnimationFrame(frame);
  finish.at = p => { frozen = true; cancelAnimationFrame(raf); frame(t0 + p * DUR); }; // image fixe, pour les contrôles
  return finish;
}
