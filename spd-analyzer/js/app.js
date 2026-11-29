(function () {
  const $ = LX.$, esc = LX.esc, f = (n, d) => LX.num(n, d);
  LX.header('SPD Analyzer'); LX.footer();
  const show = LX.tabs(document.body);
  const NAMES = ['Light greyish red', 'Dark greyish yellow', 'Strong yellow green', 'Moderate yellowish green', 'Light bluish green', 'Light blue', 'Light violet', 'Light reddish purple', 'Strong red', 'Strong yellow', 'Strong green', 'Strong blue', 'Light yellowish pink (skin)', 'Moderate olive green (leaf)'];
  const SAMPLES = {
    d65: ['Daylight D65', () => Spd.gen.d65()],
    a: ['Illuminant A (blackbody 2856 K)', () => Spd.gen.blackbody(2856)],
    bb4000: ['Blackbody 4000 K', () => Spd.gen.blackbody(4000)],
    led4000: ['LED model, about 4000 K', () => Spd.gen.led(450, 555, 1.1)],
    led2700: ['LED model, about 2700 K', () => Spd.gen.led(450, 575, 2.75)]
  };
  let file = null, cur = null; // file: parsed input, cur: last analysis

  const stat = (l, v, s, cls) => `<div class="stat ${cls || ''}"><span>${l}</span><b>${v}</b><small>${s || '&nbsp;'}</small></div>`;

  function run() {
    if (!file) return;
    const ci = +($('#col').value || 0), pts = file.cols[ci];
    try { cur = Spd.analyze(pts, { lux: +$('#lux').value, absolute: $('#abs').checked }); }
    catch (e) { return fail(e.message); }
    render(file.names[ci]);
  }
  function fail(msg) { $('#main').classList.add('hide'); $('#empty').classList.remove('hide'); $('#empty').className = 'notice warn'; $('#empty').textContent = msg; }

  function render(colName) {
    const r = cur, m = r.alpha.mel;
    $('#empty').classList.add('hide'); $('#main').classList.remove('hide');
    $('#name').textContent = file.title + (file.names.length > 1 ? ' · ' + colName : '');
    $('#sub').textContent = [file.meta, f(r.range[0], 0) + ' to ' + f(r.range[1], 0) + ' nm measured', r.absolute ? 'illuminance from the absolute spectrum' : 'illuminance entered by you'].filter(Boolean).join(', ');
    $('#warn').innerHTML = r.warn.map(w => `<div class="notice warn">${esc(w)}</div>`).join('');
    $('#stats').innerHTML = stat('Melanopic EDI', f(r.melEDI, 0) + ' lx', 'at ' + f(r.lux, 0) + ' lx photopic', 'focus') + stat('Melanopic DER', f(r.melDER, 3), 'D65 = 1.000') +
      stat('CCT', f(r.cct, 0) + ' K', 'Duv ' + (r.duv >= 0 ? '+' : '−') + Math.abs(r.duv).toFixed(4)) + stat('CRI Ra', f(r.cri.ra, 1), 'R9 ' + f(r.cri.r[8], 0), r.cri.valid ? '' : 'warnc') +
      stat('Chromaticity', r.x.toFixed(4) + ', ' + r.y.toFixed(4), 'u′v′ ' + r.up.toFixed(4) + ', ' + r.vp.toFixed(4));
    drawChart();
    $('#well').innerHTML = `<table><thead><tr><th>Tier</th><th class="num">Target (lx mel-EDI)</th><th>Result</th><th class="num">Photopic lx needed</th></tr></thead><tbody>` +
      [['Tier 1', 136], ['Tier 2', 250]].map(([n, t]) => `<tr><td>${n}</td><td class="num">${t}</td><td><span class="tag ${r.melEDI >= t ? 'ok' : 'bad'}">${r.melEDI >= t ? 'Meets' : 'Below'} at ${f(r.lux, 0)} lx</span></td><td class="num">${f(t / r.melDER, 0)}</td></tr>`).join('') + '</tbody></table>';
    $('#atable').innerHTML = `<table><thead><tr><th>Photoreceptor</th><th class="num">ELR (mW/lm)</th><th class="num">DER</th><th class="num">α-opic EDI (lx)</th><th class="num">ELR of D65</th></tr></thead><tbody>` +
      Spd.ALPHA.map(([k]) => { const a = r.alpha[k]; return `<tr><td>${a.name}</td><td class="num">${f(a.elr, 3)}</td><td class="num">${f(a.der, 3)}</td><td class="num">${f(a.der * r.lux, 1)}</td><td class="num">${f(a.elrD65, 3)}</td></tr>`; }).join('') + '</tbody></table>';
    $('#crstats').innerHTML = stat('Ra (R1 to R8)', f(r.cri.ra, 1), r.cri.ref + ' reference') + stat('R9 strong red', f(r.cri.r[8], 0), '') + stat('R12 strong blue', f(r.cri.r[11], 0), '') + stat('R13 skin', f(r.cri.r[12], 0), '');
    $('#crtable').innerHTML = `<table><thead><tr><th></th><th>Test color</th><th class="num">Value</th><th></th></tr></thead><tbody>` + r.cri.r.map((v, i) => `<tr><td>R${i + 1}</td><td>${NAMES[i]}</td><td class="num">${f(v, 1)}</td><td><span class="bar"><i class="${v < 80 ? 'low' : ''}" style="width:${Math.max(0, Math.min(100, v))}%"></i></span></td></tr>`).join('') + '</tbody></table>';
    $('#dtable').innerHTML = `<table><thead><tr><th class="num">Wavelength (nm)</th><th class="num">Relative power</th><th class="num">Melanopic weight</th></tr></thead><tbody>` + LX.cieData.wl.map((w, i) => `<tr><td class="num">${w}</td><td class="num">${(r.s[i] / Math.max(...r.s)).toFixed(4)}</td><td class="num">${LX.cieData.s026.mel[i].toFixed(4)}</td></tr>`).join('') + '</tbody></table>';
  }
  const drawChart = () => { if (cur) $('#chart').innerHTML = SpdChart(cur.s, { mel: $('#showmel').checked }); };

  function load(parsed, title) {
    file = { names: parsed.names, cols: parsed.cols, meta: parsed.meta || '', title };
    $('#col').innerHTML = parsed.names.map((n, i) => `<option value="${i}">${esc(n)}</option>`).join('');
    $('#colbox').classList.toggle('hide', parsed.names.length < 2);
    $('#empty').className = 'notice info'; run(); show('sum');
  }
  async function openFile(fs) {
    const fl = fs[0]; if (!fl) return;
    try { load(SpdParse.read(await LX.readFile(fl)), fl.name); $('#sample').value = ''; }
    catch (e) { fail(e.message); }
  }
  LX.drop($('#drop'), $('#file'), openFile);
  $('#sample').onchange = () => { const s = SAMPLES[$('#sample').value]; if (!s) return; $('#abs').checked = false; load({ names: ['Sample'], cols: [s[1]()], meta: 'Built-in sample' }, s[0]); };
  ['#lux', '#abs', '#col'].forEach(s => $(s).addEventListener('change', run));
  $('#lux').addEventListener('input', () => { if (+$('#lux').value > 0) run(); });
  $('#showmel').onchange = drawChart;
  $('#dljson').onclick = () => { if (!cur) return; const { s, ...o } = cur; LX.download('spd-results.json', JSON.stringify({ source: file.title, ...o, spectrum5nm: LX.cieData.wl.map((w, i) => [w, s[i]]) }, null, 1), 'application/json'); };
  $('#dlcsv').onclick = () => { if (!cur) return; LX.download('spd-5nm.csv', 'wavelength_nm,relative_power\n' + LX.cieData.wl.map((w, i) => w + ',' + cur.s[i]).join('\n'), 'text/csv'); };
  const q = new URLSearchParams(location.search).get('sample'); if (q && SAMPLES[q]) { $('#sample').value = q; $('#sample').onchange(); }
})();
