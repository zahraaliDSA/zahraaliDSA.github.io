// The live sky over Calgary: real stars, real motion, a cursor that bends light,
// and the Big Dipper of projects.
(() => {
  // ---------------------------------------------------------------------------
  // Star catalogue: 3,232 stars brighter than magnitude 5.6 from the Hipparcos
  // catalogue (XHIP compilation, via the d3-celestial project).
  // Packed as [RA × 10 (deg), Dec × 10 (deg), magnitude × 100, B–V × 100, …]
  // ---------------------------------------------------------------------------
  const STARS = window.STARS || [];

  const LAT = 51.0447, LON = -114.0719;          // Calgary
  const D2R = Math.PI / 180, TAU = Math.PI * 2;
  const sLat = Math.sin(LAT * D2R), cLat = Math.cos(LAT * D2R);

  const canvas = document.getElementById('chart');
  const ctx = canvas.getContext('2d');
  const hero = document.querySelector('.sky');
  const twi = document.querySelector('.twilight');
  const nodes = [...document.querySelectorAll('.star')];
  const live = {};
  document.querySelectorAll('[data-live]').forEach(el => (live[el.dataset.live] ||= []).push(el));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const clamp = v => Math.max(0, Math.min(1, v));
  const smooth = v => v * v * (3 - 2 * v);
  const ease = v => 1 - Math.pow(1 - v, 3);
  const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- star colours: B–V index → temperature → RGB ----------
  function bvToRgb(bv) {
    bv = Math.max(-.4, Math.min(2, bv));
    const T = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62));    // Ballesteros (2012)
    const t = T / 100;
    let r, g, b;
    if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
    else { r = 329.7 * Math.pow(t - 60, -.1332); g = 288.12 * Math.pow(t - 60, -.0755); b = 255; }
    const c = v => Math.max(0, Math.min(255, v)), k = .5;                // soften toward starlight
    return [c(r), c(g), c(b)].map((v, i) => Math.round(v * (1 - k) + [243, 238, 235][i] * k)).join(',');
  }

  const cat = [];
  for (let i = 0; i < STARS.length; i += 4) {
    const dec = STARS[i + 1] / 10 * D2R;
    cat.push({ ra: STARS[i] / 10 * D2R, sd: Math.sin(dec), cd: Math.cos(dec),
      m: STARS[i + 2] / 100, rgb: bvToRgb(STARS[i + 3] / 100),
      ph: Math.random() * TAU, sp: 1.5 + Math.random() * 2.5,
      polaris: Math.abs(STARS[i] / 10 - 38) < .2 && STARS[i + 1] > 892 });
  }

  // ---------- astronomy ----------
  const jd = ms => ms / 86400000 + 2440587.5;
  const gmst = J => ((280.46061837 + 360.98564736629 * (J - 2451545)) % 360) * D2R;   // Greenwich sidereal time
  function sunRaDec(J) {                                   // low-precision solar position
    const n = J - 2451545, L = (280.460 + .9856474 * n) * D2R, g = (357.528 + .9856003 * n) * D2R;
    const lam = L + (1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) * D2R;
    const eps = (23.439 - 4e-7 * n) * D2R;
    return [Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), Math.asin(Math.sin(eps) * Math.sin(lam))];
  }
  // sin a = sin φ sin δ + cos φ cos δ cos H   (H = LST − α)
  function altAz(ra, sd, cd, lst) {
    const H = lst - ra, cH = Math.cos(H);
    const alt = Math.asin(sLat * sd + cLat * cd * cH);
    const az = Math.atan2(-cd * Math.sin(H), sd * cLat - cd * cH * sLat);  // from north, through east
    return [alt, az];
  }
  function sunAt(ms) {
    const J = jd(ms), [ra, dec] = sunRaDec(J), lst = gmst(J) + LON * D2R;
    return altAz(ra, Math.sin(dec), Math.cos(dec), lst);
  }

  // Tonight, in Calgary: from when the sun sinks 11° below the horizon until it climbs back.
  const DARK = -11;
  function tonight() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date()).map(p => [p.type, +p.value]));
    let base = Date.UTC(parts.year, parts.month - 1, parts.day);
    if (parts.hour < 12) base -= 86400000;                 // after midnight: still last night
    const noon = base + (12 - LON / 15) * 3600000;         // Calgary's solar noon, in UTC
    const step = 300000;
    let start = null, end = null, prev = sunAt(noon)[0] / D2R;
    for (let k = 1; k <= 288; k++) {
      const tm = noon + k * step, a = sunAt(tm)[0] / D2R;
      const f = (prev - DARK) / (prev - a);
      if (start === null && prev > DARK && a <= DARK) start = tm - step + f * step;
      else if (start !== null && prev < DARK && a >= DARK) { end = tm - step + f * step; break; }
      prev = a;
    }
    if (start === null || end === null) { start = noon + 7 * 3600000; end = noon + 17 * 3600000; }
    return [start, end];
  }
  const night = tonight();

  // Faintest magnitude visible, from how far the sun is below the horizon
  function limitingMag(sunAlt) {
    if (sunAlt > -6) return 2.0;
    if (sunAlt > -12) return 2.0 + (-6 - sunAlt) / 6 * 2.6;
    if (sunAlt > -18) return 4.6 + (-12 - sunAlt) / 6 * 1.0;
    return 5.6;
  }

  // ---------- projection: stereographic, looking north ----------
  let W = 0, H = 0, S = 1, az0 = 0, sA0 = 0, cA0 = 1, hfov = 2, small = false, textEdge = 0;
  function project(alt, az) {
    const dAz = az - az0, ca = Math.cos(alt), sa = Math.sin(alt), cdz = Math.cos(dAz);
    const cosc = sA0 * sa + cA0 * ca * cdz;
    if (cosc < -.3) return null;
    const k = 2 / (1 + cosc);
    return [W / 2 + k * ca * Math.sin(dAz) * S, H / 2 - k * (cA0 * sa - sA0 * ca * cdz) * S];
  }

  // Project constellation: one gold star per project, in date order
  // The Big Dipper plus 23 Ursae Majoris (in the Great Bear's head), from the real J2000
  // positions of its stars: Alkaid, Mizar, Alioth, Megrez, Phecda, Merak, Dubhe, 23 UMa.
  const DIPPER = [[206.89,49.31],[200.98,54.93],[193.51,55.96],[183.86,57.03],[178.46,53.69],[165.46,56.38],[165.93,61.75],[142.882,63.062]];
  const EDGES = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[6,3]];   // in date order; the last edge closes the bowl
  const dip = DIPPER.map(([ra, dec]) => [-(ra - 176) * Math.cos(56 * D2R), dec - 56]);  // north up, east left
  // The Dipper tilts as it circles Polaris through the night; 10° is one of its real orientations.
  const TILT = 10 * D2R;
  const tilted = dip.map(([x, y]) => [x * Math.cos(TILT) - y * Math.sin(TILT), x * Math.sin(TILT) + y * Math.cos(TILT)]);
  function dipperFit(x0, y0, x1, y1) {             // fit inside a box (fractions of the hero), true proportions
    const xs = tilted.map(p => p[0]), ys = tilted.map(p => p[1]);
    const mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys);
    const sc = Math.min((x1 - x0) * W / (mxx - mnx), (y1 - y0) * H / (mxy - mny));
    const cx = (x0 + x1) / 2 * W, cy = (y0 + y1) / 2 * H;
    return tilted.map(([x, y]) => [(cx + (x - (mnx + mxx) / 2) * sc) / W, (cy - (y - (mny + mxy) / 2) * sc) / H]);
  }
  const sides = ['right','left','nw','nw2','se','right','left','nw'];

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; small = W < 760;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const alt0 = (small ? 44 : 40) * D2R;
    sA0 = Math.sin(alt0); cA0 = Math.cos(alt0);
    if (small) { S = H / (4 * Math.tan(100 * D2R / 4)); }
    else       { S = W / (4 * Math.tan(120 * D2R / 4)); }
    hfov = 2 * Math.atan(W / (4 * S)) * 2;
    const P = small ? dipperFit(.08, .12, .92, .36) : dipperFit(.48, .12, .94, .56);
    nodes.forEach((n, i) => { n.style.left = (P[i][0] * 100) + '%'; n.style.top = (P[i][1] * 100) + '%';
      n.dataset.side = small ? (P[i][0] > .55 ? 'nw' : 'ne') : sides[i]; });
    const hint = document.querySelector('.tap-hint');
    if (hint) hint.style.top = `calc(${Math.max(...P.map(p => p[1])) * 100}% + 30px)`;
    const p = document.querySelector('.intro p');
    textEdge = p ? p.getBoundingClientRect().right + 24 : W * .5;
  }

  // ---------- interaction ----------
  let mx = 0, my = 0, px = 0, py = 0;                       // gentle parallax
  let lx = -999, ly = -999, tx = -999, ty = -999, lensA = 0, lensOn = false;
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
    tx = e.clientX; ty = e.clientY;
    if (!lensOn) { lx = tx; ly = ty; }
    lensOn = true;
  }, { passive: true });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) lensOn = false; });
  addEventListener('blur', () => { lensOn = false; });

  // ---------- readouts ----------
  const fmtTime = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', hour: 'numeric', minute: '2-digit' });
  const setLive = (k, v) => (live[k] || []).forEach(el => { if (el.textContent !== v) el.textContent = v; });
  const hm = rad => { let h = ((rad / TAU * 24) % 24 + 24) % 24; const m = Math.floor((h % 1) * 60); return `${Math.floor(h)}h ${String(m).padStart(2, '0')}m`; };
  const deg = rad => (rad / D2R >= 0 ? '+' : '−') + Math.abs(rad / D2R).toFixed(1) + '°';
  let lastLive = 0, twiKey = '';

  let shoot = null, nextShoot = 6, last = 0;
  const start = performance.now();

  function draw(now) {
    const t = (now - start) / 1000, dt = Math.min(.05, t - last); last = t;
    px += (mx - px) * .05; py += (my - py) * .05;

    // scroll = time of night
    const sy = scrollY, maxS = Math.max(1, document.documentElement.scrollHeight - H);
    const prog = clamp(sy / maxS);
    const ms = night[0] + prog * (night[1] - night[0]) + (reduce ? 0 : t * 1000);
    const J = jd(ms), lst = gmst(J) + LON * D2R;

    // the sun, below the horizon, sets the twilight
    const [sra, sdec] = sunRaDec(J);
    const [salt, saz] = altAz(sra, Math.sin(sdec), Math.cos(sdec), lst);
    const sAltD = salt / D2R;
    const tw = smooth(clamp((sAltD + 18) / 10));
    const dAz = wrapPi(saz - az0);
    const gx = Math.max(-25, Math.min(125, 50 + dAz / (hfov / 2) * 50));
    const facing = .45 + .55 * clamp(Math.cos(dAz) * .5 + .5);
    const key = `${gx.toFixed(0)}|${tw.toFixed(3)}`;
    if (key !== twiKey) {
      twiKey = key;
      twi.style.background =
        `radial-gradient(90% 50% at ${gx.toFixed(1)}% 100%, rgba(244,168,112,${(.45 * tw * facing).toFixed(3)}) 0%, rgba(214,120,130,${(.2 * tw * facing).toFixed(3)}) 45%, rgba(0,0,0,0) 75%),` +
        `linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(62,47,108,${(.75 * tw).toFixed(3)}) 80%, rgba(107,70,115,${(.9 * tw).toFixed(3)}) 100%)`;
    }

    const heroVis = hero ? clamp(1 - sy / H) : 0;   // case-study pages have no hero
    const reading = (1 - heroVis) * (1 - smooth(clamp((prog - .85) / .15)));
    const ml = limitingMag(sAltD);

    // the lens follows your cursor, with a little inertia
    lensA += ((lensOn ? 1 : 0) - lensA) * .08;
    lx += (tx - lx) * .25; ly += (ty - ly) * .25;
    const tE = lensA * Math.min(W, H) * .055;              // Einstein radius, in pixels

    ctx.clearRect(0, 0, W, H);
    let visible = 0, polarisAlt = 0;
    const labelRects = heroVis > .05 ? nodes.map(n => n.querySelector('.lbl').getBoundingClientRect()) : [];
    for (const s of cat) {
      if (s.m > ml + .4) continue;
      const [alt, az] = altAz(s.ra, s.sd, s.cd, lst);
      if (s.polaris) polarisAlt = alt;
      if (alt < 0) continue;
      const pr = project(alt, az);
      if (!pr) continue;
      let x = pr[0] + px * 6, y = pr[1] + py * 6;
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;

      // atmosphere: stars near the horizon look fainter and twinkle more
      const airmass = 1 / (Math.sin(alt) + .15 * Math.pow(alt / D2R + 3.885, -1.253));
      const m = s.m + .2 * (airmass - 1);
      const rel = ml - m;
      if (rel < -.4) continue;
      visible++;
      let a = clamp(.18 + rel * .2);
      const amp = reduce ? 0 : .1 + .3 * clamp((airmass - 1) / 5);
      a *= 1 - amp + amp * Math.sin(t * s.sp + s.ph);
      if (heroVis > 0 && !s.polaris) a *= 1 - .5 * heroVis * (small
        ? clamp((y - H * .5) / (H * .15)) : clamp((textEdge - x) / (W * .15)));
      a *= 1 - .4 * reading;
      if (a < .02) continue;
      const r = .4 + Math.pow(clamp((rel + .4) / 5.5), 1.4) * 1.9;

      if (s.polaris && heroVis > .05 && !small && !labelRects.some(r =>
          x + 4 < r.right && x + 64 > r.left && y - 12 < r.bottom && y + 8 > r.top)) {
        ctx.font = '12px "IBM Plex Sans", sans-serif';
        ctx.fillStyle = `rgba(174,175,207,${.75 * heroVis})`;
        ctx.fillText('Polaris', x + 9, y + 4);
      }

      // gravitational lensing by a point mass at the cursor: β = θ − θE²/θ
      if (tE > .5) {
        const dx = x - lx, dy = y - ly, b = Math.max(.5, Math.hypot(dx, dy));
        {
          const u = b / tE, root = Math.sqrt(u * u + 4);
          const tp = (u + root) / 2, tm = (u - root) / 2;  // image positions, in units of θE
          const ux = dx / b, uy = dy / b, rot = Math.atan2(uy, ux);
          const base = (u * u + 2) / (2 * u * root);
          const mp = base + .5, mm = base - .5;             // magnifications
          ctx.fillStyle = `rgba(${s.rgb},${Math.min(1, a * Math.min(mp, 1.8))})`;
          ctx.beginPath();
          ctx.ellipse(lx + ux * tp * tE, ly + uy * tp * tE, r, Math.max(r, r * Math.min(tp / u, 3)), rot, 0, TAU);
          ctx.fill();
          if (mm > .04) {
            ctx.fillStyle = `rgba(${s.rgb},${Math.min(1, a * Math.min(mm, 1.8))})`;
            ctx.beginPath();
            ctx.ellipse(lx + ux * tm * tE, ly + uy * tm * tE, r * .8, Math.max(r * .8, r * Math.min(-tm / u, 3)), rot, 0, TAU);
            ctx.fill();
          }
          continue;
        }
      }
      ctx.fillStyle = `rgba(${s.rgb},${a})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }

    // the project constellation draws itself once, in date order
    const hr = hero && nodes.length ? hero.getBoundingClientRect() : { bottom: -1, left: 0, top: 0 };
    const segs = EDGES.length;
    const cp = reduce || !nodes.length ? segs : ease(clamp((t - .5) / 3.6)) * segs;
    nodes.forEach((n, i) => n.classList.toggle('lit', cp >= i - .02));
    if (hr.bottom > 0) {
      const pts = nodes.map(n => [hr.left + n.offsetLeft, hr.top + n.offsetTop]);
      ctx.strokeStyle = 'rgba(242,196,109,0.5)'; ctx.lineWidth = 1;
      for (let i = 0; i < segs; i++) {
        const f = Math.min(1, cp - i);
        if (f <= 0) break;
        const [x1, y1] = pts[EDGES[i][0]], [x2, y2] = pts[EDGES[i][1]];
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f); ctx.stroke();
      }
    }

    // meteors are real too: one now and then
    if (!reduce) {
      if (!shoot && t > nextShoot && sAltD < -10) {
        const ang = 2.55 + Math.random() * .3, sp = 700 + Math.random() * 400;
        shoot = { x: W * (.45 + Math.random() * .5), y: H * Math.random() * .35,
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, dur: .7 + Math.random() * .4 };
        nextShoot = t + 9 + Math.random() * 14;
      }
      if (shoot) {
        shoot.life += dt; shoot.x += shoot.vx * dt; shoot.y += shoot.vy * dt;
        const k = shoot.life / shoot.dur, fade = Math.sin(Math.PI * clamp(k));
        const ex = shoot.x - shoot.vx * .12, ey = shoot.y - shoot.vy * .12;
        const g = ctx.createLinearGradient(ex, ey, shoot.x, shoot.y);
        g.addColorStop(0, 'rgba(243,238,223,0)'); g.addColorStop(1, `rgba(255,240,215,${.85 * fade})`);
        ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(shoot.x, shoot.y); ctx.stroke();
        if (k >= 1) shoot = null;
      }
    }

    // live readouts, a few times a second
    if (reduce || t - lastLive > .15) {
      lastLive = t;
      setLive('time', fmtTime.format(new Date(ms)).replace(/\./g, '').toLowerCase());
      setLive('lst', hm(lst));
      setLive('sun', deg(salt));
      setLive('stars', visible.toLocaleString('en-CA'));
      setLive('polaris', deg(polarisAlt));
    }

    // is anything still moving? (used to stop redrawing when it isn't)
    return shoot !== null || cp < segs ||
      Math.abs((lensOn ? 1 : 0) - lensA) > .01 || Math.hypot(tx - lx, ty - ly) > .5;
  }

  // Redraw scheduling. Normally the sky twinkles, so it redraws every frame (at most
  // 30 times a second on phones). With reduced motion it is still, so it only
  // redraws when you scroll, resize or move the cursor. Browsers pause it in hidden tabs.
  let pending = false, lastDraw = 0;
  function request() { if (!pending) { pending = true; requestAnimationFrame(tick); } }
  function tick(now) {
    pending = false;
    if (small && now - lastDraw < 33) { request(); return; }
    lastDraw = now;
    const moving = draw(now);
    if (!reduce || moving) request();
  }

  layout();
  request();
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layout(); request(); }, 120); });
  addEventListener('scroll', request, { passive: true });
  addEventListener('pointermove', request, { passive: true });


})();
