/* Floor plan engine: normalise, build walls, validate. Units: millimetres, origin top-left, y down. */
(function (g) {
  const E = g.Engine = {};
  const snap = (v, s = 10) => Math.round(+v / s) * s;
  const T_EXT = 250, T_INT = 100;

  E.normalise = function (p) {
    const q = JSON.parse(JSON.stringify(p));
    q.title = q.title || 'Floor plan';
    q.rooms = (q.rooms || []).map((r, i) => ({ id: r.id || 'r' + (i + 1), name: r.name || 'Room', x: snap(r.x, 50), y: snap(r.y, 50), w: snap(r.w, 50), h: snap(r.h, 50) }));
    q.width = snap(q.width || Math.max(0, ...q.rooms.map(r => r.x + r.w)), 50);
    q.height = snap(q.height || Math.max(0, ...q.rooms.map(r => r.y + r.h)), 50);
    q.doors = (q.doors || []).map(d => ({ room: d.room, side: String(d.side || 'S').toUpperCase(), at: snap(d.at), w: snap(d.w || 900), hinge: d.hinge === 'right' ? 'right' : 'left', swing: d.swing === 'out' ? 'out' : 'in' }));
    q.windows = (q.windows || []).map(d => ({ room: d.room, side: String(d.side || 'N').toUpperCase(), at: snap(d.at), w: snap(d.w || 1200) }));
    q.furniture = (q.furniture || []).map(f => ({ room: f.room, type: f.type || 'item', label: f.label || f.type || '', x: snap(f.x), y: snap(f.y), w: snap(f.w), h: snap(f.h) }));
    return q;
  };

  const room = (p, id) => p.rooms.find(r => r.id === id);
  // opening → line description {o:'h'|'v', c, a, b}
  E.openingLine = function (p, op) {
    const r = room(p, op.room); if (!r) return null;
    const s = op.side;
    if (s === 'N') return { o: 'h', c: r.y, a: r.x + op.at, b: r.x + op.at + op.w };
    if (s === 'S') return { o: 'h', c: r.y + r.h, a: r.x + op.at, b: r.x + op.at + op.w };
    if (s === 'W') return { o: 'v', c: r.x, a: r.y + op.at, b: r.y + op.at + op.w };
    if (s === 'E') return { o: 'v', c: r.x + r.w, a: r.y + op.at, b: r.y + op.at + op.w };
    return null;
  };

  // unique wall sub-segments with the rooms that claim them
  E.walls = function (p) {
    const lines = {};
    p.rooms.forEach(r => {
      [['h', r.y, r.x, r.x + r.w], ['h', r.y + r.h, r.x, r.x + r.w], ['v', r.x, r.y, r.y + r.h], ['v', r.x + r.w, r.y, r.y + r.h]]
        .forEach(([o, c, a, b]) => (lines[o + c] = lines[o + c] || { o, c, iv: [] }).iv.push({ a, b, id: r.id }));
    });
    const out = [];
    Object.values(lines).forEach(L => {
      const pts = [...new Set(L.iv.flatMap(i => [i.a, i.b]))].sort((x, y) => x - y);
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1], rooms = L.iv.filter(i => i.a <= a && i.b >= b).map(i => i.id);
        if (rooms.length) out.push({ o: L.o, c: L.c, a, b, rooms, ext: rooms.length === 1 });
      }
    });
    return out;
  };
  E.thick = w => w.ext ? T_EXT : T_INT;

  // wall pieces after cutting openings; each piece has rect {x,y,w,h}
  E.wallRects = function (p) {
    const cuts = [...p.doors, ...p.windows].map(o => E.openingLine(p, o)).filter(Boolean), rects = [];
    E.walls(p).forEach(w => {
      const t = E.thick(w), ops = cuts.filter(c => c.o === w.o && c.c === w.c && c.b > w.a && c.a < w.b).sort((x, y) => x.a - y.a);
      let pos = w.a; const pieces = [];
      ops.forEach(c => { if (c.a > pos) pieces.push([pos, Math.min(c.a, w.b), pos === w.a, false]); pos = Math.max(pos, c.b); });
      if (pos < w.b) pieces.push([pos, w.b, pos === w.a, true]);
      else if (pieces.length) pieces[pieces.length - 1][3] = false;
      ops.length || pieces.push([w.a, w.b, true, true]);
      pieces.forEach(([a, b, s, e]) => {
        const A = a - (s ? t / 2 : 0), B = b + (e ? t / 2 : 0);
        rects.push(w.o === 'h' ? { x: A, y: w.c - t / 2, w: B - A, h: t } : { x: w.c - t / 2, y: A, w: t, h: B - A });
      });
    });
    return rects;
  };

  // door geometry: hinge H, closed leaf end Ec, open leaf end Oo, swing bounding box
  E.doorGeom = function (p, d) {
    const L = E.openingLine(p, d); if (!L) return null;
    const into = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[d.side], sg = d.swing === 'out' ? -1 : 1;
    const t = L.o === 'h' ? [1, 0] : [0, 1], w = L.b - L.a;
    const pt = k => L.o === 'h' ? [k, L.c] : [L.c, k];
    const hk = d.hinge === 'left' ? L.a : L.b, ek = d.hinge === 'left' ? L.b : L.a;
    const H = pt(hk), Ec = pt(ek), Oo = [H[0] + into[0] * sg * w, H[1] + into[1] * sg * w];
    const xs = [H[0], Ec[0], Oo[0], Ec[0] + into[0] * sg * w], ys = [H[1], Ec[1], Oo[1], Ec[1] + into[1] * sg * w];
    return { H, Ec, Oo, w, line: L, box: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } };
  };

  const inter = (a, b, tol = 0) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > tol && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > tol;
  const ctr = r => [r.x + r.w / 2, r.y + r.h / 2];

  E.validate = function (p) {
    const issues = [], add = (sev, msg, at) => issues.push({ sev, msg, x: at[0], y: at[1], n: issues.length + 1 });
    const walls = E.walls(p);
    p.rooms.forEach((r, i) => {
      if (r.x < 0 || r.y < 0 || r.x + r.w > p.width || r.y + r.h > p.height) add('error', `${r.name} lies outside the ${p.width / 1000} × ${p.height / 1000} m footprint.`, ctr(r));
      if (r.w < 1200 || r.h < 1200) add('warn', `${r.name} is narrower than 1.2 m.`, ctr(r));
      p.rooms.slice(i + 1).forEach(s => { if (inter(r, s, 1)) add('error', `${r.name} overlaps ${s.name}.`, ctr(r)); });
    });
    const covered = p.rooms.reduce((a, r) => a + r.w * r.h, 0) / (p.width * p.height || 1);
    if (covered < .9) add('warn', `Rooms fill only ${Math.round(covered * 100)} % of the footprint (gaps or circulation space).`, [p.width / 2, p.height / 2]);

    const links = [], used = [];
    const check = (op, kind) => {
      const r = room(p, op.room), L = E.openingLine(p, op);
      if (!r || !L) { add('error', `${kind} refers to an unknown room or side.`, [0, 0]); return null; }
      const at = L.o === 'h' ? [(L.a + L.b) / 2, L.c] : [L.c, (L.a + L.b) / 2];
      const segs = walls.filter(w => w.o === L.o && w.c === L.c && w.b > L.a && w.a < L.b);
      const cov = segs.reduce((s, w) => s + Math.min(w.b, L.b) - Math.max(w.a, L.a), 0);
      if (cov < L.b - L.a - 1) { add('error', `${kind} in ${r.name} (${op.side}) is not on a continuous wall.`, at); return null; }
      if (op.at < 100 || op.at + op.w > (L.o === 'h' ? r.w : r.h) - 100) add('error', `${kind} in ${r.name} is too close to a corner.`, at);
      used.forEach(u => { if (u.o === L.o && u.c === L.c && u.b > L.a && u.a < L.b) add('error', `Two openings overlap on the ${r.name} ${op.side} wall.`, at); });
      used.push(L);
      return { r, L, at, segs };
    };
    p.doors.forEach(d => {
      const k = check(d, 'Door'); if (!k) return;
      if (d.w < 700) add('error', `Door in ${k.r.name} is only ${d.w} mm wide (min 700).`, k.at);
      const other = k.segs.length && k.segs[0].rooms.find(id => id !== d.room);
      links.push([d.room, k.segs.every(s => s.ext) ? 'out' : (other || 'out')]);
      const G = E.doorGeom(p, d);
      p.furniture.forEach(f => { if (G && inter(G.box, f, 20)) add('error', `${f.label || f.type} blocks the swing of the door in ${k.r.name}.`, ctr(f)); });
    });
    p.windows.forEach(w => { const k = check(w, 'Window'); if (k && !k.segs.every(s => s.ext)) add('warn', `Window in ${k.r.name} sits on an interior wall.`, k.at); });

    if (!links.some(l => l[1] === 'out')) add('error', 'No entrance: no door opens to the outside.', [p.width / 2, p.height]);
    const seen = new Set(['out']); let grow = true;
    while (grow) { grow = false; links.forEach(([a, b]) => { if (seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grow = true; } }); }
    p.rooms.forEach(r => { if (!seen.has(r.id)) add('error', `${r.name} cannot be reached through doors from the entrance.`, ctr(r)); });

    p.furniture.forEach((f, i) => {
      const r = room(p, f.room);
      if (!r) { add('error', `${f.label || f.type} has an unknown room.`, [f.x, f.y]); return; }
      if (f.x < r.x + 100 || f.y < r.y + 100 || f.x + f.w > r.x + r.w - 100 || f.y + f.h > r.y + r.h - 100) add('error', `${f.label || f.type} does not fit inside ${r.name}.`, ctr(f));
      p.furniture.slice(i + 1).forEach(s => { if (inter(f, s, 20)) add('error', `${f.label || f.type} overlaps ${s.label || s.type}.`, ctr(f)); });
    });
    return issues;
  };
})(window);
