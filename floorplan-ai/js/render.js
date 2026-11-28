/* SVG renderer: A3 sheet (420 × 297 mm) with plan, dimensions, title block, north arrow and scale bar. */
(function (g) {
  const esc = LX.esc, INK = '#131d20', TEAL = '#4c7480', SAND = '#f5f1ef', RED = '#c91d26';
  const SCALES = [20, 25, 50, 75, 100, 150, 200, 250, 500];
  g.Render = {
    pickScale(p) { return SCALES.find(s => (p.width + 2000) / s <= 370 && (p.height + 2000) / s <= 205) || 500; },

    sheet(p, issues = [], o = {}) {
      const s = o.scale || this.pickScale(p), k = s, f = n => +n.toFixed(1);
      const px = 25 + (370 - (p.width + 2000) / s) / 2 + 1200 / s, py = 25 + (205 - (p.height + 2000) / s) / 2 + 1200 / s;
      let d = '';
      const txt = (x, y, str, size, a = 'middle', w = 400, extra = '') => `<text x="${f(x)}" y="${f(y)}" font-size="${f(size * k)}" font-weight="${w}" text-anchor="${a}" fill="${INK}" ${extra}>${esc(str)}</text>`;

      p.rooms.forEach(r => d += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${SAND}"/>`);
      d += Engine.wallRects(p).map(r => `<rect x="${f(r.x)}" y="${f(r.y)}" width="${f(r.w)}" height="${f(r.h)}" fill="${INK}"/>`).join('');

      p.windows.forEach(w => {
        const L = Engine.openingLine(p, w); if (!L) return;
        const t = Engine.walls(p).find(x => x.o === L.o && x.c === L.c && x.b > L.a && x.a < L.b), th = t ? Engine.thick(t) : 250, sw = .13 * k;
        if (L.o === 'h') d += `<rect x="${L.a}" y="${L.c - th / 2}" width="${L.b - L.a}" height="${th}" fill="#fff" stroke="${INK}" stroke-width="${sw}"/><line x1="${L.a}" x2="${L.b}" y1="${L.c}" y2="${L.c}" stroke="${INK}" stroke-width="${sw}"/>`;
        else d += `<rect x="${L.c - th / 2}" y="${L.a}" width="${th}" height="${L.b - L.a}" fill="#fff" stroke="${INK}" stroke-width="${sw}"/><line y1="${L.a}" y2="${L.b}" x1="${L.c}" x2="${L.c}" stroke="${INK}" stroke-width="${sw}"/>`;
      });
      p.doors.forEach(dr => {
        const G = Engine.doorGeom(p, dr); if (!G) return;
        const cross = (G.Ec[0] - G.H[0]) * (G.Oo[1] - G.H[1]) - (G.Ec[1] - G.H[1]) * (G.Oo[0] - G.H[0]);
        d += `<line x1="${G.H[0]}" y1="${G.H[1]}" x2="${G.Oo[0]}" y2="${G.Oo[1]}" stroke="${INK}" stroke-width="${.35 * k}"/>` +
          `<path d="M${G.Ec[0]} ${G.Ec[1]} A${G.w} ${G.w} 0 0 ${cross > 0 ? 1 : 0} ${G.Oo[0]} ${G.Oo[1]}" fill="none" stroke="${INK}" stroke-width="${.18 * k}"/>`;
      });
      p.furniture.forEach(m => {
        const fs = 1.8, long = m.label.length * fs * .55 * k, rot = m.w < long && m.h > m.w;
        d += `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="#fff" stroke="${TEAL}" stroke-width="${.18 * k}"/>`;
        if (m.label) { const cx = m.x + m.w / 2, cy = m.y + m.h / 2; d += txt(cx, cy + .6 * k, m.label, fs, 'middle', 400, `fill-opacity=".85"${rot ? ` transform="rotate(-90 ${cx} ${cy})"` : ''}`); }
      });
      const blockers = [...p.furniture, ...p.doors.map(x => (Engine.doorGeom(p, x) || {}).box).filter(Boolean)];
      const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      p.rooms.forEach(r => {
        const bw = Math.max(r.name.length * 3 * .6, 12) * k, bh = 9 * k, m = 300;
        const cand = [[r.x + m, r.y + m], [r.x + m, r.y + r.h - m - bh], [r.x + r.w - m - bw, r.y + m], [r.x + r.w - m - bw, r.y + r.h - m - bh], [r.x + (r.w - bw) / 2, r.y + (r.h - bh) / 2]];
        let best = cand[0], low = Infinity;
        cand.forEach(c => { const sc = blockers.reduce((a, b) => a + hit({ x: c[0], y: c[1], w: bw, h: bh }, b), 0); if (sc < low) { low = sc; best = c; } });
        d += txt(best[0], best[1] + 3 * k, r.name, 3, 'start', 600) + txt(best[0], best[1] + 7 * k, (r.w * r.h / 1e6).toFixed(1) + ' m²', 2.4, 'start', 400);
      });

      // dimension chains (top and left) plus overall
      const dim = (hor, off, vals, label) => {
        const a = vals[0], b = vals[vals.length - 1], sw = .15 * k, tk = 1.2 * k;
        let q = hor ? `<line x1="${a}" x2="${b}" y1="${off}" y2="${off}" stroke="${INK}" stroke-width="${sw}"/>` : `<line y1="${a}" y2="${b}" x1="${off}" x2="${off}" stroke="${INK}" stroke-width="${sw}"/>`;
        vals.forEach(v => q += hor ? `<line x1="${v}" x2="${v}" y1="${off - 2 * k}" y2="${off + 2 * k}" stroke="${INK}" stroke-width="${sw}"/><line x1="${v - tk}" x2="${v + tk}" y1="${off + tk}" y2="${off - tk}" stroke="${INK}" stroke-width="${sw * 2}"/>`
          : `<line y1="${v}" y2="${v}" x1="${off - 2 * k}" x2="${off + 2 * k}" stroke="${INK}" stroke-width="${sw}"/><line y1="${v - tk}" y2="${v + tk}" x1="${off + tk}" x2="${off - tk}" stroke="${INK}" stroke-width="${sw * 2}"/>`);
        for (let i = 0; i < vals.length - 1; i++) {
          const m = (vals[i] + vals[i + 1]) / 2, len = vals[i + 1] - vals[i];
          q += hor ? txt(m, off - 1.2 * k, len, 2.2) : txt(off - 1.2 * k, m, len, 2.2, 'middle', 400, `transform="rotate(-90 ${off - 1.2 * k} ${m})"`);
        }
        return q;
      };
      const top = [...new Set([0, p.width, ...p.rooms.filter(r => r.y === 0).flatMap(r => [r.x, r.x + r.w])])].sort((x, y) => x - y);
      const left = [...new Set([0, p.height, ...p.rooms.filter(r => r.x === 0).flatMap(r => [r.y, r.y + r.h])])].sort((x, y) => x - y);
      d += dim(true, -700, top) + dim(true, -1300, [0, p.width]) + dim(false, -700, left) + dim(false, -1300, [0, p.height]);

      if (o.marks !== false) issues.forEach(i => {
        d += `<circle cx="${f(i.x)}" cy="${f(i.y)}" r="${2.6 * k}" fill="${i.sev === 'error' ? RED : '#f47937'}"/>` + txt(i.x, i.y + .9 * k, i.n, 2.6, 'middle', 600, 'fill="#fff"');
      });

      // sheet furniture (paper mm)
      const barX = 30, barY = 246, m = 1000 / s;
      let sh = `<rect width="420" height="297" fill="#fff"/><rect x="10" y="10" width="400" height="277" fill="none" stroke="${INK}" stroke-width=".5"/>`;
      sh += `<g transform="translate(${f(px)} ${f(py)}) scale(${1 / s})" font-family="IBM Plex Sans,Arial,sans-serif">${d}</g>`;
      for (let i = 0; i < 4; i++) sh += `<rect x="${f(barX + i * m)}" y="${barY}" width="${f(m)}" height="2" fill="${i % 2 ? '#fff' : INK}" stroke="${INK}" stroke-width=".2"/><text x="${f(barX + i * m)}" y="${barY + 6}" font-size="2.4" text-anchor="middle">${i}</text>`;
      sh += `<text x="${f(barX + 4 * m)}" y="${barY + 6}" font-size="2.4" text-anchor="middle">4 m</text>`;
      sh += `<g transform="translate(392 32)"><circle r="7" fill="none" stroke="${INK}" stroke-width=".3"/><path d="M0 -6 L2.6 3 L0 1.2 L-2.6 3 Z" fill="${INK}"/><text y="-9" font-size="3" text-anchor="middle" font-weight="600">N</text></g>`;
      sh += `<g font-family="IBM Plex Sans,Arial,sans-serif"><rect x="255" y="247" width="150" height="35" fill="none" stroke="${INK}" stroke-width=".4"/><line x1="255" x2="405" y1="262" y2="262" stroke="${INK}" stroke-width=".25"/>` +
        `<text x="259" y="257" font-size="5" font-weight="600">${esc(p.title)}</text><text x="259" y="268" font-size="2.8">Scale 1:${s} · Sheet A3 · Units mm</text><text x="259" y="273.5" font-size="2.8">${p.width / 1000} × ${p.height / 1000} m · ${p.rooms.length} rooms · ${(p.rooms.reduce((a, r) => a + r.w * r.h, 0) / 1e6).toFixed(1)} m² net</text><text x="259" y="279" font-size="2.4" fill="${TEAL}">LuxScale · Floor Plan AI · starting layout, not checked against building codes</text></g>`;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" width="1587" height="1123">${sh}</svg>`;
    }
  };
})(window);
