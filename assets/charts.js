// Research charts: Buried Signals recovery curves and the Observer Effect dot field.
(() => {
  const TAU = Math.PI * 2;

  function recovery() {
    const svg = document.getElementById('recovery'); if (!svg) return;
    const series = [
      ['Matched filter', '#F2C46D', [41.7, 83.9, 99.6]],
      ['Small CNN', '#7FD6C8', [38.0, 72.6, 99.3]],
      ['Random forest', '#E58FA8', [23.3, 51.7, 92.6]],
      ['Logistic regression', '#AEAFCF', [18.9, 30.4, 62.4]],
    ];
    const w = Math.max(280, svg.parentElement.clientWidth), narrow = w < 560;
    const snr = [6, 8, 12], L = 48, R = narrow ? w - 32 : w - 190, T = 16, B = 256;
    const Hh = narrow ? B + 40 + series.length * 24 : 300;
    svg.setAttribute('viewBox', `0 0 ${w} ${Hh}`);
    const X = v => L + (v - 6) / 6 * (R - L), Y = v => B - v / 100 * (B - T);
    let out = '';
    [0, 25, 50, 75, 100].forEach(v => {
      out += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(174,175,207,.15)"/>`;
      out += `<text x="${L - 10}" y="${Y(v) + 4}" text-anchor="end" fill="#AEAFCF" font-size="12">${v}%</text>`;
    });
    snr.forEach(v => out += `<text x="${X(v)}" y="${B + 24}" text-anchor="middle" fill="#AEAFCF" font-size="12">SNR ${v}</text>`);
    const order = series.map((sr, i) => [Y(sr[2][2]), i]).sort((a, b) => a[0] - b[0]);
    let prev = -99; const ly = [];
    order.forEach(([y, i]) => { const v = Math.max(y, prev + 18); ly[i] = v; prev = v; });
    series.forEach(([name, col, vals], i) => {
      const d = vals.map((v, k) => `${k ? 'L' : 'M'}${X(snr[k])},${Y(v)}`).join(' ');
      out += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2"/>`;
      vals.forEach((v, k) => out += `<circle cx="${X(snr[k])}" cy="${Y(v)}" r="3.5" fill="${col}"/>`);
      if (narrow) {
        const yy = B + 52 + i * 24;
        out += `<circle cx="${L - 30}" cy="${yy - 4}" r="4" fill="${col}"/><text x="${L - 20}" y="${yy}" fill="${col}" font-size="13">${name}: ${vals.join('%, ')}%</text>`;
      } else {
        out += `<text x="${R + 14}" y="${ly[i] + 4}" fill="${col}" font-size="13">${name} ${vals[2]}%</text>`;
      }
    });
    svg.innerHTML = out;
    svg.setAttribute('font-family', 'IBM Plex Sans, sans-serif');
  }
  recovery();
  addEventListener('resize', () => { clearTimeout(recovery.t); recovery.t = setTimeout(recovery, 150); });
  // charts inside a closed section have no width yet, so draw them when it opens
  document.querySelectorAll('details.more').forEach(d => d.addEventListener('toggle', () => { if (d.open) recovery(); }));

  function observerSky() {
    const c = document.getElementById('observerSky'); if (!c) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const kinds = [].concat(Array(281).fill(0), Array(504).fill(1), Array(504).fill(2), Array(6559).fill(3));
    let seed = 7848; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const cols = ['rgba(242,196,109,1)', 'rgba(127,214,200,.95)', 'rgba(229,143,168,.95)', 'rgba(174,175,207,.32)'];
    const cell = Math.sqrt(w * h / kinds.length), nx = Math.floor(w / cell);
    // draw faint ones first, so the flagged objects sit on top
    [3, 2, 1, 0].forEach(k => kinds.forEach((kd, i) => {
      if (kd !== k) return;
      const x = (i % nx + .5 + (rnd() - .5) * .8) * cell, y = (Math.floor(i / nx) + .5 + (rnd() - .5) * .8) * cell;
      if (y > h) return;
      g.fillStyle = cols[k]; g.beginPath(); g.arc(x, y, k === 3 ? .9 : 1.6, 0, TAU); g.fill();
    }));
  }
  observerSky();
  addEventListener('resize', () => { clearTimeout(observerSky.t); observerSky.t = setTimeout(observerSky, 150); });

})();
