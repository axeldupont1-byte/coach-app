// Animation d'ouverture : la caméra suit un coureur stylisé qui enchaîne les lacets
// d'une grande montagne jusqu'au sommet. Plans de montagnes en profondeur, lumière, brume,
// particules. Canvas 2D, sans dépendance. Personnage original dessiné en traits effilés.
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

  // ---------- Monde : grande montagne au premier plan, plus haute que l'écran ----------
  const WH = H * 2.1;                 // hauteur du monde
  const SX = W * .56, SY = H * .44;   // sommet (coordonnées monde)
  const ridgeY = x => {               // crête de la montagne principale
    const d = Math.abs(x - SX) / W, n = Math.sin(x * .045) * 5 + Math.sin(x * .011 + 2) * 14;
    return SY + Math.pow(d, 1.4) * H * 2.6 + n * clamp(d * 4, 0, 1);
  };
  // Lacets : plusieurs montées successives qui zigzaguent sur la face
  const LEGS = 7, base = WH - H * .08, raw = [];
  for (let i = 0; i <= LEGS; i++) {
    const y = base - (base - SY - 26) * (i / LEGS);
    let half = W * .5; for (let k = 0; k < 40; k++) { if (ridgeY(SX - half) > y) half *= .97; else break; }
    const side = i % 2 ? 1 : -1, inset = .8;
    raw.push([i === LEGS ? SX : SX + side * Math.min(half, W * .4) * inset, y]);
  }
  raw.push([SX, SY + 4]);
  // Virages arrondis (courbes de Bézier entre les milieux des segments)
  const path = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const a = raw[i - 1], b = raw[i], c = raw[i + 1];
    const R = .2, m1 = [b[0] + (a[0] - b[0]) * R, b[1] + (a[1] - b[1]) * R], m2 = [b[0] + (c[0] - b[0]) * R, b[1] + (c[1] - b[1]) * R];
    path.push(m1);
    for (let t = 0; t <= 1.0001; t += .08) { const u = 1 - t; path.push([u * u * m1[0] + 2 * u * t * b[0] + t * t * m2[0], u * u * m1[1] + 2 * u * t * b[1] + t * t * m2[1]]); }
  }
  path.push(raw[raw.length - 1]);
  const segL = [0]; let L = 0; for (let i = 1; i < path.length; i++) { L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); segL.push(L); }
  const along = s => {
    const v = clamp(s, 0, 1) * L; let i = 1; while (i < segL.length - 1 && segL[i] < v) i++;
    const a = path[i - 1], b = path[i], f = (v - segL[i - 1]) / ((segL[i] - segL[i - 1]) || 1);
    return {x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dir: Math.sign(b[0] - a[0]) || 1, slope: Math.atan2(a[1] - b[1], Math.abs(b[0] - a[0]) || 1)};
  };

  // Pré-rendu de la montagne principale (avec sentier, sapins, rochers, lumière)
  const near = document.createElement('canvas'); near.width = W * dpr; near.height = WH * dpr;
  (() => {
    const c = near.getContext('2d'); c.scale(dpr, dpr);
    c.beginPath(); c.moveTo(-20, WH + 20); for (let x = -20; x <= W + 20; x += 3) c.lineTo(x, ridgeY(x)); c.lineTo(W + 20, WH + 20); c.closePath();
    const g = c.createLinearGradient(0, SY, 0, WH); g.addColorStop(0, '#1c5634'); g.addColorStop(.5, '#123f25'); g.addColorStop(1, '#061a0e');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    const lg = c.createLinearGradient(SX - W * .15, 0, W, 0); lg.addColorStop(0, 'rgba(255,170,90,0)'); lg.addColorStop(.35, 'rgba(255,170,90,.22)'); lg.addColorStop(1, 'rgba(255,170,90,.05)');
    c.fillStyle = lg; c.fillRect(0, 0, W, WH);
    const dg = c.createLinearGradient(0, 0, SX + W * .1, 0); dg.addColorStop(0, 'rgba(0,8,4,.38)'); dg.addColorStop(1, 'rgba(0,8,4,0)');
    c.fillStyle = dg; c.fillRect(0, 0, W, WH);
    const sn = c.createLinearGradient(0, SY, 0, SY + H * .09); sn.addColorStop(0, 'rgba(248,250,252,.9)'); sn.addColorStop(1, 'rgba(248,250,252,0)');
    c.fillStyle = sn; c.fillRect(0, SY - 5, W, H * .09);
    for (let i = 0; i < 160; i++) { const x = rnd() * W, y = ridgeY(x) + 20 + rnd() * WH; c.fillStyle = `rgba(0,0,0,${.10 + rnd() * .14})`; c.beginPath(); c.ellipse(x, y, 2 + rnd() * 7, 1 + rnd() * 3, 0, 0, 7); c.fill(); }
    for (let i = 0; i < 90; i++) {
      const y = SY + H * .35 + Math.pow(rnd(), .6) * (WH - SY - H * .35), x = rnd() * W;
      if (y < ridgeY(x) + 25) continue;
      if (path.some(p => Math.abs(p[0] - x) < 16 && Math.abs(p[1] - y) < 22)) continue;
      const h = 14 + rnd() * 16 + (y / WH) * 14;
      c.fillStyle = `rgba(4,${30 + rnd() * 20 | 0},16,.95)`;
      for (let k = 0; k < 3; k++) { const yy = y - k * h * .28; c.beginPath(); c.moveTo(x, yy - h * .55); c.lineTo(x - h * (.32 - k * .07), yy); c.lineTo(x + h * (.32 - k * .07), yy); c.fill(); }
      c.fillStyle = 'rgba(255,170,90,.2)'; const ty = y - 2 * h * .28; c.beginPath(); c.moveTo(x, ty - h * .55); c.lineTo(x + h * .18, ty); c.lineTo(x, ty); c.fill();
    }
    c.restore();
    c.strokeStyle = 'rgba(255,195,130,.6)'; c.lineWidth = 2; c.beginPath();
    for (let x = SX - 20; x <= W + 20; x += 3) x === SX - 20 ? c.moveTo(x, ridgeY(x)) : c.lineTo(x, ridgeY(x)); c.stroke();
    c.lineCap = 'round'; c.lineJoin = 'round';
    const line = () => { c.beginPath(); path.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
    c.save(); c.translate(0, 1.5); c.strokeStyle = 'rgba(40,20,8,.55)'; c.lineWidth = 9; line(); c.restore();
    c.strokeStyle = '#c98a52'; c.lineWidth = 6; line();
    c.setLineDash([2, 7]); c.strokeStyle = 'rgba(255,230,190,.7)'; c.lineWidth = 2; line(); c.setLineDash([]);
  })();

  // ---------- Montagnes lointaines (plans en profondeur) ----------
  const FAR = [104, 148, 128], NEARC = [30, 72, 48], HAZE = [246, 190, 130];
  const LWd = W * 1.3;
  function layer(k, n) {
    const d = k / (n - 1);
    const oc = document.createElement('canvas'); oc.width = LWd * dpr; oc.height = H * dpr;
    const c = oc.getContext('2d'); c.scale(dpr, dpr);
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6], pts = [];
    const b0 = H * (.42 + d * .14), amp = H * (.12 + d * .06);
    for (let x = 0; x <= LWd; x += 3) { const u = x / LWd * Math.PI * 2;
      pts.push([x, b0 - amp * (.6 * (1 - Math.abs(Math.sin(u * (1.2 + k * .25) + ph[0]))) + .3 * (1 - Math.abs(Math.sin(u * (2.9 + k * .3) + ph[1]))) + .1 * Math.sin(u * 7 + ph[2]))]); }
    const col = mix(mix(FAR, NEARC, d), HAZE, (1 - d) * .38);
    c.beginPath(); c.moveTo(0, H); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(LWd, H); c.closePath();
    const g = c.createLinearGradient(0, b0 - amp, 0, H); g.addColorStop(0, rgb(col)); g.addColorStop(1, rgb(mix(col, [10, 32, 20], .55)));
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    const top = Math.min(...pts.map(p => p[1]));
    if (d < .6) { const sg = c.createLinearGradient(0, top, 0, top + H * .05); sg.addColorStop(0, 'rgba(248,250,252,.85)'); sg.addColorStop(1, 'rgba(248,250,252,0)'); c.fillStyle = sg; c.fillRect(0, top, LWd, H * .05); }
    const f = c.createLinearGradient(0, b0, 0, H); f.addColorStop(0, 'rgba(255,214,170,0)'); f.addColorStop(1, `rgba(255,214,170,${.28 * (1 - d)})`);
    c.fillStyle = f; c.fillRect(0, 0, LWd, H); c.restore();
    c.lineWidth = 1.5; c.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) { const dy = pts[i][1] - pts[i - 1][1]; if (dy <= 0) continue;
      c.strokeStyle = `rgba(255,190,120,${Math.min(.7, dy / 2) * (.3 + .4 * (1 - d))})`; c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke(); }
    return oc;
  }
  const NL = 3, layers = []; for (let k = 0; k < NL; k++) layers.push(layer(k, NL));

  const parts = Array.from({length: 60}, () => ({x: rnd() * W, y: rnd() * H, z: .3 + rnd() * .7, r: .6 + rnd() * 1.6, ph: rnd() * 6}));
  const stars = Array.from({length: 45}, () => ({x: rnd() * W, y: rnd() * H * .5, r: .4 + rnd() * 1.1, ph: rnd() * 6}));

  // ---------- Coureur stylisé : traits effilés type pinceau ----------
  // Courbe qui passe par a, m, b et s'affine de w0 à w1.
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
  const sunX = SX + W * .06;
  const t0 = performance.now(); let raf, ended = false;
  function frame(now) {
    const T = (now - t0) / DUR, t = clamp(T, 0, 1);
    const k = clamp(t / .86, 0, 1);
    const prog = k < .06 ? k * k / .12 : k > .94 ? 1 - (1 - k) * (1 - k) / .12 : (k - .03) / .94 * 1; // vitesse régulière
    const r = along(clamp(prog, 0, 1));
    const camY = clamp(r.y - H * .62, 0, WH - H);
    const camEnd = 1 - camY / (WH - H);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const e = smooth(t);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, rgb(mix([6, 20, 14], [24, 60, 46], e)));
    sky.addColorStop(.45, rgb(mix([18, 54, 36], [214, 120, 60], e)));
    sky.addColorStop(.75, rgb(mix([50, 74, 48], [252, 196, 120], e)));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    stars.forEach(s => { ctx.fillStyle = `rgba(255,255,255,${(1 - e) * (.4 + .6 * Math.abs(Math.sin(now / 600 + s.ph)))})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); });
    const sunY = H * (.62 - .38 * e);
    const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * .55);
    halo.addColorStop(0, 'rgba(255,244,214,.95)'); halo.addColorStop(.08, 'rgba(255,214,150,.7)'); halo.addColorStop(.35, 'rgba(251,146,60,.2)'); halo.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(sunX, sunY); ctx.rotate(now / 9000);
    for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI * 2 / 14); ctx.fillStyle = `rgba(255,200,140,${.035 * e})`; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(H, -H * .05); ctx.lineTo(H, H * .05); ctx.fill(); }
    ctx.restore();
    // plans lointains : bougent moins que le premier plan (parallaxe)
    layers.forEach((lc, i) => {
      const d = i / NL, par = .10 + d * .20;
      const py = -(WH - H) * (1 - camEnd) * par + H * .06;
      const px = -(LWd - W) * (.2 + .5 * e * (.4 + d));
      ctx.drawImage(lc, px, py, LWd, H);
      const fy = H * (.48 + d * .12) + py;
      const fg = ctx.createLinearGradient(0, fy - 30, 0, fy + 60); fg.addColorStop(0, 'rgba(255,220,180,0)'); fg.addColorStop(.5, `rgba(255,220,180,${.09 + .06 * e})`); fg.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = fg; ctx.fillRect(-W * .1 + Math.sin(now / 2000 + i) * 20, fy - 30, W * 1.2, 90);
    });
    // premier plan (monde) suivi par la caméra
    ctx.translate(0, -camY);
    ctx.drawImage(near, 0, 0, W, WH);
    const sc = (W / 400) * (1.45 - .45 * camEnd);
    runner(r.x, r.y, r.dir, now / 62, sc, r.slope);
    if (t > .86) { const f = clamp((t - .86) / .07, 0, 1), fx = SX + 14, fy = SY + 6;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 38 * f); ctx.stroke();
      ctx.fillStyle = '#fb923c'; const wv = Math.sin(now / 120) * 2; ctx.beginPath(); ctx.moveTo(fx + 1, fy - 38 * f); ctx.lineTo(fx + 24 * f, fy - 31 * f + wv); ctx.lineTo(fx + 1, fy - 24 * f); ctx.fill(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'lighter';
    parts.forEach(p => { const x = ((p.x - e * 100 * p.z) % W + W) % W, y = ((p.y + camY * p.z * .3 - now / 40 * p.z) % H + H) % H;
      ctx.fillStyle = `rgba(255,210,150,${.2 + .35 * Math.abs(Math.sin(now / 500 + p.ph))})`; ctx.beginPath(); ctx.arc(x, y, p.r * (1 + p.z), 0, 7); ctx.fill(); });
    ctx.globalCompositeOperation = 'source-over';
    const vg = ctx.createRadialGradient(W / 2, H * .45, H * .25, W / 2, H * .5, H * .85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (T >= 1) return finish();
    raf = requestAnimationFrame(frame);
  }
  function finish() { if (ended) return; ended = true; cancelAnimationFrame(raf); onEnd && onEnd(); }
  raf = requestAnimationFrame(frame);
  return finish;
}
