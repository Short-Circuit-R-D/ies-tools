/* Spectrum chart as inline SVG, filled with the visible colours. */
(function (g) {
  const rgb = w => { // approximate visible colour for a wavelength
    let r = 0, gg = 0, b = 0;
    if (w < 440) { r = (440 - w) / 60; b = 1; } else if (w < 490) { gg = (w - 440) / 50; b = 1; } else if (w < 510) { gg = 1; b = (510 - w) / 20; }
    else if (w < 580) { r = (w - 510) / 70; gg = 1; } else if (w < 645) { r = 1; gg = (645 - w) / 65; } else { r = 1; }
    const f = w < 420 ? .35 + .65 * (w - 380) / 40 : w > 700 ? .35 + .65 * (780 - w) / 80 : 1;
    return 'rgb(' + [r, gg, b].map(v => Math.round(255 * Math.pow(v * f, .8))).join(',') + ')';
  };
  g.SpdChart = function (s, opts) {
    const d = LX.cieData, W = 760, H = 330, L = 46, R = 14, T = 14, B = 62, pw = W - L - R, ph = H - T - B;
    const mx = Math.max(...s), x = w => L + (w - 380) / 400 * pw, y = v => T + ph - v / mx * ph;
    const pts = d.wl.map((w, i) => [x(w), y(s[i])]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const stops = d.wl.filter((_, i) => i % 4 === 0).map(w => `<stop offset="${((w - 380) / 400 * 100).toFixed(1)}%" stop-color="${rgb(w)}"/>`).join('');
    const mel = opts.mel ? 'M' + d.wl.map((w, i) => x(w).toFixed(1) + ' ' + (T + ph - d.s026.mel[i] * ph).toFixed(1)).join('L') : '';
    let grid = '';
    for (let w = 400; w <= 780; w += 50) grid += `<line x1="${x(w)}" x2="${x(w)}" y1="${T}" y2="${T + ph}" stroke="#e1d7d0"/><text x="${x(w)}" y="${T + ph + 20}" text-anchor="middle" font-size="12" fill="#4c7480">${w}</text>`;
    for (let k = 0; k <= 4; k++) grid += `<line x1="${L}" x2="${W - R}" y1="${T + ph * k / 4}" y2="${T + ph * k / 4}" stroke="#e1d7d0"/><text x="${L - 8}" y="${T + ph * k / 4 + 4}" text-anchor="end" font-size="12" fill="#4c7480">${(1 - k / 4).toFixed(2).replace(/0$/, '')}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Relative spectral power distribution from 380 to 780 nanometres">
      <defs><linearGradient id="spdgrad" x1="0" x2="1" y1="0" y2="0">${stops}</linearGradient></defs>${grid}
      <path d="${line}L${x(780)} ${T + ph}L${x(380)} ${T + ph}Z" fill="url(#spdgrad)" opacity=".85"/>
      <path d="${line}" fill="none" stroke="#131d20" stroke-width="1.6"/>
      ${mel ? `<path d="${mel}" fill="none" stroke="#263a40" stroke-width="1.4" stroke-dasharray="5 4"/><text x="${x(497)}" y="${T + 12}" font-size="12" fill="#263a40">melanopic action spectrum</text>` : ''}
      <text x="${(L + W - R) / 2}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#4c7480">Wavelength (nm), relative power (peak = 1)</text></svg>`;
  };
})(window);
