/* LuxScale tools: shared helpers (header, toast, download, proxy, tabs, drop zone). */
(function (g) {
  const LX = (g.LX = g.LX || {});
  LX.LOGO = 'https://studio.lxscale.com/icons/lxscale%20icon.svg';
  LX.DEFAULT_PROXY = 'https://shortcircuit.company/corsproxy/?url=';
  LX.TOOLS = [['ies-library', 'IES Library'], ['photometric-explorer', 'Photometric API'], ['ies-studio', 'IES Studio'], ['iesdesk-client', 'IESDesk'], ['floorplan-ai', 'Floor Plan AI'], ['spd-analyzer', 'SPD Analyzer'], ['design-guides', 'Design Guides']];
  LX.$ = (s, r = document) => r.querySelector(s);
  LX.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  LX.esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  LX.num = (n, d = 1) => (n == null || isNaN(n)) ? '–' : Number(n).toLocaleString('en', { maximumFractionDigits: d });
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  LX.store = store;
  LX.header = function (title, base = '../') {
    const nav = LX.TOOLS.map(([d, n]) => `<a href="${base}${d}/">${n}</a>`).join('');
    const el = LX.$('#lx-header'); if (!el) return;
    el.innerHTML = `<div class="wrap"><div class="lx-header"><div class="bar"><a href="${base}"><img src="${LX.LOGO}" alt="LuxScale"></a><span class="sep"></span><span class="title">${LX.esc(title)}</span><nav>${nav}</nav></div></div><div class="lx-rule"></div></div>`;
  };
  LX.footer = () => { const el = LX.$('#lx-footer'); if (el) el.innerHTML = '<div class="wrap lx-footer">LuxScale tools · Short Circuit R&amp;D · Results are estimates; check against your design software before use.</div>'; };
  let toastEl;
  LX.toast = (msg, ms = 2200) => {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'lx-toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(LX._t); LX._t = setTimeout(() => toastEl.classList.remove('on'), ms);
  };
  LX.download = (name, data, type = 'text/plain') => {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  LX.proxy = {
    get: () => { const v = store.get('lx.proxy'); return v == null ? LX.DEFAULT_PROXY : v; },
    set: v => store.set('lx.proxy', v),
    wrap(url) { const p = this.get(); return p ? p + encodeURIComponent(url) : url; }
  };
  LX.tabs = function (root, onChange) {
    const btns = LX.$$('.tab', root), panels = LX.$$('[data-panel]', root);
    const show = id => { btns.forEach(b => b.classList.toggle('on', b.dataset.tab === id)); panels.forEach(p => p.classList.toggle('hide', p.dataset.panel !== id)); onChange && onChange(id); };
    btns.forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
    if (btns[0]) show(btns[0].dataset.tab);
    return show;
  };
  LX.readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(f); });
  LX.drop = function (zone, input, cb) {
    zone.addEventListener('click', () => input.click());
    ['dragover', 'dragenter'].forEach(e => zone.addEventListener(e, ev => { ev.preventDefault(); zone.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(e => zone.addEventListener(e, ev => { ev.preventDefault(); zone.classList.remove('over'); }));
    zone.addEventListener('drop', ev => cb([...ev.dataTransfer.files]));
    input.addEventListener('change', () => { cb([...input.files]); input.value = ''; });
  };
})(window);
