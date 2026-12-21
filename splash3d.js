// Animation d'ouverture « 3D » : montagnes en couches avec profondeur, lumière, brume,
// particules, caméra qui avance, coureur qui grimpe jusqu'au sommet. Canvas 2D, sans dépendance.
function splash3d(host, onEnd) {
  const DUR = 4600;
  const cv = document.createElement('canvas'); cv.className = 'sp-cv'; host.prepend(cv);
  const ctx = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';

  // Pseudo-aléatoire stable
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const HAZE = [246, 190, 130], FAR = [96, 140, 122], NEAR = [16, 58, 34];
  const sunX = W * .64;

  // ---- Couches de montagnes pré-rendues (de la plus lointaine à la plus proche) ----
  const LW = W * 1.5;
  function ridge(k) {
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6], pts = [];
    const base = H * (.50 + k * .075), amp = H * (.13 + k * .035);
    for (let x = 0; x <= LW; x += 3) {
      const u = x / LW * Math.PI * 2;
      let h = .55 * (1 - Math.abs(Math.sin(u * (1.3 + k * .2) + ph[0])))
            + .30 * (1 - Math.abs(Math.sin(u * (3.1 + k * .4) + ph[1])))
            + .10 * Math.sin(u * 7 + ph[2]) + .025 * Math.sin(u * 17 + ph[3]);
      pts.push([x, base - h * amp]);
    }
    return pts;
  }
  function renderLayer(k, n) {
    const d = k / (n - 1); // 0 = loin, 1 = près
    const oc = document.createElement('canvas'); oc.width = LW * dpr; oc.height = H * dpr;
    const c = oc.getContext('2d'); c.scale(dpr, dpr);
    const pts = ridge(k), col = mix(mix(FAR, NEAR, d), HAZE, (1 - d) * .35);
    c.beginPath(); c.moveTo(0, H); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(LW, H); c.closePath();
    const g = c.createLinearGradient(0, H * .3, 0, H);
    g.addColorStop(0, rgb(col)); g.addColorStop(1, rgb(mix(col, [8, 30, 18], .6)));
    c.fillStyle = g; c.fill();
    c.save(); c.clip();
    // Neige sur les sommets lointains (dégradé, découpé par la crête)
    const top = Math.min(...pts.map(p => p[1]));
    if (d < .5) { const sg = c.createLinearGradient(0, top, 0, top + H * .05); sg.addColorStop(0, 'rgba(248,250,252,.85)'); sg.addColorStop(1, 'rgba(248,250,252,0)'); c.fillStyle = sg; c.fillRect(0, top, LW, H * .05); }
    // Face éclairée / face à l'ombre : dégradé horizontal doux qui suit la position du soleil
    const sh = c.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, `rgba(0,12,6,${.25 + d * .2})`);
    c.fillStyle = sh; c.fillRect(0, 0, LW, H);
    // Brume au pied
    const f = c.createLinearGradient(0, H * (.55 + d * .2), 0, H);
    f.addColorStop(0, 'rgba(255,214,170,0)'); f.addColorStop(1, `rgba(255,214,170,${.25 * (1 - d)})`);
    c.fillStyle = f; c.fillRect(0, 0, LW, H);
    c.restore();
    // Liseré de lumière sur les pentes tournées vers le soleil (droite)
    c.lineWidth = 1.6 + d; c.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) { const dy = pts[i][1] - pts[i - 1][1]; if (dy <= 0) continue;
      c.strokeStyle = `rgba(255,190,120,${Math.min(.7, dy / 2) * (.35 + .4 * (1 - d))})`; c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke(); }
    return oc;
  }
  const N = 4, layers = []; for (let k = 0; k < N; k++) layers.push(renderLayer(k, N + 1));

  // ---- Montagne du premier plan avec le sentier ----
  const SX = W * .74, SY = H * .40;
  const nearY = x => {
    const n = Math.sin(x * .05) * 4 + Math.sin(x * .013 + 1) * 9;
    if (x <= SX) { const t = clamp(x / SX, 0, 1); return H * 1.04 - (H * 1.04 - SY) * Math.pow(t, 1.5) + n * (1 - t); }
    return SY + Math.pow((x - SX) / W, 1.2) * H * .9 + n * .5;
  };
  const trail = []; for (let x = W * .02; x <= SX; x += 4) trail.push([x, nearY(x) + 10 + Math.sin(x * .03) * 5 * (1 - x / SX)]);
  const tLen = []; let L = 0; trail.forEach((p, i) => { if (i) L += Math.hypot(p[0] - trail[i - 1][0], p[1] - trail[i - 1][1]); tLen.push(L); });
  const along = s => { const v = s * L; let i = tLen.findIndex(l => l >= v); if (i <= 0) return trail[Math.max(0, i)]; const a = trail[i - 1], b = trail[i], f = (v - tLen[i - 1]) / (tLen[i] - tLen[i - 1] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])]; };

  const near = document.createElement('canvas'); near.width = W * dpr; near.height = H * dpr;
  (() => {
    const c = near.getContext('2d'); c.scale(dpr, dpr);
    c.beginPath(); c.moveTo(-10, H + 10); for (let x = -10; x <= W + 10; x += 3) c.lineTo(x, nearY(x)); c.lineTo(W + 10, H + 10); c.closePath();
    const g = c.createLinearGradient(0, SY, 0, H); g.addColorStop(0, '#174a2c'); g.addColorStop(1, '#06190d');
    c.fillStyle = g; c.fill(); c.save(); c.clip();
    // Versant droit (face au soleil) éclairé, versant gauche dans l'ombre
    const lg = c.createLinearGradient(SX - W * .05, 0, W, 0); lg.addColorStop(0, 'rgba(255,170,90,0)'); lg.addColorStop(.15, 'rgba(255,170,90,.28)'); lg.addColorStop(1, 'rgba(255,170,90,.06)');
    c.fillStyle = lg; c.fillRect(SX, 0, W, H);
    const dg = c.createLinearGradient(0, 0, SX, 0); dg.addColorStop(0, 'rgba(0,8,4,.35)'); dg.addColorStop(1, 'rgba(0,8,4,0)');
    c.fillStyle = dg; c.fillRect(0, 0, SX, H);
    // Liseré lumineux sur la crête côté soleil
    c.strokeStyle = 'rgba(255,190,120,.55)'; c.lineWidth = 2; c.beginPath();
    for (let x = W * .45; x <= W; x += 3) x === W * .45 ? c.moveTo(x, nearY(x)) : c.lineTo(x, nearY(x)); c.stroke();
    // Rochers / herbes
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = nearY(x) + 14 + rnd() * H * .35; c.fillStyle = `rgba(0,0,0,${.12 + rnd() * .15})`; c.beginPath(); c.ellipse(x, y, 2 + rnd() * 6, 1 + rnd() * 2.5, 0, 0, 7); c.fill(); }
    c.restore();
  })();

  // ---- Particules (poussière lumineuse) ----
  const parts = Array.from({length: 70}, () => ({x: rnd() * W, y: rnd() * H, z: .3 + rnd() * .7, r: .6 + rnd() * 1.8, ph: rnd() * 6}));
  const stars = Array.from({length: 45}, () => ({x: rnd() * W, y: rnd() * H * .45, r: .4 + rnd() * 1.1, ph: rnd() * 6}));

  // ---- Coureur (silhouette avec lumière de bord) ----
  function runner(x, y, ang, ph, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    // ombre portée au sol
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(-6, 1, 11, 2.6, ang, 0, 7); ctx.fill();
    ctx.rotate(ang * .35 - .12); // penché dans la pente
    const sw = Math.sin(ph), sw2 = Math.sin(ph + Math.PI);
    const limb = (x0, y0, a1, l1, a2, l2, w, col) => { const x1 = x0 + Math.sin(a1) * l1, y1 = y0 + Math.cos(a1) * l1; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1 + Math.sin(a1 + a2) * l2, y1 + Math.cos(a1 + a2) * l2); ctx.stroke(); };
    const back = '#0b2416', front = '#f8fafc';
    // membres arrière (plus sombres = profondeur)
    limb(0, -14, sw * .9, 9, -Math.max(0, sw) * 1.4 - .3, 9, 4.2, back);
    limb(1, -30, -sw * 1.1, 7, 1.4, 6.5, 3.4, back);
    // tronc + tête
    ctx.strokeStyle = front; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(2.5, -31); ctx.stroke();
    ctx.fillStyle = front; ctx.beginPath(); ctx.arc(4, -38, 4.6, 0, 7); ctx.fill();
    // lumière de bord orange (soleil à droite)
    ctx.strokeStyle = 'rgba(251,146,60,.95)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2.6, -15); ctx.lineTo(5, -31); ctx.stroke();
    ctx.beginPath(); ctx.arc(4, -38, 4.6, -1.2, 1); ctx.stroke();
    // membres avant
    limb(0, -14, sw2 * .9, 9, -Math.max(0, sw2) * 1.4 - .3, 9, 4.2, front);
    limb(1, -30, -sw2 * 1.1, 7, 1.4, 6.5, 3.4, front);
    ctx.restore();
  }

  const t0 = performance.now(); let raf, ended = false;
  function frame(now) {
    const T = (now - t0) / DUR, t = clamp(T, 0, 1), e = ease(t);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Ciel : de la nuit à l'aube
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, rgb(mix([6, 20, 14], [22, 58, 44], e)));
    sky.addColorStop(.42, rgb(mix([20, 60, 40], [214, 120, 60], e)));
    sky.addColorStop(.7, rgb(mix([60, 80, 50], [252, 196, 120], e)));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    stars.forEach(s => { ctx.fillStyle = `rgba(255,255,255,${(1 - e) * (.4 + .6 * Math.abs(Math.sin(now / 600 + s.ph)))})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); });

    // Soleil + halo + rayons
    const sunY = H * (.66 - .30 * e);
    const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * .55);
    halo.addColorStop(0, 'rgba(255,244,214,.95)'); halo.addColorStop(.08, 'rgba(255,214,150,.75)'); halo.addColorStop(.35, 'rgba(251,146,60,.22)'); halo.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(sunX, sunY); ctx.rotate(now / 9000);
    for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI * 2 / 14); ctx.fillStyle = `rgba(255,200,140,${.035 * e})`; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(H, -H * .05); ctx.lineTo(H, H * .05); ctx.fill(); }
    ctx.restore();

    // Caméra : avance (zoom) vers le sommet + léger panoramique, plus fort pour les plans proches
    const zoomAt = (d) => { const s = 1 + e * .10 * (.3 + d); ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (SX - SX * s), dpr * (SY - SY * s)); };
    layers.forEach((lc, k) => {
      const d = k / N;
      zoomAt(d);
      const px = -(LW - W) * (.15 + .55 * e * (.25 + d)) ;
      const py = (1 - e) * H * .06 * (1 - d) + Math.sin(now / 1400 + k) * 1.5;
      ctx.drawImage(lc, px, py, LW, H);
      // brume entre les plans
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fy = H * (.52 + d * .12);
      const fg = ctx.createLinearGradient(0, fy - 30, 0, fy + 60); fg.addColorStop(0, 'rgba(255,220,180,0)'); fg.addColorStop(.5, `rgba(255,220,180,${.10 + .06 * e})`); fg.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = fg; ctx.fillRect(-W * .1 + Math.sin(now / 2000 + k) * 20, fy - 30, W * 1.2, 90);
    });

    // Premier plan + sentier + coureur
    zoomAt(1.4);
    ctx.drawImage(near, 0, (1 - e) * H * .05, W, H);
    ctx.translate(0, (1 - e) * H * .05);
    const prog = clamp(t / .82, 0, 1), pe = 1 - Math.pow(1 - prog, 2);
    ctx.setLineDash([6, 8]); ctx.lineDashOffset = -now / 40; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(251,146,60,.9)'; ctx.beginPath(); trail.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.setLineDash([]);
    const [rx, ry, ra] = along(pe);
    const sc = .85 + .35 * (1 - pe); // plus grand au premier plan, plus petit au loin = profondeur
    runner(rx, ry, ra || 0, now / 70, sc * (W / 400));
    // Drapeau au sommet
    if (t > .8) { const f = clamp((t - .8) / .1, 0, 1), fx = trail[trail.length - 1][0] + 8, fy = trail[trail.length - 1][1] - 2;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 34 * f); ctx.stroke();
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); const wv = Math.sin(now / 120) * 2; ctx.moveTo(fx + 1, fy - 34 * f); ctx.lineTo(fx + 22 * f, fy - 28 * f + wv); ctx.lineTo(fx + 1, fy - 21 * f); ctx.fill(); }

    // Particules devant (parallaxe)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    parts.forEach(p => { const x = (p.x - e * 120 * p.z + W) % W, y = p.y - (now / 30) * p.z * .4 % H; const yy = (y + H) % H;
      ctx.fillStyle = `rgba(255,210,150,${.25 + .35 * Math.abs(Math.sin(now / 500 + p.ph))})`; ctx.beginPath(); ctx.arc(x, yy, p.r * (1 + p.z), 0, 7); ctx.fill(); });
    ctx.globalCompositeOperation = 'source-over';
    // Vignette
    const vg = ctx.createRadialGradient(W / 2, H * .45, H * .25, W / 2, H * .5, H * .85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    if (T >= 1) return finish();
    raf = requestAnimationFrame(frame);
  }
  function finish() { if (ended) return; ended = true; cancelAnimationFrame(raf); onEnd && onEnd(); }
  raf = requestAnimationFrame(frame);
  return finish;
}
