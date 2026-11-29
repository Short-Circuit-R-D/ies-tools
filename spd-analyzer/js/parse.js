/* Reads spectroradiometer files: TM-27 SPDX (XML) and tolerant delimited text. Returns { names, cols:[[ [wl,v] ... ]], meta }. */
(function (g) {
  const num = (t, comma) => { t = String(t).trim().replace(/^"|"$/g, ''); if (comma) t = t.replace(',', '.'); return t !== '' && /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t) ? parseFloat(t) : NaN; };

  function spdx(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('The XML could not be read.');
    const pts = [...doc.getElementsByTagName('SpectralData')].map(e => [parseFloat(e.getAttribute('wavelength')), parseFloat(e.textContent)]).filter(p => isFinite(p[0]) && isFinite(p[1]));
    if (pts.length < 2) throw new Error('No SpectralData rows found in this SPDX file.');
    const tag = n => { const e = doc.getElementsByTagName(n)[0]; return e ? e.textContent.trim() : ''; };
    return { names: ['SPDX'], cols: [pts], meta: [tag('Manufacturer'), tag('CatalogNumber'), tag('Description')].filter(Boolean).join(', ') };
  }

  function table(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    for (const d of ['\t', ';', ',', ' ']) {
      const split = l => (d === ' ' ? l.split(/\s+/) : l.split(d)).map(s => s.trim());
      const comma = d !== ',';
      const rows = [], head = []; let lastText = null;
      for (const l of lines) {
        const t = split(l), n = t.map(x => num(x, comma));
        if (n.length >= 2 && isFinite(n[0]) && isFinite(n[1]) && n[0] >= 150 && n[0] <= 3000) rows.push(n); else if (!rows.length) lastText = t;
      }
      if (rows.length < 10) continue;
      const k = Math.max(...rows.map(r => r.length)) - 1, cols = [], names = [];
      for (let c = 1; c <= k; c++) {
        const pts = rows.filter(r => isFinite(r[c])).map(r => [r[0], r[c]]);
        if (pts.length >= 10) { cols.push(pts); const nm = lastText && lastText[c] && isNaN(num(lastText[c], comma)) ? lastText[c] : ''; names.push(nm || 'Column ' + c); }
      }
      if (cols.length) return { names, cols, meta: '' };
    }
    throw new Error('Could not find wavelength and value columns. Expect at least 10 rows with the wavelength (nm) first.');
  }

  g.SpdParse = { read: text => (/^\s*<\?xml|<IESTM2714|<SpectralData/i.test(text.slice(0, 2000)) || /<SpectralData/i.test(text)) ? spdx(text) : table(text) };
})(window);
