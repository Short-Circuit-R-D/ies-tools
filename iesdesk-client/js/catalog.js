/* Endpoint catalogue taken from https://iesdesk.com/docs/api (contract may change before public launch). */
(function () {
  const u = { n: 'unit', t: 'select', l: 'Unit', o: ['', 'm', 'ft'] };
  const one = (id, label, path, note) => ({ id, label, method: 'POST', path, files: 'file', fields: [], note });
  window.CATALOG = [
    { id: 'account', label: 'Account (test token)', method: 'GET', path: '/account', fields: [], files: null, note: 'Shows file limits and the daily one-file call count.' },
    one('bug', 'BUG rating (one file)', '/bug-rating', 'B-U-G rating with zone lumens. IES or LDT up to 5 MB.'),
    one('ulor', 'ULOR (one file)', '/ulor', 'ULOR, ULR, DLOR and LOR in percent.'),
    one('ugr', 'UGR table (one file)', '/ugr', '19 standard rooms, crosswise and endwise, CIE 117 / CIE 190.'),
    one('view', 'View summary (one file)', '/ies/view', 'Flux, power, efficacy, peak, light-emitting area, symmetry, beam angles.'),
    { id: 'wall', label: 'Wall wash', method: 'POST', path: '/wall-wash', files: 'file', note: 'Direct light of a ceiling luminaire or row on a wall.', fields: [u,
      { n: 'height', t: 'number', l: 'Ceiling height' }, { n: 'distance', t: 'number', l: 'Distance to wall' }, { n: 'count', t: 'number', l: 'Count (1–20)' }, { n: 'spacing', t: 'number', l: 'Spacing' }] },
    { id: 'scene', label: 'Lighting scene', method: 'POST', path: '/lighting-scenes/{scene}', files: 'file', note: 'Direct light in a room, street, corridor, etc. Unset fields take page defaults.', fields: [
      { n: 'scene', t: 'select', l: 'Scene', skip: 1, o: ['room', 'open-area', 'street', 'bollards', 'room/search', 'corridor', 'wall', 'stairs', 'accent'] }, u,
      { n: 'standard', t: 'select', l: 'Standard', o: ['', 'en', 'ies'] }, { n: 'height', t: 'number', l: 'Height' }, { n: 'width', t: 'number', l: 'Width' }, { n: 'length', t: 'number', l: 'Length' },
      { n: 'spacing', t: 'number', l: 'Spacing' }, { n: 'direction', t: 'select', l: 'Direction °', o: ['', '0', '90', '180', '270'] }, { n: 'maintenance_factor', t: 'number', l: 'Maintenance factor' },
      { n: 'reflectance_ceiling', t: 'number', l: 'Reflectance ceiling %' }, { n: 'reflectance_walls', t: 'number', l: 'Reflectance walls %' }, { n: 'reflectance_floor', t: 'number', l: 'Reflectance floor %' }] },
    { id: 'compare', label: 'Compare 2–3 files', method: 'POST', path: '/compare', files: 'files[]', multi: 1, fields: [u], note: 'Column 1 is the reference.' },
    { id: 'bugjob', label: 'BUG rating bulk job', method: 'POST', path: '/bug_rating_jobs', files: 'files[]', multi: 1, job: 1, fields: [], note: 'Creates a job, then polls it every 5 s and offers the CSV.' },
    { id: 'ulorjob', label: 'ULOR bulk job', method: 'POST', path: '/ulor_jobs', files: 'files[]', multi: 1, job: 1, fields: [], note: 'Same flow as the BUG job.' },
    { id: 'reportjob', label: 'Report sheets job (PDF zip)', method: 'POST', path: '/report_jobs', files: 'files[]', multi: 1, job: 1, note: 'sheet_type is required.', fields: [
      { n: 'sheet_type', t: 'select', l: 'Sheet type', o: ['area', 'flood', 'indoor'] }, { n: 'units', t: 'select', l: 'Units', o: ['', 'metric', 'imperial'] }, { n: 'height', t: 'number', l: 'Mounting height' }, { n: 'notify', t: 'select', l: 'Email when done', o: ['', 'true'] }] },
    { id: 'raw', label: 'Raw request (Edit, Diagrams, Generate…)', raw: 1, fields: [], note: 'Any path of the docs, for example /diagram_jobs/42 or PATCH /batches/101/metadata.' }
  ];
})();
