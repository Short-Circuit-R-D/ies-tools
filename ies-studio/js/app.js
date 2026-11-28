(function () {
  const $ = LX.$, T = IESTools, esc = LX.esc;
  LX.header('IES Studio'); LX.footer();
  LX.tabs($('#app'));
  let st = null;

  const fmtOf = t => /TILT\s*=/i.test(t) ? 'ies' : 'ldt';

  function load(name, text) {
    try {
      const fmt = fmtOf(text), doc = T.parsePhotometry(text), p = doc.profile;
      const sup = T.getPhotometricTypeSupport(p);
      st = { name, text, fmt, doc, p, sup, m: sup.supported ? T.computePhotometricMetrics(p) : null };
    } catch (e) { LX.toast('Could not read file: ' + e.message, 4000); return; }
    $('#empty').classList.add('hide'); $('#main').classList.remove('hide');
    $('#name').textContent = name;
    const md = st.p.metadata || {};
    $('#sub').textContent = [fmt(st.fmt), md.MANUFAC, md.LUMINAIRE || md.LUMCAT].filter(Boolean).join(' · ');
    summary(); charts(); table(); validate(); convert(); source();
  }
  const fmt = f => f.toUpperCase();

  function stat(label, val, unit = '', focus) { return `<div class="stat${focus ? ' focus' : ''}"><span>${label}</span><b>${val}</b>${unit ? `<small>${unit}</small>` : ''}</div>`; }

  function summary() {
    const { p, m, sup } = st, md = p.metadata || {};
    const base = stat('Input power', LX.num(p.inputWatts), 'W') + stat('Lamp lumens', p.lumensPerLamp < 0 ? 'absolute' : LX.num(p.lumensPerLamp * p.lampCount, 0), 'lm declared') +
      stat('Photometric type', 'Type ' + ({ 1: 'C', 2: 'B', 3: 'A' }[p.photometricType] || '?'), `${p.verticalAngles.length} × ${p.horizontalAngles.length} angles`);
    let h = base;
    if (m && m.metricsSupported !== false) {
      const b = m.beamAngles || [], pc = v => v == null ? '–' : LX.num(v * 100) + ' %';
      h = stat('Luminous flux', LX.num(m.integratedFluxLumens, 0), 'lm integrated', 1) + stat('Efficacy', LX.num(m.luminousEfficacyLumensPerWatt), 'lm/W') + stat('Peak intensity', LX.num(m.peakIntensityCandela, 0), 'cd') +
        b.map(x => stat(`Beam C${x.horizontalDegrees}`, x.beamAngleDegrees == null ? '–' : LX.num(x.beamAngleDegrees) + '°', `field ${x.fieldAngleDegrees == null ? '–' : LX.num(x.fieldAngleDegrees) + '°'}`)).join('') +
        stat('Downward flux', pc(m.downwardFluxFraction), `ULOR ${pc(m.upwardLightOutputRatio)}`) +
        stat('CIE flux code', (m.cieFluxCode || []).map(v => v == null ? '–' : Math.round(v)).join(' '), 'N1 … N5') + base;
      const z = m.zonalLumens || [];
      $('#zonal').innerHTML = '<table><tr><th>Zone</th><th class="num">Lumens</th><th class="num">% of luminaire</th></tr>' + z.map(r => `<tr><td>${r.fromDegrees}° – ${r.toDegrees}°</td><td class="num">${LX.num(r.lumens, 1)}</td><td class="num">${LX.num(r.percentOfLuminaire, 1)}</td></tr>`).join('') + '</table>';
    } else $('#zonal').innerHTML = `<p style="padding:14px" class="muted">${esc(sup.message || 'Metrics need Type C photometry.')}</p>`;
    h += ['LAMP', 'LUMCAT', 'TESTLAB', 'ISSUEDATE'].filter(k => md[k]).map(k => stat(k, esc(md[k]).slice(0, 28))).join('');
    $('#stats').innerHTML = h;
  }

  function charts() {
    const ok = st.sup.supported;
    ['#polar', '#cart', '#iso', '#cone'].forEach(s => $(s).innerHTML = ok ? '' : `<p class="muted">${esc(st.sup.message || 'Needs Type C photometry.')}</p>`);
    if (!ok) { $('#isostats').innerHTML = ''; return; }
    const cuts = T.buildIntensityCurves(st.p, { principalPlanes: true });
    $('#polar').innerHTML = Charts.polar(cuts, st.m); $('#cart').innerHTML = Charts.cartesian(cuts);
    $('#polar').className = $('#cart').className = 'chart';
    isolux();
    const cone = T.buildConeDiagram(st.p, { maxDistance: 5 });
    $('#cone').innerHTML = '<table><tr><th class="num">Distance m</th><th class="num">Illuminance lx</th><th class="num">Beam ⌀ C0 / C90 m</th><th class="num">Field ⌀ C0 / C90 m</th></tr>' +
      cone.rows.map(r => `<tr><td class="num">${LX.num(r.distance, 2)}</td><td class="num">${LX.num(r.illuminance, 1)}</td><td class="num">${r.beamDiameters.map(v => LX.num(v, 2)).join(' / ')}</td><td class="num">${r.fieldDiameters.map(v => LX.num(v, 2)).join(' / ')}</td></tr>`).join('') + '</table>';
  }
  function isolux() {
    if (!st || !st.sup.supported) return;
    const h = +$('#ih').value || 3, w = +$('#iw').value || 12, l = +$('#il').value || 8;
    const res = [Math.min(81, Math.max(11, Math.round(w * 5) | 1)), Math.min(81, Math.max(11, Math.round(l * 5) | 1))];
    const g = T.buildIsoluxGrid(st.p, { mountingHeight: h, extent: [w, l], resolution: res });
    const cs = T.extractContours(g, T.isoluxContourLevels(g.maximum, { minContour: 1 }));
    $('#iso').className = 'chart'; $('#iso').innerHTML = Charts.isolux(g, cs);
    $('#isostats').innerHTML = stat('Maximum', LX.num(g.maximum), 'lx') + stat('Average', LX.num(g.average), 'lx') + stat('Minimum', LX.num(g.minimum), 'lx') + stat('Uniformity U0', LX.num(g.uniformity, 2), 'min / avg');
  }
  ['ih', 'iw', 'il'].forEach(i => $('#' + i).addEventListener('change', isolux));

  function table() {
    const el = $('#itable');
    if (!st.sup.supported) { el.innerHTML = `<p style="padding:14px" class="muted">${esc(st.sup.message)}</p>`; return; }
    const t = T.buildIntensityTable(st.p, { unit: $('#tunit').value });
    el.innerHTML = '<table><tr><th class="num">γ \\ C</th>' + t.cPlanes.map(c => `<th class="num">${c}°</th>`).join('') + '</tr>' +
      t.gammas.map((g, i) => `<tr><td class="num"><b>${g}°</b></td>${t.values[i].map(v => `<td class="num">${LX.num(v, 1)}</td>`).join('')}</tr>`).join('') + '</table>';
  }
  $('#tunit').addEventListener('change', () => st && table());

  function validate() {
    const r = T.validatePhotometry(st.text, st.fmt, $('#strict').checked);
    const d = r.diagnostics || [];
    $('#vres').innerHTML = `<div class="notice ${d.some(x => x.severity === 'error') ? '' : 'info'}">${d.length ? d.length + ' finding(s)' : 'No findings. The file passes the LM-63 / EULUMDAT checks.'}</div>` + (d.length ?
      '<div class="tablewrap"><table><tr><th>Severity</th><th>Code</th><th>Field</th><th>Line</th><th>Message</th></tr>' + d.map(x => `<tr><td><span class="tag ${x.severity === 'error' ? 'bad' : x.severity === 'info' ? 'ok' : ''}">${x.severity}</span></td><td class="mono">${esc(x.code)}</td><td>${esc(x.field || '')}</td><td class="num">${x.range ? x.range.line + 1 : ''}</td><td>${esc(x.message)}</td></tr>`).join('') + '</table></div>' : '') +
      '<p class="muted" style="margin-top:10px">These cover common LM-63 rules; they are not a certification.</p>';
  }
  $('#strict').addEventListener('change', () => st && validate());

  function convert() {
    const to = st.fmt === 'ies' ? 'ldt' : 'ies', base = st.name.replace(/\.[^.]+$/, '');
    $('#convbox').innerHTML = `<div class="panel"><h3>${fmt(st.fmt)} → ${fmt(to)}</h3><p class="muted" style="margin:6px 0 14px">Photometric data is carried over; catalog fields are mapped where the target format has a place for them.</p>
      <button class="btn dark" id="cv">Convert and download .${to}</button> <button class="btn" id="cr">Download original</button><div id="cw" style="margin-top:12px"></div></div>`;
    $('#cr').onclick = () => LX.download(st.name, st.text);
    $('#cv').onclick = () => {
      try {
        const r = to === 'ldt' ? T.serializeLDT(st.doc) : T.serializeIES(st.doc.profile);
        LX.download(base + '.' + to, r.value);
        $('#cw').innerHTML = (r.warnings || []).length ? (r.warnings).map(w => `<div class="notice warn">${esc(w.message || w)}</div>`).join('') : '<span class="muted">Converted with no warnings.</span>';
      } catch (e) { $('#cw').innerHTML = `<div class="notice">${esc(e.message)}</div>`; }
    };
  }

  function source() {
    try {
      const lines = st.text.split(/\r?\n/), r = T.describePhotometrySource(st.text, st.fmt);
      $('#srcfields').innerHTML = '<table><tr><th>Line</th><th>Field</th><th>Value</th><th>Meaning</th></tr>' + r.fields.slice(0, 400).map(f => `<tr><td class="num">${f.line + 1}</td><td>${esc(f.name)}</td><td class="mono">${esc((lines[f.line] || '').slice(f.start, f.end).slice(0, 40))}</td><td>${esc(f.description)}</td></tr>`).join('') + '</table>' + (r.fields.length > 400 ? `<p class="muted" style="padding:10px">Showing 400 of ${r.fields.length} fields.</p>` : '');
    } catch (e) { $('#srcfields').innerHTML = `<p style="padding:14px" class="muted">${esc(e.message)}</p>`; }
  }

  LX.drop($('#drop'), $('#file'), async fs => { if (fs[0]) load(fs[0].name, await LX.readFile(fs[0])); });
  $('#sample').onclick = () => load('sample-downlight.ies', SAMPLE_IES);
})();
