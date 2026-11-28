(function () {
  const $ = LX.$, esc = LX.esc;
  LX.header('IESDesk Client'); LX.footer();
  $('#proxy').value = LX.proxy.get();
  $('#proxy').addEventListener('change', e => LX.proxy.set(e.target.value.trim()));
  let files = [], timer = null;

  $('#ep').innerHTML = CATALOG.map(c => `<option value="${c.id}">${esc(c.label)}</option>`).join('');
  const cur = () => CATALOG.find(c => c.id === $('#ep').value);

  function render() {
    const c = cur();
    $('#note').textContent = c.note || '';
    $('#fields').innerHTML = (c.fields || []).map(f => `<div><label>${esc(f.l)}</label>` + (f.t === 'select'
      ? `<select data-f="${f.n}">${f.o.map(o => `<option value="${o}">${o || '(default)'}</option>`).join('')}</select>`
      : `<input data-f="${f.n}" type="number" step="any" placeholder="default">`) + '</div>').join('');
    $('#rawbox').classList.toggle('hide', !c.raw);
    $('#filebox').classList.toggle('hide', !(c.files || c.raw));
    if (!c.multi && files.length > 1) files = files.slice(0, 1);
    count();
  }
  const count = () => $('#fcount').textContent = files.length ? files.map(f => f.name).join(', ') : 'none selected';
  $('#ep').addEventListener('change', render);
  LX.drop($('#drop'), $('#file'), fs => { files = cur().multi || cur().raw ? files.concat(fs) : fs.slice(0, 1); count(); });
  $('#clear').onclick = () => { files = []; count(); };

  function request() {
    const c = cur();
    if (c.raw) {
      const mode = $('#rmode').value, body = $('#rbody').value.trim(), r = { method: $('#rmethod').value, path: $('#rpath').value.trim(), files, fileField: $('#rfield').value };
      if (mode === 'json' && body) r.json = JSON.parse(body);
      if (mode === 'form' && body) r.form = Object.fromEntries(body.split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
      return r;
    }
    const form = {}; let path = c.path;
    $('#fields').querySelectorAll('[data-f]').forEach(el => {
      const f = c.fields.find(x => x.n === el.dataset.f);
      if (f.skip) { path = path.replace('{' + f.n + '}', el.value); } else if (el.value !== '') form[f.n] = el.value;
    });
    return { method: c.method, path, form, files: c.files ? files : [], fileField: c.files };
  }

  function colour(json) {
    return esc(json).replace(/("(?:[^"\\]|\\.)*")(\s*:)?|\b(-?\d+\.?\d*)\b/g, (m, s, k, n) => k ? `<span class="k">${s}</span>${k}` : s ? `<span class="s">${s}</span>` : `<span class="n">${n}</span>`);
  }

  function show(r, label) {
    $('#status').innerHTML = `<b class="${r.ok ? 'ok' : 'bad'}">HTTP ${r.status}</b> · ${r.ms} ms · ${esc(label || '')}` + (r.data && r.data.error ? `<div class="notice" style="margin-bottom:0">${esc(r.data.error.code || '')} ${esc(r.data.error.message || r.data.error)}</div>` : '');
    const out = $('#out'); out.classList.remove('hide');
    out.innerHTML = colour(r.data ? JSON.stringify(r.data, null, 2) : r.text.slice(0, 6000));
    const d = r.data, rows = d && Array.isArray(d.files) && d.files.length && typeof d.files[0] === 'object' ? d.files : null;
    if (rows) {
      const cols = [...new Set(rows.flatMap(x => Object.keys(x)))].filter(k => typeof rows[0][k] !== 'object');
      $('#rows').innerHTML = '<div class="tablewrap"><table><tr>' + cols.map(k => `<th>${esc(k)}</th>`).join('') + '</tr>' + rows.map(x => '<tr>' + cols.map(k => `<td>${esc(x[k] ?? '')}</td>`).join('') + '</tr>').join('') + '</table></div>';
    } else $('#rows').innerHTML = '';
    const links = d ? ['csv_url', 'zip_url', 'problems_url'].filter(k => d[k]) : [];
    $('#dl').innerHTML = links.map(k => `<a href="#" class="tag" data-dl="${esc(d[k])}" data-n="${k.replace('_url', '')}-${d.id || 'result'}.${k === 'zip_url' ? 'zip' : 'csv'}">Download ${k.replace('_url', '').toUpperCase()} ↓</a>`).join('');
  }
  $('#dl').addEventListener('click', async e => {
    const a = e.target.closest('[data-dl]'); if (!a) return; e.preventDefault();
    try { await Api.download(a.dataset.dl, a.dataset.n); } catch (err) { LX.toast('Download failed: ' + err.message, 4000); }
  });

  async function send() {
    clearTimeout(timer);
    let req, c = cur();
    try { req = request(); } catch (e) { LX.toast('Check the request: ' + e.message, 3500); return; }
    if (!req.path) { LX.toast('Enter a path'); return; }
    if (c.files && !files.length && !c.raw) { LX.toast('Add a file first'); return; }
    $('#status').textContent = 'Sending…'; $('#send').disabled = true;
    try {
      const r = await Api.call(req); show(r, `${req.method} ${req.path}`);
      if (c.job && r.ok && r.data && r.data.url) poll(r.data.url);
    } catch (e) {
      $('#status').innerHTML = `<b class="bad">Network error</b> · ${esc(e.message)}<div class="notice">Usually CORS or a wrong proxy address. Open the proxy URL in a browser tab to check it answers.</div>`;
    } finally { $('#send').disabled = false; }
  }
  function poll(url) {
    timer = setTimeout(async () => {
      try {
        const r = await Api.call({ path: url }); show(r, 'polling ' + url);
        if (r.data && !['completed', 'failed'].includes(r.data.state)) poll(url);
      } catch (e) { LX.toast('Polling stopped: ' + e.message, 4000); }
    }, 5000);
  }
  $('#send').onclick = send;
  $('#test').onclick = () => { $('#ep').value = 'account'; render(); send(); };
  $('#curl').onclick = async () => {
    try { await navigator.clipboard.writeText(Api.curl(request())); LX.toast('curl copied'); } catch (e) { LX.toast('Could not build curl: ' + e.message, 3500); }
  };
  render();
})();
