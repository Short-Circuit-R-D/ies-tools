(function () {
  const $ = LX.$, esc = LX.esc;
  LX.header('Design Guides'); LX.footer();
  const load = (k, d) => { try { return JSON.parse(LX.store.get(k)) || d; } catch (e) { return d; } };
  let saved = load('lx.dg.saved', {}), status = load('lx.dg.status', {}), sw = '', topic = '';
  const key = g => g.url.split('/').filter(Boolean).pop();

  const chips = (id, items, cur, ds) => { $(id).innerHTML = ['All', ...items].map(x => `<button class="f ${(x === 'All' ? '' : x) === cur ? 'on' : ''}" data-${ds}="${x === 'All' ? '' : esc(x)}">${esc(x)}</button>`).join(''); };
  function cards() {
    const q = $('#q').value.toLowerCase(), only = $('#onlysaved').checked;
    const list = GUIDES.filter(g => (!sw || g.sw === sw) && (!topic || g.tags.includes(topic)) && (!only || saved[key(g)]) && (!q || (g.title + g.note + g.tags.join(' ')).toLowerCase().includes(q)));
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

  cards();
})();
