# LuxScale tools

```
index.html                hub
shared/                   lx-base.css, lx-common.js, ies-tools-core.min.js (MIT), data/cie-data.js (kept for the SPD Analyzer)
proxy/proxy.php           CORS proxy v3 (replaces the earlier one)
ies-library/              YOUR ORIGINAL IES Library Gallery (index.html, unchanged)
photometric-explorer/     YOUR ORIGINAL Photometric API Explorer (unchanged)
ies-studio/               IES / LDT viewer, metrics, charts, validation, conversion (@ies-tools/core)
iesdesk-client/           IESDesk API client (token, one-file calls, bulk jobs, raw requests)
floorplan-ai/             AI floor plan -> checked A3 sheet -> DXF / SVG / PNG / PDF (own Anthropic or OpenAI key)
spd-analyzer/             SPD analysis: mel-EDI/DER, CCT, Duv, CRI, alpha-opic (CIE S 026), CSV/TSV and TM-27 SPDX input
design-guides/            Lighting Analysts how-to index
```

## Deploy
1. Upload the folder to your GitHub Pages repo (or any static host). Open `index.html`.
2. Replace `proxy.php` on shortcircuit.company/corsproxy/ with `proxy/proxy.php`. It now allows iesdesk.com, forwards the Authorization header and PATCH, and returns signed download links as JSON `{redirect}`.
3. If Authorization never arrives (Apache + PHP-CGI), add to `.htaccess` next to the proxy:
   `RewriteEngine On` / `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]`
4. Test locally with `python3 -m http.server 8000` (localhost:8000 is in the proxy's origin list).

## Notes
- IESDesk needs Enterprise or the API pilot. The contract can change before its public launch.
- Floor Plan AI exports DXF, not DWG (DWG is proprietary). Default models are editable in the page.
- Design Guides notes are short summaries from each guide's teaser; always open the original.

shared/js/phot-view.js    photometry viewer used by the Photometric API demo gallery (beam/field angle drawing, all data, charts, table)
