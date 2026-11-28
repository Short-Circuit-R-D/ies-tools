(function () {
  const $ = LX.$, T = IESTools, esc = LX.esc;
  LX.header('Room Study'); LX.footer();
  let fix = null, last = null, alts = [];

  const ROOM = [['L', 'Length (m)', 8], ['W', 'Width (m)', 6], ['H', 'Ceiling height (m)', 3], ['hw', 'Work plane (m)', .8], ['susp', 'Suspension (m)', 0], ['band', 'Edge band ignored (m)', .5]];
  const LAY = [['cols', 'Columns (along length)', 4], ['rows', 'Rows (along width)', 3], ['target', 'Target average (lx)', 500], ['u0', 'Min uniformity U0', 0.4], ['mf', 'Maintenance factor', 0.8], ['lpd', 'LPD allowance (W/m², optional)', '']];
  const field = ([id, l, v]) => `<div><label>${l}</label><input id="f_${id}" type="number" step="any" value="${v}"></div>`;
  $('#room').innerHTML = ROOM.map(field).join(''); $('#lay').innerHTML = LAY.map(field).join('');
  const SURF = [['c', 'Ceiling', 80], ['w', 'Walls', 50], ['f', 'Floor', 20]];
  $('#surf').innerHTML = SURF.map(([k, l, v]) => `<div class="srow"><label>${l}</label><select id="m_${k}"><option value="">Custom</option>${RoomCalc.MATERIALS.map(([n, r]) => `<option value="${r}">${n} (${r} %)</option>`).join('')}</select><input id="r_${k}" type="number" min="0" max="95" value="${v}"></div>`).join('') + '<p class="muted">Typical values to start from. Check the real finish.</p>';
  SURF.forEach(([k]) => { $('#m_' + k).onchange = e => { if (e.target.value) $('#r_' + k).value = e.target.value; }; });
  const n = id => parseFloat($('#f_' + id).value);

  function load(name, text) {
    try {
      const doc = T.parsePhotometry(text), p = doc.profile, sup = T.getPhotometricTypeSupport(p);
      if (!sup.supported) { LX.toast(sup.message || 'Needs Type C photometry', 4000); return; }
      const fmt = /TILT\s*=/i.test(text) ? 'ies' : 'ldt', v = T.validatePhotometry(text, fmt, false).diagnostics || [], m = T.computePhotometricMetrics(p);
      fix = { name, profile: p, flux: m.integratedFluxLumens, peak: m.peakIntensityCandela };
      $('#fname').textContent = name; $('#watts').value = p.inputWatts || '';
      const er = v.filter(x => x.severity === 'error').length, wr = v.filter(x => x.severity === 'warning').length;
      $('#vmsg').innerHTML = `<span class="tag ${er ? 'bad' : 'ok'}">${er ? er + ' error(s)' : 'File check passed'}</span>` + (wr ? `<span class="tag">${wr} warning(s)</span>` : '') + `<span class="tag">${LX.num(fix.flux, 0)} lm</span>` + (v.length ? `<div class="muted">${esc(v.slice(0, 3).map(x => x.message).join(' · '))}</div>` : '');
    } catch (e) { LX.toast('Could not read file: ' + e.message, 4000); }
  }
  LX.drop($('#drop'), $('#file'), async fs => { if (fs[0]) load(fs[0].name, await LX.readFile(fs[0])); });
  $('#sample').onclick = () => load('sample-downlight.ies', SAMPLE_IES);

  function cfg() {
    if (!fix) { LX.toast('Load a luminaire first'); return null; }
    const c = { profile: fix.profile, flux: fix.flux, watts: parseFloat($('#watts').value) || 0, mf: n('mf'), band: n('band') || 0, excl: [],
      rho: { c: +$('#r_c').value / 100, w: +$('#r_w').value / 100, f: +$('#r_f').value / 100 } };
    ROOM.forEach(([id]) => c[id] = n(id) || 0);
    if (!(c.L > 0 && c.W > 0 && c.H - c.susp - c.hw > .3)) { LX.toast('Check the room sizes: the luminaire must sit at least 0.3 m above the work plane', 4000); return null; }
    c.excl = $('#excl').value.split('\n').map(l => l.trim().split(/[\s,;]+/).map(Number)).filter(a => a.length === 4 && a.every(isFinite));
    return c;
  }

  const STOPS = [[0, [58, 177, 212]], [.45, [251, 243, 207]], [.72, [247, 222, 101]], [1, [244, 121, 55]]];
  const ramp = t => { t = Math.min(1, Math.max(0, t)); for (let i = 1; i < 4; i++) if (t <= STOPS[i][0]) { const [a, c0] = STOPS[i - 1], [b, c1] = STOPS[i], k = (t - a) / (b - a); return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(',')})`; } return 'rgb(244,121,55)'; };

  function picture(c, r) {
    const W = 640, k = W / c.L, H = c.W * k, G = r.G, cw = W / G.nx, ch = H / G.ny, max = Math.max(...G.vals.flat()) || 1;
    let s = `<svg viewBox="-4 -4 ${W + 8} ${H + 8}"><defs><pattern id="h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#131d20" stroke-width="1.2"/></pattern></defs>`;
    G.vals.forEach((row, j) => row.forEach((v, i) => s += `<rect x="${(i * cw).toFixed(1)}" y="${(j * ch).toFixed(1)}" width="${(cw + .5).toFixed(1)}" height="${(ch + .5).toFixed(1)}" fill="${ramp(v / max)}"/>`));
    if (c.band > 0) s += `<path fill-rule="evenodd" d="M0 0H${W}V${H}H0Z M${c.band * k} ${c.band * k}V${H - c.band * k}H${W - c.band * k}V${c.band * k}Z" fill="#131d20" opacity=".12"/>`;
    c.excl.forEach(b => s += `<rect x="${b[0] * k}" y="${b[1] * k}" width="${b[2] * k}" height="${b[3] * k}" fill="url(#h)" stroke="#131d20" opacity=".8"/>`);
    r.lums.forEach(l => s += `<circle cx="${l.x * k}" cy="${l.y * k}" r="5" fill="#fff" stroke="#131d20" stroke-width="1.5"/>`);
    return s + `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#131d20" stroke-width="2"/></svg>`;
  }

  function show(c, r) {
    const s = r.st; if (!s) { LX.toast('No calculation points left: reduce the edge band or excluded areas', 4000); return; }
    last = { c, r }; $('#empty').classList.add('hide'); $('#res').classList.remove('hide');
    const tgt = n('target'), ok = s.total.avg >= tgt, lpdA = n('lpd'), u0ok = s.u0 >= n('u0');
    $('#stats').innerHTML = `<div class="stat focus"><span>Luminaires</span><b>${s.N}</b><small>${r.cols} × ${r.rows}, spacing ${(c.L / r.cols).toFixed(2)} × ${(c.W / r.rows).toFixed(2)} m</small></div>
      <div class="stat"><span>Average (total)</span><b>${LX.num(s.total.avg, 0)} lx</b><small><span class="tag ${ok ? 'ok' : 'bad'}">${ok ? 'meets' : 'below'} ${tgt} lx</span></small></div>
      <div class="stat"><span>Uniformity U0</span><b>${LX.num(s.u0, 2)}</b><small><span class="tag ${u0ok ? 'ok' : 'bad'}">${u0ok ? 'meets' : 'below'} ${n('u0')}</span></small></div>
      <div class="stat"><span>Power density</span><b>${LX.num(s.lpd, 1)} W/m²</b><small>${lpdA ? `<span class="tag ${s.lpd <= lpdA ? 'ok' : 'bad'}">${s.lpd <= lpdA ? 'within' : 'over'} ${lpdA}</span>` : 'no allowance set'}</small></div>`;
    $('#pic').innerHTML = $('#fast').checked ? '' : picture(c, r);
    $('#picnote').textContent = $('#fast').checked ? '' : `Direct illuminance on the work plane (${c.hw} m). Circles: luminaires. Shaded band: edge band. Hatched: excluded areas. ${s.n} of ${r.G.nx * r.G.ny} points counted.`;
    const row = (l, d, t) => `<tr><td>${l}</td><td class="num">${LX.num(d, 0)}</td><td class="num">${LX.num(t, 0)}</td></tr>`;
    $('#dt').innerHTML = '<table><tr><th>lx (maintained)</th><th class="num">Direct only</th><th class="num">Direct + reflected</th></tr>' + row('Average', s.direct.avg, s.total.avg) + row('Minimum', s.direct.min, s.total.min) + row('Maximum', s.direct.max, s.total.max) + '</table>';
    $('#sens').textContent = `Reflected light adds about ${LX.num(s.reflected, 0)} lx evenly (estimate). If every surface reflectance were 10 points lower the average would be ${LX.num(s.sens[0], 0)} lx, 10 points higher ${LX.num(s.sens[1], 0)} lx.`;
    alt();
  }

  function calc(cols, rows) {
    const c = cfg(); if (!c) return;
    cols = cols || Math.max(1, Math.round(n('cols'))); rows = rows || Math.max(1, Math.round(n('rows')));
    const res = [Math.min(60, Math.max(10, Math.round(c.L / .25))), Math.min(60, Math.max(10, Math.round(c.W / .25)))];
    show(c, RoomCalc.run(c, cols, rows, res));
  }
  $('#calc').onclick = () => calc();
  $('#suggest').onclick = () => {
    const c = cfg(); if (!c) return;
    const sg = RoomCalc.suggest(c, n('target'), n('u0'));
    if (!sg) { LX.toast('No grid up to 14 × 14 reaches the target. Try a stronger luminaire or lower target.', 4500); return; }
    $('#f_cols').value = sg.cols; $('#f_rows').value = sg.rows; calc(sg.cols, sg.rows);
  };

  function alt() {
    $('#alts').innerHTML = alts.length ? '<table><tr><th>Name</th><th>Luminaire</th><th class="num">N</th><th class="num">Avg lx</th><th class="num">U0</th><th class="num">W/m²</th><th class="num">Direct avg</th><th></th></tr>' +
      alts.map((a, i) => `<tr><td>${esc(a.name)}</td><td>${esc(a.fix)}</td><td class="num">${a.N}</td><td class="num">${LX.num(a.avg, 0)}</td><td class="num">${LX.num(a.u0, 2)}</td><td class="num">${LX.num(a.lpd, 1)}</td><td class="num">${LX.num(a.dir, 0)}</td><td><button class="link" data-d="${i}">remove</button></td></tr>`).join('') + '</table>' : '<p class="muted" style="padding:14px">Calculate, then save versions to compare them side by side (different luminaires, counts or reflectances).</p>';
  }
  $('#save').onclick = () => {
    if (!last) return; const s = last.r.st;
    alts.push({ name: 'Option ' + 'ABCDEFGH'[alts.length % 8] + (alts.length > 7 ? alts.length : ''), fix: fix.name, N: s.N, avg: s.total.avg, u0: s.u0, lpd: s.lpd, dir: s.direct.avg }); alt();
  };
  $('#alts').addEventListener('click', e => { const i = e.target.dataset.d; if (i != null) { alts.splice(+i, 1); alt(); } });
  $('#csv').onclick = () => { if (!alts.length) return LX.toast('Save an alternative first'); LX.download('room-study-alternatives.csv', 'name,luminaire,count,avg_lx,u0,w_per_m2,direct_avg_lx\n' + alts.map(a => [a.name, a.fix, a.N, a.avg.toFixed(0), a.u0.toFixed(2), a.lpd.toFixed(1), a.dir.toFixed(0)].join(',')).join('\n'), 'text/csv'); };
  alt();
})();
