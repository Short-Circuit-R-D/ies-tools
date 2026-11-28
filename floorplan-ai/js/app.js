(function () {
  const $ = LX.$, esc = LX.esc;
  LX.header('Floor Plan AI'); LX.footer();
  const show = LX.tabs(document.body);
  const MODELS = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-4.1', gemini: 'gemini-2.5-flash', openrouter: 'openrouter/free' };
  let plan = null, issues = [], history = [];

  $('#prov').value = LX.store.get('lx.fp.prov') || 'anthropic';
  $('#model').value = LX.store.get('lx.fp.model.' + $('#prov').value) || MODELS[$('#prov').value];
  const saved = LX.store.get('lx.fp.key'); if (saved) { $('#key').value = saved; $('#remember').checked = true; }
  $('#prov').onchange = () => { LX.store.set('lx.fp.prov', $('#prov').value); $('#model').value = LX.store.get('lx.fp.model.' + $('#prov').value) || MODELS[$('#prov').value]; };
  $('#model').onchange = () => LX.store.set('lx.fp.model.' + $('#prov').value, $('#model').value.trim());
  $('#chips').innerHTML = PROMPTS.map((t, i) => `<button class="chip" data-i="${i}">${esc(t)}</button>`).join('');
  $('#chips').onclick = e => { const b = e.target.closest('.chip'); if (b) $('#prompt').value = PROMPTS[b.dataset.i]; };

  function draw(p) {
    plan = Engine.normalise(p); issues = Engine.validate(plan);
    paint();
    $('#json').value = JSON.stringify(plan, null, 1);
    const errs = issues.filter(i => i.sev === 'error').length;
    $('#issues').innerHTML = issues.length ? issues.map(i => `<div class="iss"><i class="${i.sev}">${i.n}</i><span>${esc(i.msg)}</span></div>`).join('') : '<span class="tag ok">No problems found</span><p class="muted" style="margin-top:6px">Rooms enclosed, doors reachable and fitting, no furniture clashes. Not a building-code check.</p>';
    return errs;
  }
  const paint = () => { if (plan) $('#sheet').innerHTML = Render.sheet(plan, issues, { marks: $('#marks').checked }); };
  $('#marks').onchange = paint;

  async function go() {
    const key = $('#key').value.trim(), text = $('#prompt').value.trim();
    if (!key) return LX.toast('Enter your API key'); if (!text) return LX.toast('Describe the plan');
    LX.store.set('lx.fp.key', $('#remember').checked ? key : '');
    const cfg = { provider: $('#prov').value, key, model: $('#model').value.trim() || MODELS[$('#prov').value] };
    $('#go').disabled = true; show('sheet');
    try {
      history.push({ role: 'user', content: text });
      let reply = await Ai.chat(cfg, history); history.push({ role: 'assistant', content: reply });
      let errs = draw(Ai.parse(reply));
      for (let round = 1; $('#auto').checked && errs && round <= 2; round++) {
        $('#msg').textContent = `Fixing ${errs} problem(s), round ${round}…`;
        history.push({ role: 'user', content: 'Validation found these issues. Return the complete corrected JSON:\n' + issues.filter(i => i.sev === 'error').map(i => '- ' + i.msg).join('\n') });
        reply = await Ai.chat(cfg, history); history.push({ role: 'assistant', content: reply });
        errs = draw(Ai.parse(reply));
      }
      $('#msg').textContent = errs ? `${errs} problem(s) remain, marked on the sheet. Ask for a change below.` : 'Done. Ask for changes in the box above, e.g. “make the bedroom 3.6 m wide”.';
      $('#plabel').textContent = 'Ask for a change'; $('#go').textContent = 'Apply change'; $('#prompt').value = '';
    } catch (e) {
      history.pop(); $('#msg').textContent = e.message;
    } finally { $('#go').disabled = false; }
  }
  $('#go').onclick = go;
  $('#test').onclick = async () => {
    const key = $('#key').value.trim(); if (!key) return LX.toast('Enter your API key');
    const prov = $('#prov').value; $('#test').disabled = true; $('#msg').textContent = 'Listing models…';
    try {
      const ids = await Ai.listModels({ provider: prov, key });
      const chat = prov === 'gemini' ? ids.filter(i => /^(gemini|gemma)/.test(i) && !/embedding|image|tts|live|aqa/.test(i)) : prov === 'openrouter' ? ids.filter(i => /:free$|^openrouter\/free$/.test(i)) : prov === 'openai' ? ids.filter(i => /^(gpt|o\d|chatgpt)/.test(i) && !/audio|realtime|transcribe|tts|image|search|embedding|moderation/.test(i)) : ids;
      $('#models').innerHTML = chat.map(i => `<option value="${esc(i)}">`).join('');
      $('#msg').textContent = 'Key works: ' + ids.length + ' models visible. Chat models: ' + chat.join(', ') + '. (Pick one in the Model box. This test does not check credit or rate limits.)';
    } catch (e) { $('#msg').textContent = e.message; }
    finally { $('#test').disabled = false; }
  };
  $('#reset').onclick = () => { history = []; plan = null; issues = []; $('#plabel').textContent = 'Describe the plan'; $('#go').textContent = 'Draw plan'; $('#msg').textContent = ''; $('#sheet').innerHTML = ''; $('#issues').textContent = 'Draw or load a plan.'; };
  $('#ex').onclick = () => { draw(EXAMPLE_PLAN); history = [{ role: 'user', content: 'Draw the example studio apartment.' }, { role: 'assistant', content: JSON.stringify(EXAMPLE_PLAN) }]; $('#plabel').textContent = 'Ask for a change'; $('#go').textContent = 'Apply change'; show('sheet'); };
  $('#redraw').onclick = () => { try { draw(JSON.parse($('#json').value)); show('sheet'); } catch (e) { LX.toast('JSON error: ' + e.message, 3500); } };

  function png() {
    const svg = Render.sheet(plan, issues, { marks: $('#marks').checked }), img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = 2970; c.height = 2100; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => LX.download(base() + '.png', b)); };
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  }
  const base = () => (plan.title || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (!plan) return LX.toast('Nothing to export yet');
    const k = b.dataset.x;
    if (k === 'dxf') LX.download(base() + '.dxf', Dxf.write(plan, Engine.wallRects(plan)), 'application/dxf');
    if (k === 'svg') LX.download(base() + '.svg', Render.sheet(plan, issues, { marks: $('#marks').checked }), 'image/svg+xml');
    if (k === 'json') LX.download(base() + '.json', JSON.stringify(plan, null, 1), 'application/json');
    if (k === 'png') png();
    if (k === 'print') { show('sheet'); setTimeout(() => window.print(), 100); }
  });
})();
