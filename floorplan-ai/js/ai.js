/* Calls Anthropic or OpenAI straight from the browser with the user's own key. */
(function (g) {
  const SYSTEM = `You are a floor plan drafter. Reply with ONE JSON object and nothing else (no prose, no code fences).
Units are millimetres. Origin is the top-left corner of the footprint, x to the right, y downward. Every coordinate is a multiple of 50.
Schema:
{"title":str,"width":int,"height":int,
 "rooms":[{"id":str,"name":str,"x":int,"y":int,"w":int,"h":int}],
 "doors":[{"room":id,"side":"N|S|E|W","at":int,"w":int,"hinge":"left|right","swing":"in|out"}],
 "windows":[{"room":id,"side":"N|S|E|W","at":int,"w":int}],
 "furniture":[{"room":id,"type":str,"label":str,"x":int,"y":int,"w":int,"h":int}]}
Rules:
1. Rooms are axis-aligned rectangles that tile the footprint. Neighbouring rooms share wall lines exactly. No overlaps. Rooms at least 1200 mm wide.
2. A door sits on one side of the room named in "room". "at" is the distance from the start of that side (left end for N and S, top end for W and E) to the start of the opening; "w" is the opening width (800 to 1000). Keep 100 mm or more from corners. A door between two rooms goes on a wall they share. "swing":"in" opens into the named room, "out" into the neighbour or outdoors.
3. Every room must be reachable through doors from at least one door on an exterior wall (the entrance).
4. Windows only on exterior walls, same "side" and "at" rules.
5. Furniture uses absolute x, y (top-left) and w, h in plan millimetres, axis-aligned (swap w and h to rotate). Keep 100 mm or more from wall lines, no overlaps, and keep the square (door width × door width) in front of each door clear.
6. Use typical sizes: double bed 1600 × 2000, sofa 2000 × 900, wardrobe 600 deep, WC 400 × 700, kitchen counter 600 deep, dining chair 450.
When asked to change an existing plan, return the complete updated JSON. When given a list of validation issues, fix them and return the complete corrected JSON.`;

  const fail = (r, j, cfg) => {
    if (Array.isArray(j)) j = j[0] || {};
    const m = String((j.error && j.error.message) || r.status), c = (j.error && (j.error.code || j.error.type)) || '';
    if (/credit|quota|billing/i.test(m + c)) throw new Error('Your ' + 'provider account has no credit left. Add credit in its billing page, or switch provider above. (Load example works without a key.)');
    if (r.status === 429) throw new Error('Provider answered 429 (' + (c || 'rate limit') + '): ' + m.slice(0, 220) + ' Your key is valid. This means no credit or a rate limit. Check billing and limits on the provider page, wait a minute, or try gpt-4o-mini.');
    if (r.status === 401 || r.status === 400 && /api key/i.test(JSON.stringify(j))) throw new Error('The API key was rejected. Check that it belongs to the selected provider.');
    if (r.status === 404 || /model/i.test(m)) throw new Error('404/model problem for "' + (cfg && cfg.model) + '" on ' + (cfg && cfg.provider) + ': ' + m.slice(0, 200) + ' Pick another model from the list (Test key / list models) and try again.');
    throw new Error(m.slice(0, 200));
  };
  const BASES = { openai: 'https://api.openai.com/v1', gemini: 'https://generativelanguage.googleapis.com/v1beta/openai', openrouter: 'https://openrouter.ai/api/v1' };
  async function chat(cfg, messages) {
    if (cfg.provider === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: cfg.model, max_tokens: 8000, system: SYSTEM, messages })
      });
      const j = await r.json().catch(() => ({})); if (!r.ok) fail(r, j, cfg);
      return j.content.filter(b => b.type === 'text').map(b => b.text).join('');
    }
    const base = BASES[cfg.provider] || BASES.openai;
    const body = { model: cfg.model, messages: [{ role: 'system', content: SYSTEM }, ...messages] };
    if (cfg.provider === 'openai') body.response_format = { type: 'json_object' };
    const r = await fetch(base + '/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({})); if (!r.ok) fail(r, j, cfg);
    return j.choices[0].message.content;
  }

  async function listModels(cfg) {
    const anth = cfg.provider === 'anthropic';
    const r = await fetch(anth ? 'https://api.anthropic.com/v1/models?limit=100' : (BASES[cfg.provider] || BASES.openai) + '/models', {
      headers: anth ? { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } : { Authorization: 'Bearer ' + cfg.key }
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 400 && /api key/i.test(JSON.stringify(j))) throw new Error('Key rejected (401). It is wrong, revoked, or belongs to the other provider.');
    if (!r.ok) throw new Error('Provider answered ' + r.status + ': ' + String((j.error && j.error.message) || '').slice(0, 200));
    return (j.data || []).map(m => String(m.id).replace(/^models\//, '')).sort();
  }

  g.Ai = {
    chat, listModels,
    parse(text) {
      const a = text.indexOf('{'), b = text.lastIndexOf('}');
      if (a < 0 || b < a) throw new Error('The model did not return JSON.');
      return JSON.parse(text.slice(a, b + 1));
    }
  };
})(window);
