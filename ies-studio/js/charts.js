/* SVG chart builders for IES Studio. Numbers come from IESTools; this file only draws. */
(function (g) {
  const C = g.Charts = {};
  const COLORS = ['#131d20', '#3ab1d4', '#f47937', '#4c7480'];
  const esc = LX.esc;

  C.polar = function (cuts, metrics) {
    const S = 460, cx = S / 2, cy = S / 2, R = 190;
    const max = Math.max(1, ...cuts.curves.flatMap(c => c.points.map(p => p.intensity)));
    let s = `<svg viewBox="0 0 ${S} ${S}">`;
    for (let i = 1; i <= 4; i++) s += `<circle class="ring" cx="${cx}" cy="${cy}" r="${R * i / 4}"/><text class="lbl" x="${cx + 4}" y="${cy - R * i / 4 - 2}">${LX.num(max * i / 4, 0)}</text>`;
    for (let a = 0; a < 360; a += 30) {
      const r = a * Math.PI / 180, x = cx + R * Math.sin(r), y = cy + R * Math.cos(r);
      s += `<line class="axis" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><text class="lbl" x="${cx + (R + 14) * Math.sin(r) - 8}" y="${cy + (R + 14) * Math.cos(r) + 3}">${a <= 180 ? a : 360 - a}°</text>`;
    }
    const bm = metrics && metrics.beamAngles && metrics.beamAngles[0];
    if (bm && bm.beamAngleDegrees != null) [bm.beamLeftDegrees, bm.beamRightDegrees].forEach(a => {
      const r = a * Math.PI / 180;
      s += `<line x1="${cx}" y1="${cy}" x2="${cx + R * Math.sin(r)}" y2="${cy + R * Math.cos(r)}" stroke="#f47937" stroke-dasharray="4 3"/>`;
    });
    cuts.curves.forEach((c, i) => {
      const d = c.points.map((p, k) => { const r = p.angle * Math.PI / 180, rr = p.intensity / max * R; return (k ? 'L' : 'M') + (cx + rr * Math.sin(r)).toFixed(1) + ' ' + (cy + rr * Math.cos(r)).toFixed(1); }).join('');
      s += `<path class="curve" d="${d}" stroke="${COLORS[i % 4]}"/>`;
    });
    return s + '</svg>' + legend(cuts.curves) + `<p class="muted">Nadir points down. Rings in cd. Dashed orange: beam edges (50 %) of the first plane.</p>`;
  };

  C.cartesian = function (cuts) {
    const W = 640, H = 320, L = 52, B = 34, T = 12, Rr = 14;
    const max = Math.max(1, ...cuts.curves.flatMap(c => c.points.map(p => p.intensity)));
    const lit = Math.max(0, ...cuts.curves.flatMap(c => c.points.filter(p => p.intensity > max * .005).map(p => Math.abs(p.angle))));
    const xm = lit > 90 ? 180 : 90, X = a => L + (a + xm) / (2 * xm) * (W - L - Rr), Y = v => H - B - v / max * (H - B - T);
    let s = `<svg viewBox="0 0 ${W} ${H}">`;
    for (let i = 0; i <= 4; i++) s += `<line class="axis" x1="${L}" x2="${W - Rr}" y1="${Y(max * i / 4)}" y2="${Y(max * i / 4)}"/><text class="lbl" x="4" y="${Y(max * i / 4) + 3}">${LX.num(max * i / 4, 0)}</text>`;
    for (let a = -xm; a <= xm; a += 30) s += `<line class="axis" x1="${X(a)}" x2="${X(a)}" y1="${T}" y2="${H - B}"/><text class="lbl" x="${X(a) - 8}" y="${H - 16}">${a}°</text>`;
    cuts.curves.forEach((c, i) => {
      const d = c.points.filter(p => Math.abs(p.angle) <= xm).map((p, k) => (k ? 'L' : 'M') + X(p.angle).toFixed(1) + ' ' + Y(p.intensity).toFixed(1)).join('');
      s += `<path class="curve" d="${d}" stroke="${COLORS[i % 4]}"/>`;
    });
    return s + '</svg>' + legend(cuts.curves) + '<p class="muted">Intensity in cd against vertical angle; negative angles belong to the opposite C-plane.</p>';
  };

  const STOPS = [[0, [58, 177, 212]], [.45, [251, 243, 207]], [.72, [247, 222, 101]], [1, [244, 121, 55]]];
  const ramp = t => {
    t = Math.min(1, Math.max(0, t));
    for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) {
      const [t0, c0] = STOPS[i - 1], [t1, c1] = STOPS[i], k = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(',')})`;
    }
    return 'rgb(244,121,55)';
  };

  C.isolux = function (grid, contours) {
    const nx = grid.xs.length, nz = grid.zs.length, W = 640, cw = W / nx, ch = cw * (grid.extent ? grid.extent[1] / grid.extent[0] * nx / nz : 1);
    const H = ch * nz, max = grid.maximum || 1;
    let s = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}">`;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++)
      s += `<rect x="${(i * cw).toFixed(1)}" y="${(j * ch).toFixed(1)}" width="${(cw + .6).toFixed(1)}" height="${(ch + .6).toFixed(1)}" fill="${ramp(grid.values[j][i] / max)}"/>`;
    const x0 = grid.xs[0], x1 = grid.xs[nx - 1], z0 = grid.zs[0], z1 = grid.zs[nz - 1];
    const PX = x => (x - x0) / (x1 - x0) * (W - cw) + cw / 2, PY = z => (z - z0) / (z1 - z0) * (H - ch) + ch / 2;
    contours.forEach(c => {
      c.segments.forEach(([a, b]) => s += `<line x1="${PX(a[0]).toFixed(1)}" y1="${PY(a[1]).toFixed(1)}" x2="${PX(b[0]).toFixed(1)}" y2="${PY(b[1]).toFixed(1)}" stroke="#131d20" stroke-width=".8" opacity=".7"/>`);
      const m = c.segments[Math.floor(c.segments.length / 2)];
      if (m) s += `<text x="${PX(m[0][0]).toFixed(1)}" y="${PY(m[0][1]).toFixed(1)}" font-size="9" fill="#131d20" stroke="#fff" stroke-width="2" paint-order="stroke">${LX.num(c.level, 0)}</text>`;
    });
    return s + '</svg>';
  };

  function legend(curves) { return '<div class="legend">' + curves.map((c, i) => `<span><i style="background:${COLORS[i % 4]}"></i>${esc(c.label)}</span>`).join('') + '</div>'; }
})(window);
