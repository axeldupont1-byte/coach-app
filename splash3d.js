// Animation d'ouverture : un coureur stylisé court de gauche à droite et franchit
// plusieurs montagnes ; la caméra le suit de côté. Plans en profondeur (parallaxe),
// lumière du lever de soleil, brume, particules. Canvas 2D, sans dépendance.
function splash3d(host, onEnd) {
  const DUR = 5400;
  const cv = document.createElement('canvas'); cv.className = 'sp-cv'; host.prepend(cv);
  const ctx = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';

  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => t * t * (3 - 2 * t);

  // ---------- Terrain du premier plan : plusieurs montagnes à franchir ----------
  const WW = W * 4.4;                       // largeur du monde
  const BASE = H * .86;
  const PEAKS = [[.95, .20, .30], [1.85, .29, .34], [2.75, .24, .30], [3.75, .40, .40]]; // x (en W), hauteur (en H), largeur (en W)
  const groundY = x => {
    let y = BASE;
    PEAKS.forEach(([px, ph, pw]) => { const d = (x - px * W) / (pw * W); y -= ph * H * Math.exp(-d * d * 2.2); });
    return y + Math.sin(x * .035) * 3 + Math.sin(x * .011 + 1) * 6;
  };
  const SUMX = PEAKS[3][0] * W, SUMY = groundY(SUMX);
  const START = W * .15, END = SUMX;
  // longueur de chemin pour une vitesse régulière
  const samp = []; let L = 0;
  for (let x = START; x <= END; x += 4) { const y = groundY(x); if (samp.length) L += Math.hypot(4, y - samp[samp.length - 1][1]); samp.push([x, y, L]); }
  const along = s => {
    const v = clamp(s, 0, 1) * L; let lo = 0, hi = samp.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (samp[m][2] < v) lo = m; else hi = m; }
    const a = samp[lo], b = samp[hi], f = (v - a[2]) / ((b[2] - a[2]) || 1);
    return {x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, slope: Math.atan2(a[1] - b[1], b[0] - a[0])};
  };

  const near = document.createElement('canvas'); near.width = WW * dpr; near.height = H * dpr;
  (() => {
    const c = near.getContext('2d'); c.scale(dpr, dpr);
    c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= WW; x += 3) c.lineTo(x, groundY(x)); c.lineTo(WW, H); c.closePath();
    const g = c.createLinearGradient(0, SUMY, 0, H); g.addColorStop(0, '#3c4396'); g.addColorStop(.45, '#282c63'); g.addColorStop(1, '#14162e');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    // versants : face au soleil (descente vers la droite) éclairée, l'autre à l'ombre
    for (let x = 0; x <= WW; x += 2) {
      const dy = groundY(x + 2) - groundY(x - 2);
      const lit = clamp(dy / 3, -1, 1);
      const gy = groundY(x);
      const gr = c.createLinearGradient(0, gy, 0, gy + H * .3);
      gr.addColorStop(0, lit > 0 ? `rgba(255,170,90,${lit * .30})` : `rgba(8,8,30,${-lit * .32})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(x - 1, gy, 2.2, H * .3);
    }
    // neige sur le dernier sommet
    const sn = c.createLinearGradient(0, SUMY, 0, SUMY + H * .07); sn.addColorStop(0, 'rgba(248,250,252,.9)'); sn.addColorStop(1, 'rgba(248,250,252,0)');
    c.fillStyle = sn; c.fillRect(SUMX - W * .25, SUMY - 4, W * .5, H * .07);
    // rochers
    for (let i = 0; i < 220; i++) { const x = rnd() * WW, y = groundY(x) + 14 + rnd() * H * .35; c.fillStyle = `rgba(0,0,0,${.1 + rnd() * .14})`; c.beginPath(); c.ellipse(x, y, 2 + rnd() * 7, 1 + rnd() * 3, 0, 0, 7); c.fill(); }
    // sapins sur les pentes (pas sur le sentier)
    for (let i = 0; i < 160; i++) {
      const x = rnd() * WW, gy = groundY(x), y = gy + 18 + Math.pow(rnd(), 1.3) * H * .3;
      if (gy < SUMY + H * .06) continue;
      const h = 16 + rnd() * 18 + (y - gy) * .12;
      c.fillStyle = `rgba(20,22,${48 + rnd() * 22 | 0},.95)`;
      for (let k = 0; k < 3; k++) { const yy = y - k * h * .28; c.beginPath(); c.moveTo(x, yy - h * .55); c.lineTo(x - h * (.32 - k * .07), yy); c.lineTo(x + h * (.32 - k * .07), yy); c.fill(); }
      c.fillStyle = 'rgba(255,170,90,.2)'; const ty = y - 2 * h * .28; c.beginPath(); c.moveTo(x, ty - h * .55); c.lineTo(x + h * .18, ty); c.lineTo(x, ty); c.fill();
    }
    c.restore();
    // liseré lumineux sur toute la crête + sentier
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let x = 3; x <= WW; x += 3) { const dy = groundY(x) - groundY(x - 3); c.strokeStyle = `rgba(255,195,130,${.25 + clamp(dy / 2, 0, 1) * .5})`; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 3, groundY(x - 3)); c.lineTo(x, groundY(x)); c.stroke(); }
    c.setLineDash([3, 8]); c.strokeStyle = 'rgba(255,225,180,.75)'; c.lineWidth = 2;
    c.beginPath(); for (let x = START; x <= END; x += 3) x === START ? c.moveTo(x, groundY(x) + 6) : c.lineTo(x, groundY(x) + 6); c.stroke(); c.setLineDash([]);
  })();

  // ---------- Plans lointains (plus ils sont loin, moins ils défilent) ----------
  const FAR = [104, 148, 128], NEARC = [30, 72, 48], HAZE = [246, 190, 130];
  const PAR = [.12, .25, .45];
  function layer(k, n) {
    const d = k / (n - 1), LWd = W + (WW - W) * PAR[k] + 20;
    const oc = document.createElement('canvas'); oc.width = LWd * dpr; oc.height = H * dpr;
    const c = oc.getContext('2d'); c.scale(dpr, dpr);
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6], pts = [], per = W * (1.3 + .3 * k);
    const b0 = H * (.50 + d * .12), amp = H * (.16 + d * .06);
    for (let x = 0; x <= LWd; x += 3) { const u = x / per * Math.PI * 2;
      pts.push([x, b0 - amp * (.6 * (1 - Math.abs(Math.sin(u * .9 + ph[0]))) + .3 * (1 - Math.abs(Math.sin(u * 2.3 + ph[1]))) + .1 * Math.sin(u * 6 + ph[2]))]); }
    const col = mix(mix(FAR, NEARC, d), HAZE, (1 - d) * .38);
    c.beginPath(); c.moveTo(0, H); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(LWd, H); c.closePath();
    const g = c.createLinearGradient(0, b0 - amp, 0, H); g.addColorStop(0, rgb(col)); g.addColorStop(1, rgb(mix(col, [20, 22, 50], .55)));
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    if (d < .6) { const top = b0 - amp * .92, sg = c.createLinearGradient(0, top - amp * .1, 0, top + H * .05); sg.addColorStop(0, 'rgba(248,250,252,.85)'); sg.addColorStop(1, 'rgba(248,250,252,0)'); c.fillStyle = sg; c.fillRect(0, top - amp * .1, LWd, H * .07); }
    const f = c.createLinearGradient(0, b0, 0, H); f.addColorStop(0, 'rgba(255,214,170,0)'); f.addColorStop(1, `rgba(255,214,170,${.3 * (1 - d)})`);
    c.fillStyle = f; c.fillRect(0, 0, LWd, H); c.restore();
    c.lineWidth = 1.5; c.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) { const dy = pts[i][1] - pts[i - 1][1]; if (dy <= 0) continue;
      c.strokeStyle = `rgba(255,190,120,${Math.min(.7, dy / 2) * (.3 + .4 * (1 - d))})`; c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke(); }
    return oc;
  }
  const NL = 3, layers = []; for (let k = 0; k < NL; k++) layers.push(layer(k, NL));

  const parts = Array.from({length: 60}, () => ({x: rnd() * W, y: rnd() * H, z: .3 + rnd() * .7, r: .6 + rnd() * 1.6, ph: rnd() * 6}));
  const stars = Array.from({length: 45}, () => ({x: rnd() * W, y: rnd() * H * .5, r: .4 + rnd() * 1.1, ph: rnd() * 6}));

  function taper(a, m, b, w0, w1, col) {
    const cx = 2 * m[0] - (a[0] + b[0]) / 2, cy = 2 * m[1] - (a[1] + b[1]) / 2;
    const Lp = [], Rp = [], N = 14;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const x = u * u * a[0] + 2 * u * t * cx + t * t * b[0], y = u * u * a[1] + 2 * u * t * cy + t * t * b[1];
      const dx = 2 * u * (cx - a[0]) + 2 * t * (b[0] - cx), dy = 2 * u * (cy - a[1]) + 2 * t * (b[1] - cy), l = Math.hypot(dx, dy) || 1;
      const w = (w0 + (w1 - w0) * t) * (1 + .35 * Math.sin(Math.PI * t)) / 2;
      Lp.push([x - dy / l * w, y + dx / l * w]); Rp.push([x + dy / l * w, y - dx / l * w]);
    }
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]);
    Lp.forEach(p => ctx.lineTo(p[0], p[1])); for (let i = Rp.length - 1; i >= 0; i--) ctx.lineTo(Rp[i][0], Rp[i][1]);
    ctx.closePath(); ctx.fill();
  }
  const P = (o, ang, len) => [o[0] + Math.sin(ang) * len, o[1] + Math.cos(ang) * len];
  function runner(x, y, dir, ph, sc, slope) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(0, 1, 15 * sc, 3 * sc, 0, 0, 7); ctx.fill();
    ctx.scale(dir * sc, sc); ctx.rotate(-slope * .2);
    const bob = -Math.abs(Math.cos(ph)) * 2.2;
    const hip = [0, -24 + bob], sh = [9.5, -41 + bob], head = [17, -49 + bob];
    const leg = (p, col) => {
      const th = .75 * Math.sin(p), kb = .25 + 1.35 * Math.max(0, Math.sin(p - 1.2));
      const knee = P(hip, th, 12.5), foot = P(knee, th - kb, 13);
      taper(hip, knee, foot, 6.5, .8, col);
    };
    const arm = (p, col) => {
      const ua = -1.05 * Math.sin(p), elbow = P(sh, ua, 10.5), hand = P(elbow, ua + 1.6, 10);
      taper(sh, elbow, hand, 5.6, .7, col);
    };
    const back = 'rgba(200,214,226,.95)', front = '#ffffff';
    arm(ph, back); leg(ph + Math.PI, back);
    taper([hip[0] - 1.5, hip[1] + 1.5], [3.5, -32 + bob], sh, 3.5, 8, front);
    leg(ph, front); arm(ph + Math.PI, front);
    ctx.fillStyle = front; ctx.beginPath(); ctx.arc(head[0], head[1], 6, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(251,146,60,.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(head[0], head[1], 6, -1.3, .9); ctx.stroke();
    ctx.restore();
  }

  // ---------- Boucle ----------
  const t0 = performance.now(); let raf, ended = false;
  function frame(now) {
    const T = (now - t0) / DUR, t = clamp(T, 0, 1);
    const k = clamp(t / .86, 0, 1);
    const prog = k < .06 ? k * k / .12 : k > .94 ? 1 - (1 - k) * (1 - k) / .12 : (k - .03) / .94;
    const r = along(prog);
    const camX = clamp(r.x - W * .40, 0, WW - W);
    const camY = (r.y - H * .64) * .25;     // léger mouvement vertical
    const e = smooth(t);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, rgb(mix([12, 13, 34], [56, 62, 120], e)));
    sky.addColorStop(.45, rgb(mix([34, 36, 80], [186, 118, 140], e)));
    sky.addColorStop(.75, rgb(mix([70, 72, 120], [250, 205, 170], e)));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    stars.forEach(s => { ctx.fillStyle = `rgba(255,255,255,${(1 - e) * (.4 + .6 * Math.abs(Math.sin(now / 600 + s.ph)))})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); });
    // soleil (très loin : défile à peine)
    const sunX = W * (.85 - .25 * (camX / (WW - W))), sunY = H * (.66 - .36 * e);
    const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * .55);
    halo.addColorStop(0, 'rgba(255,244,214,.95)'); halo.addColorStop(.08, 'rgba(255,214,150,.7)'); halo.addColorStop(.35, 'rgba(251,146,60,.2)'); halo.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(sunX, sunY); ctx.rotate(now / 9000);
    for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI * 2 / 14); ctx.fillStyle = `rgba(255,200,140,${.035 * e})`; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(H, -H * .05); ctx.lineTo(H, H * .05); ctx.fill(); }
    ctx.restore();
    layers.forEach((lc, i) => {
      const px = -camX * PAR[i], py = -camY * PAR[i] + H * .04;
      ctx.drawImage(lc, px, py, lc.width / dpr, H);
      const fy = H * (.56 + i * .07) + py;
      const fg = ctx.createLinearGradient(0, fy - 30, 0, fy + 60); fg.addColorStop(0, 'rgba(255,220,180,0)'); fg.addColorStop(.5, `rgba(255,220,180,${.09 + .06 * e})`); fg.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = fg; ctx.fillRect(-W * .1 + Math.sin(now / 2000 + i) * 20, fy - 30, W * 1.2, 90);
    });
    ctx.translate(-camX, -camY);
    // ne dessiner que la partie visible du premier plan
    ctx.drawImage(near, camX * dpr, 0, W * dpr, H * dpr, camX, 0, W, H);
    runner(r.x, r.y, 1, now / 60, (W / 400) * 1.25, r.slope);
    if (t > .86) { const f = clamp((t - .86) / .07, 0, 1), fx = SUMX + 16, fy = SUMY + 2;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 40 * f); ctx.stroke();
      ctx.fillStyle = '#fb923c'; const wv = Math.sin(now / 120) * 2; ctx.beginPath(); ctx.moveTo(fx + 1, fy - 40 * f); ctx.lineTo(fx + 25 * f, fy - 33 * f + wv); ctx.lineTo(fx + 1, fy - 26 * f); ctx.fill(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'lighter';
    parts.forEach(p => { const x = ((p.x - camX * p.z * 1.2) % W + W) % W, y = ((p.y - now / 50 * p.z) % H + H) % H;
      ctx.fillStyle = `rgba(255,210,150,${.2 + .35 * Math.abs(Math.sin(now / 500 + p.ph))})`; ctx.beginPath(); ctx.arc(x, y, p.r * (1 + p.z), 0, 7); ctx.fill(); });
    ctx.globalCompositeOperation = 'source-over';
    const vg = ctx.createRadialGradient(W / 2, H * .5, H * .25, W / 2, H * .5, H * .85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (T >= 1) return finish();
    raf = requestAnimationFrame(frame);
  }
  function finish() { if (ended) return; ended = true; cancelAnimationFrame(raf); onEnd && onEnd(); }
  raf = requestAnimationFrame(frame);
  return finish;
}
