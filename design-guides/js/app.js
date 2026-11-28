(function () {
  const $ = LX.$, esc = LX.esc;
  LX.header('Design Guides'); LX.footer(); LX.tabs($('#app'));
  const load = (k, d) => { try { return JSON.parse(LX.store.get(k)) || d; } catch (e) { return d; } };
  let saved = load('lx.dg.saved', {}), status = load('lx.dg.status', {}), sw = '', topic = '';
  const key = g => g.url.split('/').filter(Boolean).pop();

  const chips = (id, items, cur, ds) => { $(id).innerHTML = ['All', ...items].map(x => `<button class="f ${(x === 'All' ? '' : x) === cur ? 'on' : ''}" data-${ds}="${x === 'All' ? '' : esc(x)}">${esc(x)}</button>`).join(''); };
  function cards() {
    const q = $('#q').value.toLowerCase(), only = $('#onlysaved').checked;
    const list = GUIDES.filter(g => (!sw || g.sw === sw) && (!topic || g.tags.includes(topic)) && (!only || saved[key(g)]) && (!q || (g.title + g.note + g.tags.join(' ') + g.idea).toLowerCase().includes(q)));
    chips('#swf', [...new Set(GUIDES.map(g => g.sw))], sw, 'sw'); chips('#topf', [...new Set(GUIDES.flatMap(g => g.tags))].sort(), topic, 'tp');
    $('#cards').innerHTML = list.map(g => `<div class="card g ${saved[key(g)] ? 'read' : ''}"><div class="meta"><span class="tag">${esc(g.sw)}</span><label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" data-s="${key(g)}" ${saved[key(g)] ? 'checked' : ''}> Done reading</label></div>
      <h3>${esc(g.title)}</h3><p>${esc(g.note)}</p><div>${g.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}<a class="tag" href="${g.url}" target="_blank" rel="noopener">Read original ↗</a></div></div>`).join('') || '<p class="muted">Nothing matches.</p>';
  }
  $('#q').addEventListener('input', cards); $('#onlysaved').addEventListener('change', cards);
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-sw]'), b = e.target.closest('[data-tp]');
    if (a) { sw = a.dataset.sw; cards(); } if (b) { topic = b.dataset.tp; cards(); }
  });
  $('#cards').addEventListener('change', e => { const k = e.target.dataset.s; if (!k) return; saved[k] = e.target.checked; LX.store.set('lx.dg.saved', JSON.stringify(saved)); cards(); });

  const ST = ['Not started', 'Planned', 'In progress', 'Done'];
  $('#ideas').innerHTML = '<tr><th>Idea for LuxScale</th><th>From guide</th><th>Status</th></tr>' + GUIDES.map(g => `<tr><td>${esc(g.idea)}</td><td><a href="${g.url}" target="_blank" rel="noopener">${esc(g.title)}</a></td><td><select class="st" data-i="${key(g)}">${ST.map(s => `<option ${((status[key(g)] || ST[0]) === s) ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`).join('');
  $('#ideas').addEventListener('change', e => { const k = e.target.dataset.i; if (k) { status[k] = e.target.value; LX.store.set('lx.dg.status', JSON.stringify(status)); } });

  // Quick Calc (lumen method)
  const F = [['len', 'Room length (m)', 8], ['wid', 'Room width (m)', 6], ['lux', 'Target average (lx)', 500], ['lm', 'Lumens per luminaire', 3600], ['uf', 'Utilisation factor', 0.6], ['mf', 'Maintenance factor', 0.8], ['w', 'Watts per luminaire', 36]];
  $('#cin').innerHTML = F.map(([id, l, v]) => `<div><label>${l}</label><input id="c_${id}" type="number" step="any" value="${v}"></div>`).join('');
  function calc() {
    const v = Object.fromEntries(F.map(([id]) => [id, +$('#c_' + id).value]));
    if (!(v.len > 0 && v.wid > 0 && v.lm > 0 && v.uf > 0 && v.mf > 0 && v.lux > 0)) { $('#cout').innerHTML = '<p class="muted">Enter positive values.</p>'; return; }
    const A = v.len * v.wid, need = v.lux * A / (v.lm * v.uf * v.mf), cols = Math.max(1, Math.round(Math.sqrt(Math.ceil(need) * v.len / v.wid))), rows = Math.max(1, Math.ceil(Math.ceil(need) / cols)), n = rows * cols;
    const E = n * v.lm * v.uf * v.mf / A, sx = v.len / cols, sy = v.wid / rows, S = 300, k = Math.min((S - 20) / v.len, 200 / v.wid);
    let dots = `<rect x="10" y="10" width="${v.len * k}" height="${v.wid * k}" fill="none" stroke="#131d20"/>`;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dots += `<circle cx="${10 + (c + .5) * sx * k}" cy="${10 + (r + .5) * sy * k}" r="4"/>`;
    $('#cout').innerHTML = `<div class="stats"><div class="stat focus"><span>Luminaires</span><b>${n}</b><small>${cols} × ${rows} grid (exact need ${need.toFixed(1)})</small></div><div class="stat"><span>Average achieved</span><b>${LX.num(E, 0)} lx</b></div><div class="stat"><span>Spacing</span><b>${sx.toFixed(2)} × ${sy.toFixed(2)} m</b><small>to wall ${(sx / 2).toFixed(2)} / ${(sy / 2).toFixed(2)} m</small></div><div class="stat"><span>Power density</span><b>${LX.num(n * v.w / A, 1)} W/m²</b></div></div>
      <svg class="dots" viewBox="0 0 ${S} ${v.wid * k + 20}" style="width:100%;margin-top:14px">${dots}</svg><p class="muted">Uniformity and glare are not checked. Take the utilisation factor from the luminaire's data for your room index.</p>`;
  }
  $('#cin').addEventListener('input', calc);
  cards(); calc();
})();
