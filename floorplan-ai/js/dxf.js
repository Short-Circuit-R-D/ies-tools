/* Minimal ASCII DXF (AC1009 / R12) writer. Layers follow the US National CAD Standard names. */
(function (g) {
  const LAYERS = { 'A-WALL': 7, 'A-DOOR': 1, 'A-GLAZ': 5, 'A-FURN': 3, 'A-AREA': 8, 'A-AREA-IDEN': 7, 'A-ANNO-DIMS': 2, 'A-ANNO-TTLB': 7 };
  g.Dxf = {
    write(p, rects) {
      const H = p.height + 0, o = [];
      const w = (c, v) => o.push(String(c), String(v));
      const Y = y => +(H - y).toFixed(1);
      const line = (l, x1, y1, x2, y2) => { w(0, 'LINE'); w(8, l); w(10, x1); w(20, Y(y1)); w(30, 0); w(11, x2); w(21, Y(y2)); w(31, 0); };
      const poly = (l, pts) => { w(0, 'POLYLINE'); w(8, l); w(66, 1); w(70, 1); pts.forEach(([x, y]) => { w(0, 'VERTEX'); w(8, l); w(10, x); w(20, Y(y)); w(30, 0); }); w(0, 'SEQEND'); w(8, l); };
      const text = (l, x, y, h, s) => { w(0, 'TEXT'); w(8, l); w(10, x); w(20, Y(y)); w(30, 0); w(40, h); w(1, s); };
      const rect = (l, r) => poly(l, [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]]);

      w(0, 'SECTION'); w(2, 'HEADER'); w(9, '$ACADVER'); w(1, 'AC1009'); w(9, '$INSUNITS'); w(70, 4); w(0, 'ENDSEC');
      w(0, 'SECTION'); w(2, 'TABLES'); w(0, 'TABLE'); w(2, 'LAYER'); w(70, Object.keys(LAYERS).length);
      Object.entries(LAYERS).forEach(([n, c]) => { w(0, 'LAYER'); w(2, n); w(70, 0); w(62, c); w(6, 'CONTINUOUS'); });
      w(0, 'ENDTAB'); w(0, 'ENDSEC');
      w(0, 'SECTION'); w(2, 'ENTITIES');
      rects.forEach(r => rect('A-WALL', r));
      p.rooms.forEach(r => {
        rect('A-AREA', r);
        text('A-AREA-IDEN', r.x + r.w / 2 - 400, r.y + r.h / 2, 150, `${r.name}  ${(r.w * r.h / 1e6).toFixed(1)} m2`);
      });
      p.doors.forEach(d => {
        const k = Engine.doorGeom(p, d); if (!k) return;
        line('A-DOOR', k.H[0], k.H[1], k.Oo[0], k.Oo[1]);
        const a1 = Math.atan2(-(k.Ec[1] - k.H[1]), k.Ec[0] - k.H[0]) * 180 / Math.PI, a2 = Math.atan2(-(k.Oo[1] - k.H[1]), k.Oo[0] - k.H[0]) * 180 / Math.PI;
        const m = v => ((v % 360) + 360) % 360, ccw = Math.round(m(a2 - a1)) === 90;
        w(0, 'ARC'); w(8, 'A-DOOR'); w(10, k.H[0]); w(20, Y(k.H[1])); w(30, 0); w(40, k.w); w(50, +m(ccw ? a1 : a2).toFixed(2)); w(51, +m(ccw ? a2 : a1).toFixed(2));
      });
      p.windows.forEach(x => {
        const L = Engine.openingLine(p, x); if (!L) return;
        const t = 125, mid = L.c;
        if (L.o === 'h') { line('A-GLAZ', L.a, mid - t, L.b, mid - t); line('A-GLAZ', L.a, mid, L.b, mid); line('A-GLAZ', L.a, mid + t, L.b, mid + t); }
        else { line('A-GLAZ', mid - t, L.a, mid - t, L.b); line('A-GLAZ', mid, L.a, mid, L.b); line('A-GLAZ', mid + t, L.a, mid + t, L.b); }
      });
      p.furniture.forEach(f => { rect('A-FURN', f); text('A-FURN', f.x + 40, f.y + f.h / 2, 90, f.label || f.type); });
      text('A-ANNO-TTLB', 0, p.height + 600, 200, `${p.title}  ${p.width} x ${p.height} mm  (LuxScale Floor Plan AI)`);
      w(0, 'ENDSEC'); w(0, 'EOF');
      return o.join('\n');
    }
  };
})(window);
