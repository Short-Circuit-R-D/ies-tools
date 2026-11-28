/* Thin IESDesk HTTP layer. All calls can go through the CORS proxy. */
window.Api = (function () {
  const cfg = () => ({ token: LX.$('#token').value.trim(), base: LX.$('#base').value.replace(/\/+$/, ''), proxy: LX.$('#proxy').value.trim() });
  const wrap = (u, proxy) => proxy ? proxy + encodeURIComponent(u) : u;

  function build(req) {
    const c = cfg(), headers = { Accept: 'application/json' };
    if (c.token) headers.Authorization = 'Bearer ' + c.token;
    const url = /^https?:/.test(req.path) ? req.path : c.base + req.path;
    const init = { method: req.method || 'GET', headers };
    if (req.json) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(req.json); }
    else if (req.form || (req.files && req.files.length)) {
      const fd = new FormData();
      Object.entries(req.form || {}).forEach(([k, v]) => fd.append(k, v));
      (req.files || []).forEach(f => fd.append(req.fileField || 'file', f, f.name));
      init.body = fd;
    }
    return { url, init, c };
  }

  async function call(req) {
    const { url, init, c } = build(req), t0 = performance.now();
    const res = await fetch(wrap(url, c.proxy), init);
    const ms = Math.round(performance.now() - t0), ct = res.headers.get('content-type') || '';
    let data = null, text = '';
    if (/json/.test(ct)) { text = await res.text(); try { data = JSON.parse(text); } catch (e) {} } else text = await res.text();
    return { status: res.status, ok: res.ok, ms, data, text, url };
  }

  async function download(url, name) {
    const { url: u, init, c } = build({ path: url });
    init.headers.Accept = '*/*';
    const res = await fetch(wrap(u, c.proxy), init), ct = res.headers.get('content-type') || '';
    if (/json/.test(ct)) { const j = await res.clone().json().catch(() => null); if (j && j.redirect) { window.open(j.redirect, '_blank'); return; } if (!res.ok) throw new Error(JSON.stringify(j)); }
    LX.download(name, await res.blob());
  }

  function curl(req) {
    const { url, init } = build(req), q = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
    let s = `curl -X ${init.method} ` + q(url) + ' \\\n  -H "Authorization: Bearer YOUR_TOKEN"';
    if (req.json) s += ` \\\n  -H "Content-Type: application/json" -d ${q(JSON.stringify(req.json))}`;
    Object.entries(req.form || {}).forEach(([k, v]) => s += ` \\\n  -F ${q(k + '=' + v)}`);
    (req.files || []).forEach(f => s += ` \\\n  -F ${q((req.fileField || 'file') + '=@' + f.name)}`);
    return s;
  }
  return { call, download, curl };
})();
