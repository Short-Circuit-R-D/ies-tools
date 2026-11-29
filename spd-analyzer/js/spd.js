/* SPD engine: resampling, colorimetry (CIE 1931 2 deg), CCT/Duv (Ohno 2014 style search), CRI (CIE 13.3-1995),
   alpha-opic DER/ELR (CIE S 026:2018). Works in the browser (needs LX.cieData) and in Node (pass data to Spd.init). */
(function (g) {
  const C2 = 1.4388e-2, K_M = 683;
  let D = null, N = 81;
  const sum = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * (b ? b[i] : 1); return s; };

  function init(data) { D = data; N = D.wl.length; }
  const ready = () => { if (!D) init(g.LX.cieData); return D; };

  /* Resample [{wl, v}] to the 5 nm grid, zero outside the measured range. */
  function resample(pts) {
    const d = ready(), p = pts.filter(q => isFinite(q[0]) && isFinite(q[1])).sort((a, b) => a[0] - b[0]);
    if (p.length < 2) throw new Error('Need at least two wavelength rows.');
    const out = new Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      const w = d.wl[i];
      if (w < p[0][0] || w > p[p.length - 1][0]) continue;
      let lo = 0, hi = p.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m][0] <= w) lo = m; else hi = m; }
      const t = p[hi][0] === p[lo][0] ? 0 : (w - p[lo][0]) / (p[hi][0] - p[lo][0]);
      out[i] = Math.max(0, p[lo][1] + t * (p[hi][1] - p[lo][1]));
    }
    return out;
  }

  const XYZ = s => { const d = ready(); return [sum(s, d.xbar), sum(s, d.ybar), sum(s, d.zbar)]; };
  const xy = X => [X[0] / (X[0] + X[1] + X[2]), X[1] / (X[0] + X[1] + X[2])];
  const uv60 = X => { const q = X[0] + 15 * X[1] + 3 * X[2]; return [4 * X[0] / q, 6 * X[1] / q]; };
  const uvp = X => { const q = X[0] + 15 * X[1] + 3 * X[2]; return [4 * X[0] / q, 9 * X[1] / q]; };

  function planck(T) {
    const d = ready();
    return d.wl.map(w => { const l = w * 1e-9; return Math.pow(l, -5) / (Math.exp(C2 / (l * T)) - 1); });
  }
  const planckUV = T => uv60(XYZ(planck(T)));

  /* CCT and Duv: coarse log scan of the Planckian locus, then golden-section refinement. */
  function cctDuv(uv) {
    let best = Infinity, bt = 0;
    const dist = T => { const p = planckUV(T); return Math.hypot(uv[0] - p[0], uv[1] - p[1]); };
    for (let T = 1000, i = 0; T <= 100000; T *= 1.02, i++) { const e = dist(T); if (e < best) { best = e; bt = T; } }
    let a = bt / 1.02, b = bt * 1.02; const gr = 0.6180339887;
    let c = b - gr * (b - a), e = a + gr * (b - a);
    for (let k = 0; k < 40; k++) { if (dist(c) < dist(e)) b = e; else a = c; c = b - gr * (b - a); e = a + gr * (b - a); }
    const T = (a + b) / 2, p = planckUV(T);
    return { cct: T, duv: (uv[1] >= p[1] ? 1 : -1) * Math.hypot(uv[0] - p[0], uv[1] - p[1]) };
  }

  /* CIE D-series illuminant for a given CCT (chromaticity polynomials + S0,S1,S2). */
  function dSeries(T) {
    const d = ready(), t = T * 1.4380 / 1.4388;
    const x = t <= 7000 ? 0.244063 + 0.09911e3 / t + 2.9678e6 / (t * t) - 4.6070e9 / (t * t * t)
                        : 0.237040 + 0.24748e3 / t + 1.9018e6 / (t * t) - 2.0064e9 / (t * t * t);
    const y = -3 * x * x + 2.87 * x - 0.275;
    const m = 0.0241 + 0.2562 * x - 0.7341 * y;
    const M1 = (-1.3515 - 1.7703 * x + 5.9114 * y) / m, M2 = (0.0300 - 31.4424 * x + 30.0717 * y) / m;
    return d.wl.map((_, i) => d.dBasis[0][i] + M1 * d.dBasis[1][i] + M2 * d.dBasis[2][i]);
  }

  /* CRI per CIE 13.3-1995 (von Kries-type adaptation in 1960 UCS, W*U*V*). */
  function cri(s, cct, duv) {
    const d = ready(), refS = cct < 5000 ? planck(cct) : dSeries(cct);
    const Xt = XYZ(s), Xr = XYZ(refS), ut = uv60(Xt), ur = uv60(Xr);
    const cd = u => [(4 - u[0] - 10 * u[1]) / u[1], (1.708 * u[1] + 0.404 - 1.481 * u[0]) / u[1]];
    const [ck, dk] = cd(ut), [cr, dr] = cd(ur);
    const res = [];
    d.tcs.forEach(rho => {
      const sk = s.map((v, i) => v * rho[i]), sr = refS.map((v, i) => v * rho[i]);
      const Xk = XYZ(sk), Xs = XYZ(sr);
      const Yk = 100 * Xk[1] / Xt[1], Yr = 100 * Xs[1] / Xr[1];
      const uk = uv60(Xk), urr = uv60(Xs), c = cd(uk);
      const den = 16.518 + 1.481 * (cr / ck) * c[0] - (dr / dk) * c[1];
      const uA = (10.872 + 0.404 * (cr / ck) * c[0] - 4 * (dr / dk) * c[1]) / den, vA = 5.520 / den;
      const Wk = 25 * Math.cbrt(Yk) - 17, Wr = 25 * Math.cbrt(Yr) - 17;
      const dU = 13 * Wk * (uA - ur[0]) - 13 * Wr * (urr[0] - ur[0]);
      const dV = 13 * Wk * (vA - ur[1]) - 13 * Wr * (urr[1] - ur[1]);
      res.push(100 - 4.6 * Math.sqrt(dU * dU + dV * dV + (Wk - Wr) * (Wk - Wr)));
    });
    return { ref: cct < 5000 ? 'Planckian' : 'CIE D-series', ra: res.slice(0, 8).reduce((a, b) => a + b, 0) / 8, r: res, valid: Math.abs(duv) <= 0.0054 };
  }

  /* alpha-opic quantities. DER is self-normalised against D65, so absolute scale is not needed. */
  const ALPHA = [['S', 'S-cone', 'S'], ['M', 'M-cone', 'M'], ['L', 'L-cone', 'L'], ['rh', 'Rhodopic', 'rh'], ['mel', 'Melanopic', 'mel']];
  function alpha(s) {
    const d = ready(), out = {}, ev = sum(s, d.ybar), evD = sum(d.d65, d.ybar);
    ALPHA.forEach(([k, name]) => {
      const a = sum(s, d.s026[k]), aD = sum(d.d65, d.s026[k]);
      out[k] = { name, rel: a, elr: 1000 * a / (K_M * ev), der: (a / ev) / (aD / evD), elrD65: 1000 * aD / (K_M * evD) };
    });
    return out;
  }

  /* Full analysis. opts.absolute: SPD is W/m2/nm, so photopic illuminance follows from it; else opts.lux is used. */
  function analyze(pts, opts) {
    opts = opts || {};
    const s = resample(pts), X = XYZ(s);
    if (!(X[1] > 0)) throw new Error('The spectrum has no light between 380 and 780 nm.');
    const lux = opts.absolute ? K_M * 5 * sum(s, ready().ybar) : (opts.lux > 0 ? opts.lux : 500);
    const [x, y] = xy(X), uv = uv60(X), up = uvp(X), cd = cctDuv(uv), a = alpha(s), c = cri(s, cd.cct, cd.duv);
    const first = pts.reduce((m, p) => p[1] > 0 ? Math.min(m, p[0]) : m, 1e9), last = pts.reduce((m, p) => p[1] > 0 ? Math.max(m, p[0]) : m, 0);
    const warn = [];
    if (first > 460) warn.push('Spectrum starts after 460 nm. Melanopic values will be biased low.');
    if (last < 700) warn.push('Spectrum ends before 700 nm. Red rendering (R9) will be biased.');
    if (Math.abs(cd.duv) > 0.05) warn.push('|Duv| is above 0.05, so CCT is outside the range where it is meaningful.');
    else if (!c.valid) warn.push('|Duv| is above 0.0054, so CRI is outside its defined range. Read it as an estimate.');
    return { s, lux, absolute: !!opts.absolute, x, y, u: uv[0], v: uv[1], up: up[0], vp: up[1], cct: cd.cct, duv: cd.duv,
      alpha: a, melDER: a.mel.der, melEDI: lux * a.mel.der, cri: c, warn, range: [first, last] };
  }

  /* Generators for samples. */
  const gauss = (w, c, fwhm) => Math.exp(-4 * Math.log(2) * Math.pow((w - c) / fwhm, 2));
  const gen = {
    d65: () => ready().wl.map((w, i) => [w, ready().d65[i]]),
    blackbody: T => ready().wl.map((w, i) => [w, planck(T)[i]]),
    led: (blue, phos, ratio) => ready().wl.map(w => [w, gauss(w, blue, 22) + ratio * (0.5 * gauss(w, phos, 110) + 0.5 * gauss(w, phos + 55, 120))])
  };

  g.Spd = { init, resample, analyze, gen, planck, dSeries, cctDuv, XYZ, uv60, ALPHA, K_M };
  if (typeof module !== 'undefined') module.exports = g.Spd;
})(typeof window !== 'undefined' ? window : globalThis);
