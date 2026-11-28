/* Room Study maths. Pure functions (no DOM). Direct light: point by point with IESTools.groundIlluminance.
   Reflected light: uniform estimate from the average-reflectance flux series, added to every point. */
(function (g) {
  const R = g.RoomCalc = {};

  // Typical reflectances (%). Starting values only: check the real finish.
  R.MATERIALS = [['White paint', 80], ['Light paint', 60], ['Mid-tone paint', 40], ['Dark paint', 15], ['Light wood', 40], ['Dark wood', 15],
    ['Light tile / stone', 60], ['Concrete', 30], ['Brick', 25], ['Carpet, mid', 20], ['Carpet, dark', 10], ['Acoustic ceiling tile', 70]];

  R.positions = (L, W, cols, rows) => {
    const out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: (c + .5) * L / cols, y: (r + .5) * W / rows });
    return out;
  };

  // reflected (inter-reflected) irradiance estimate, lux, before maintenance factor
  R.reflected = (N, flux, rho, L, W, H) => {
    const A = 2 * L * W + 2 * (L + W) * H, rb = (rho.c * L * W + rho.f * L * W + rho.w * 2 * (L + W) * H) / A;
    return N * flux * rb / (A * (1 - rb));
  };

  R.grid = (c, lums, res) => {
    const mh = c.H - c.susp - c.hw, nx = res[0], ny = res[1], vals = [], keep = [];
    for (let j = 0; j < ny; j++) {
      const y = (j + .5) * c.W / ny, rv = [], rk = [];
      for (let i = 0; i < nx; i++) {
        const x = (i + .5) * c.L / nx; let e = 0;
        for (const l of lums) e += IESTools.groundIlluminance(c.profile, x - l.x, y - l.y, { mountingHeight: mh });
        rv.push(e);
        rk.push(!(x < c.band || x > c.L - c.band || y < c.band || y > c.W - c.band || c.excl.some(b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3])));
      }
      vals.push(rv); keep.push(rk);
    }
    return { vals, keep, nx, ny };
  };

  R.stats = (c, G, N) => {
    let s = 0, n = 0, mn = Infinity, mx = 0;
    G.vals.forEach((r, j) => r.forEach((v, i) => { if (G.keep[j][i]) { s += v; n++; mn = Math.min(mn, v); mx = Math.max(mx, v); } }));
    if (!n) return null;
    const dAvg = s / n, ir = R.reflected(N, c.flux, c.rho, c.L, c.W, c.H), f = c.mf;
    const tot = { avg: (dAvg + ir) * f, min: (mn + ir) * f, max: (mx + ir) * f };
    return { n, N, direct: { avg: dAvg * f, min: mn * f, max: mx * f }, reflected: ir * f, total: tot, u0: tot.min / tot.avg, u0direct: mn / dAvg, lpd: N * c.watts / (c.L * c.W),
      sens: [-10, 10].map(d => { const rr = { c: sh(c.rho.c, d), w: sh(c.rho.w, d), f: sh(c.rho.f, d) }; return (dAvg + R.reflected(N, c.flux, rr, c.L, c.W, c.H)) * f; }) };
  };
  const sh = (v, d) => Math.min(.95, Math.max(0, v + d / 100));

  R.run = (c, cols, rows, res) => {
    const lums = R.positions(c.L, c.W, cols, rows), G = R.grid(c, lums, res);
    return { lums, G, st: R.stats(c, G, lums.length), cols, rows };
  };

  // smallest regular grid that reaches the target average and uniformity (coarse grid for speed)
  R.suggest = (c, target, minU0) => {
    const pairs = [];
    for (let a = 1; a <= 14; a++) for (let b = 1; b <= 14; b++) pairs.push([a, b, a * b, Math.abs(c.L / a - c.W / b)]);
    pairs.sort((p, q) => p[2] - q[2] || p[3] - q[3]);
    const res = [12, 12], mh = c.H - c.susp - c.hw, lim = 1.6 * mh;
    // practical limits: spacing up to 1.6 × mounting height and spacings within 1.5:1 of each other
    const ok = pairs.filter(([a, b]) => c.L / a <= lim && c.W / b <= lim && Math.max(c.L / a, c.W / b) / Math.min(c.L / a, c.W / b) <= 1.5);
    for (const [cols, rows] of ok) {
      const r = R.run(c, cols, rows, res);
      if (r.st && r.st.total.avg >= target && r.st.u0 >= minU0) return { cols, rows };
    }
    return null;
  };
})(window);
