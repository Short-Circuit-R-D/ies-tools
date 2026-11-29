/* Photometry viewer: parses an IES/LDT text and shows all of its data, including a drawing of beam and field angle.
   Needs IESTools (ies-tools-core.min.js), LX (lx-common.js) and Charts (ies-studio/js/charts.js). Numbers come from IESTools. */
(function (g) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (n, d = 1) => (n == null || isNaN(n)) ? '–' : Number(n).toLocaleString('en', { maximumFractionDigits: d });
  const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n));
  const ORANGE = '#f47937', BLUE = '#3ab1d4', INK = '#131d20';
  const stat = (l, v, s, f) => `<div class="pv-stat${f ? ' focus' : ''}"><span>${l}</span><b>${v}</b><small>${s || '&nbsp;'}</small></div>`;

  /* One plane drawn as a cone from the fixture to the floor. Angles are measured from nadir; left is negative. */
  function cone(b, h) {
    const W = 460, H = 330, cx = W / 2, y0 = 30, fy = 262, hw = W / 2 - 14, rad = a => a * Math.PI / 180;
    const bl = b.beamLeftDegrees, br = b.beamRightDegrees, fl = b.fieldLeftDegrees, fr = b.fieldRightDegrees;
    const hit = a => { const r = rad(Math.max(-89.5, Math.min(89.5, a))), dx = Math.sin(r), dy = Math.cos(r); let t = Infinity;
      if (dy > 1e-6) t = (fy - y0) / dy; if (Math.abs(dx) > 1e-6) t = Math.min(t, hw / Math.abs(dx)); return [cx + dx * t, y0 + dy * t]; };
    const poly = (l, r, fill, op, stroke, dash) => {
      if (l == null || r == null) return '';
      const a = hit(l), c = hit(r), pts = [[cx, y0], a];
      if (a[1] < fy - 0.5) pts.push([cx - hw, fy]); if (c[1] < fy - 0.5) pts.push([cx + hw, fy]); pts.push(c);
      return `<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" fill-opacity="${op}" stroke="${stroke}" stroke-width="1.6"${dash ? ' stroke-dasharray="6 4"' : ''}/>`;
    };
    const arc = (l, r, rr, col, txt, dy) => {
      if (l == null || r == null) return '';
      const p = a => [cx + rr * Math.sin(rad(a)), y0 + rr * Math.cos(rad(a))];
      const A = p(l), B = p(r);
      return `<path d="M${A[0].toFixed(1)} ${A[1].toFixed(1)} A${rr} ${rr} 0 ${(r - l) > 180 ? 1 : 0} 0 ${B[0].toFixed(1)} ${B[1].toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.4"/>` +
        `<text x="${cx}" y="${y0 + rr + dy}" text-anchor="middle" font-size="12" font-weight="500" fill="${col}">${txt}</text>`;
    };
    const floorX = a => { if (a == null || Math.abs(a) >= 85) return null; const x = cx + Math.tan(rad(a)) * (fy - y0); return Math.abs(x - cx) <= hw ? x : null; };
    const tick = (a, col) => { const x = floorX(a); return x == null ? '' : `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${fy - 6}" y2="${fy + 6}" stroke="${col}" stroke-width="2"/><text x="${x.toFixed(1)}" y="${fy + 20}" text-anchor="middle" font-size="11" fill="${col}">${sgn(h * Math.tan(rad(a)))} m</text>`; };
    const pk = b.peakDirectionDegrees, peak = pk != null && Math.abs(pk) > 1 ? (() => { const e = hit(pk); return `<line x1="${cx}" y1="${y0}" x2="${e[0].toFixed(1)}" y2="${e[1].toFixed(1)}" stroke="${INK}" stroke-width="1" stroke-dasharray="2 3"/>`; })() : '';
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Beam and field angle of plane C${b.horizontalDegrees}">
      ${poly(fl, fr, BLUE, .16, BLUE, true)}${poly(bl, br, ORANGE, .38, ORANGE, false)}${peak}
      <line x1="${cx}" y1="${y0}" x2="${cx}" y2="${fy}" stroke="#d7cac1" stroke-dasharray="3 3"/>
      <line x1="${cx - hw}" x2="${cx + hw}" y1="${fy}" y2="${fy}" stroke="${INK}" stroke-width="2"/>
      <rect x="${cx - 22}" y="${y0 - 14}" width="44" height="14" rx="3" fill="${INK}"/>
      ${arc(fl, fr, 84, BLUE, 'field ' + num(b.fieldAngleDegrees) + '°', 16)}${arc(bl, br, 52, ORANGE, 'beam ' + num(b.beamAngleDegrees) + '°', 16)}
      ${tick(bl, ORANGE)}${tick(br, ORANGE)}${tick(fl, BLUE)}${tick(fr, BLUE)}
      <text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="12" fill="#4c7480">Floor ${num(h, 2)} m below the fixture. Nadir is the dotted line.</text></svg>`;
  }
  const spread = (l, r, h) => (l == null || r == null || Math.abs(l) >= 85 || Math.abs(r) >= 85) ? 'wider than the floor plane' : num(h * (Math.tan(r * Math.PI / 180) - Math.tan(l * Math.PI / 180)), 2) + ' m wide at ' + num(h, 2) + ' m';

  g.PhotView = {
    mount(host, text, name) {
      const T = g.IESTools; let doc, p, sup, m, fmt;
      try {
        fmt = /TILT\s*=/i.test(text) ? 'ies' : 'ldt'; doc = T.parsePhotometry(text); p = doc.profile; sup = T.getPhotometricTypeSupport(p);
        m = sup.supported ? T.computePhotometricMetrics(p) : null;
      } catch (e) { host.innerHTML = `<div class="pv"><div class="pv-msg bad">Could not read this file: ${esc(e.message)}</div></div>`; return; }
      const md = p.metadata || {}, ok = m && m.metricsSupported !== false, planes = ok ? (m.beamAngles || []) : [];
      host.innerHTML = `<div class="pv"><div class="pv-tabs"><button class="pv-t" data-t="beam">Beam angle</button><button class="pv-t" data-t="sum">All data</button><button class="pv-t" data-t="ch">Charts</button><button class="pv-t" data-t="tb">Intensity table</button><button class="pv-t" data-t="src">File fields</button></div>
        <div data-p="beam"></div><div data-p="sum"></div><div data-p="ch"></div><div data-p="tb"></div><div data-p="src"></div></div>`;
      const P = k => host.querySelector(`[data-p="${k}"]`), tabs = [...host.querySelectorAll('.pv-t')], done = {};
      const msg = () => `<div class="pv-msg">${esc((sup && sup.message) || 'This needs Type C photometry.')}</div>`;

      const beamGrid = hs => {
        const one = b => `<div class="pv-panel"><h3>Plane C${b.horizontalDegrees}°</h3>${cone(b, hs)}
          <p style="margin-top:8px"><span class="sw" style="background:${ORANGE}"></span><b>Beam ${num(b.beamAngleDegrees)}°</b> from ${sgn(b.beamLeftDegrees)}° to ${sgn(b.beamRightDegrees)}°: ${spread(b.beamLeftDegrees, b.beamRightDegrees, hs)}.</p>
          <p><span class="sw" style="background:${BLUE}"></span><b>Field ${num(b.fieldAngleDegrees)}°</b> from ${sgn(b.fieldLeftDegrees)}° to ${sgn(b.fieldRightDegrees)}°: ${spread(b.fieldLeftDegrees, b.fieldRightDegrees, hs)}.</p>
          <p class="muted">Peak ${num(b.peakCandela, 0)} cd at ${num(b.peakDirectionDegrees)}°.${b.beamAngleStatus && b.beamAngleStatus !== 'ok' ? ' Beam: ' + esc(b.beamAngleStatus) + '.' : ''}${b.fieldAngleStatus && b.fieldAngleStatus !== 'ok' ? ' Field: ' + esc(b.fieldAngleStatus) + '.' : ''}</p></div>`;
        return planes.length ? planes.map(one).join('') : '<div class="pv-msg">No beam angle could be found for this file.</div>';
      };
      const draw = {
        beam() {
          if (!ok) return msg();
          return `<div class="pv-row"><div><label for="pv-h">Distance to the floor (m)</label><input id="pv-h" type="number" min="0.1" step="0.5" value="3"></div></div>
            <p class="pv-key"><span><span class="sw" style="background:${ORANGE}"></span>Beam angle: intensity falls to 50 % of the peak</span><span><span class="sw" style="background:${BLUE}"></span>Field angle: intensity falls to 10 % of the peak</span></p>
            <div class="pv-grid" id="pv-bg">${beamGrid(3)}</div>
            <p class="muted" style="margin-top:10px">Angles are measured from straight down. A fixture with a wide or asymmetric distribution can have a field wider than the floor plane.</p>`;
        },
        sum() {
          const pc = v => v == null ? '–' : num(v * 100) + ' %', b = planes;
          let h = '';
          if (ok) h += stat('Luminous flux', num(m.integratedFluxLumens, 0) + ' lm', 'integrated', 1) + stat('Efficacy', num(m.luminousEfficacyLumensPerWatt) + ' lm/W') + stat('Peak intensity', num(m.peakIntensityCandela, 0) + ' cd', 'at ' + num(b[0] && b[0].peakDirectionDegrees) + '°') +
            b.map(x => stat('Beam C' + x.horizontalDegrees, num(x.beamAngleDegrees) + '°', 'field ' + num(x.fieldAngleDegrees) + '°')).join('') +
            stat('Downward flux', pc(m.downwardFluxFraction), 'ULOR ' + pc(m.upwardLightOutputRatio)) + stat('CIE flux code', (m.cieFluxCode || []).map(v => v == null ? '–' : Math.round(v)).join(' '), 'N1 to N5');
          h += stat('Input power', num(p.inputWatts) + ' W') + stat('Lamp lumens', p.lumensPerLamp < 0 ? 'absolute' : num(p.lumensPerLamp * p.lampCount, 0) + ' lm', 'declared') +
            stat('Photometric type', 'Type ' + ({ 1: 'C', 2: 'B', 3: 'A' }[p.photometricType] || '?'), p.verticalAngles.length + ' × ' + p.horizontalAngles.length + ' angles') + stat('Format', fmt.toUpperCase());
          const meta = Object.keys(md).filter(k => md[k]);
          h += meta.map(k => stat(esc(k), esc(String(md[k])).slice(0, 34))).join('');
          let z = '';
          if (ok) z = '<h3 style="margin:16px 0 8px">Zonal lumens</h3><div class="pv-wrap"><table><tr><th>Zone</th><th class="num">Lumens</th><th class="num">% of luminaire</th></tr>' + (m.zonalLumens || []).map(r => `<tr><td>${r.fromDegrees}° to ${r.toDegrees}°</td><td class="num">${num(r.lumens, 1)}</td><td class="num">${num(r.percentOfLuminaire, 1)}</td></tr>`).join('') + '</table></div>';
          return `<div class="pv-stats">${h}</div>${z}`;
        },
        ch() {
          if (!ok) return msg();
          const cuts = T.buildIntensityCurves(p, { principalPlanes: true });
          return `<div class="pv-grid"><div class="pv-panel"><h3>Polar</h3>${g.Charts.polar(cuts, m)}</div><div class="pv-panel"><h3>Cartesian</h3>${g.Charts.cartesian(cuts)}</div></div>`;
        },
        tb() {
          if (!ok) return msg();
          const u = (host.querySelector('#pv-u') || {}).value || 'cd', t = T.buildIntensityTable(p, { unit: u });
          return `<div class="pv-row"><div><label for="pv-u">Unit</label><select id="pv-u"><option value="cd"${u === 'cd' ? ' selected' : ''}>cd</option><option value="cd/klm"${u === 'cd/klm' ? ' selected' : ''}>cd/klm</option></select></div></div>
            <div class="pv-wrap"><table><tr><th class="num">γ \\ C</th>${t.cPlanes.map(c => `<th class="num">${c}°</th>`).join('')}</tr>${t.gammas.map((gm, i) => `<tr><td class="num"><b>${gm}°</b></td>${t.values[i].map(v => `<td class="num">${num(v, 1)}</td>`).join('')}</tr>`).join('')}</table></div>`;
        },
        src() {
          try {
            const lines = text.split(/\r?\n/), r = T.describePhotometrySource(text, fmt);
            return '<div class="pv-wrap"><table><tr><th>Line</th><th>Field</th><th>Value</th><th>Meaning</th></tr>' + r.fields.slice(0, 400).map(f => `<tr><td class="num">${f.line + 1}</td><td>${esc(f.name)}</td><td class="mono">${esc((lines[f.line] || '').slice(f.start, f.end).slice(0, 40))}</td><td>${esc(f.description)}</td></tr>`).join('') + '</table></div>' + (r.fields.length > 400 ? `<p class="muted" style="margin-top:8px">Showing 400 of ${r.fields.length} fields.</p>` : '');
          } catch (e) { return `<div class="pv-msg">${esc(e.message)}</div>`; }
        }
      };
      const show = k => {
        tabs.forEach(t => t.classList.toggle('on', t.dataset.t === k));
        ['beam', 'sum', 'ch', 'tb', 'src'].forEach(x => P(x).style.display = x === k ? '' : 'none');
        if (!done[k]) { P(k).innerHTML = draw[k](); done[k] = 1; }
      };
      tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.t)));
      host.addEventListener('change', e => { if (e.target.id === 'pv-u') P('tb').innerHTML = draw.tb(); });
      host.addEventListener('input', e => { if (e.target.id === 'pv-h' && +e.target.value > 0) host.querySelector('#pv-bg').innerHTML = beamGrid(+e.target.value); });
      show('beam');
    }
  };
})(window);
