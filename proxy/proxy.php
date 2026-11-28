<?php
/**
 * LuxScale CORS proxy (v3): IES Library, Photometric Editor and IESDesk.
 * Usage:  https://YOUR-DOMAIN/corsproxy/?url=<urlencoded https URL>
 * https only, host + origin allow-lists, size and redirect limits.
 * Forwards method (GET/POST/PATCH), Accept, Content-Type and Authorization (only to allow-listed hosts).
 * A redirect to a non-allowed host (e.g. a signed download link) comes back as JSON {"redirect": url}
 * plus header X-SC-Redirect, so the page can open it directly.
 * Apache tip if Authorization is missing: add to .htaccess
 *   RewriteEngine On
 *   RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]
 */
$ALLOWED_HOSTS   = ['ieslibrary.com', 'www.ieslibrary.com', 'api.photometriceditor.com', 'iesdesk.com'];
$ALLOWED_ORIGINS = ['https://short-circuit-r-d.github.io', 'https://shortcircuit.company',
                    'http://localhost:8000', 'http://127.0.0.1:8000'];
$MAX_BYTES = 25 * 1024 * 1024; $MAX_REDIRECTS = 3; $TIMEOUT = 60;

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $ALLOWED_ORIGINS, true)) { header('Access-Control-Allow-Origin: ' . $origin); header('Vary: Origin'); }
header('Access-Control-Allow-Methods: GET, POST, PATCH, OPTIONS');
header('Access-Control-Allow-Headers: Accept, Content-Type, Authorization');
header('Access-Control-Expose-Headers: Content-Disposition, Content-Type, X-SC-Redirect');

function fail($code, $msg) { http_response_code($code); header('Content-Type: application/json'); echo json_encode(['error' => $msg]); exit; }
function allowed($url, $hosts) {
    $p = parse_url($url);
    return $p && ($p['scheme'] ?? '') === 'https' && in_array(strtolower($p['host'] ?? ''), $hosts, true)
        && !isset($p['user']) && !isset($p['port']);
}
function req_header($name) {
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (!empty($_SERVER[$key])) return $_SERVER[$key];
    if (function_exists('getallheaders')) foreach (getallheaders() as $k => $v) if (strcasecmp($k, $name) === 0) return $v;
    return '';
}

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'OPTIONS') { http_response_code(204); exit; }
if (!in_array($method, ['GET', 'POST', 'PATCH'], true)) fail(405, 'GET, POST or PATCH only');
if ($origin !== '' && !in_array($origin, $ALLOWED_ORIGINS, true)) fail(403, 'origin not allowed');
$url = $_GET['url'] ?? '';
if ($url === '') fail(400, 'missing url parameter');

$reqBody = null; $reqType = '';
if ($method !== 'GET') {
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > $MAX_BYTES) fail(413, 'request too large');
    $reqBody = file_get_contents('php://input');
    $reqType = $_SERVER['CONTENT_TYPE'] ?? 'application/octet-stream';
}
$auth = req_header('Authorization');
$accept = req_header('Accept') ?: '*/*';

for ($hop = 0; $hop <= $MAX_REDIRECTS; $hop++) {
    if (!allowed($url, $ALLOWED_HOSTS)) fail(403, 'host not allowed');
    $body = ''; $ctype = ''; $cdisp = ''; $location = '';
    $headers = ['Accept: ' . $accept];
    if ($auth !== '') $headers[] = 'Authorization: ' . $auth;
    $ch = curl_init($url);
    $opts = [
        CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => $TIMEOUT, CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_USERAGENT => 'SC-LuxScale-Proxy/3.0', CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HEADERFUNCTION => function ($c, $h) use (&$ctype, &$cdisp, &$location) {
            if (stripos($h, 'content-type:') === 0)        $ctype = trim(substr($h, 13));
            if (stripos($h, 'content-disposition:') === 0) $cdisp = trim(substr($h, 20));
            if (stripos($h, 'location:') === 0)            $location = trim(substr($h, 9));
            return strlen($h);
        },
        CURLOPT_WRITEFUNCTION => function ($c, $d) use (&$body, $MAX_BYTES) { $body .= $d; return strlen($body) > $MAX_BYTES ? 0 : strlen($d); },
    ];
    if ($reqBody !== null) { $opts[CURLOPT_POSTFIELDS] = $reqBody; $headers[] = 'Content-Type: ' . $reqType; }
    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);
    $ok = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $err = curl_error($ch); curl_close($ch);
    if ($ok === false) fail(502, 'upstream error: ' . $err);

    if ($code >= 300 && $code < 400 && $location !== '') {
        $next = preg_match('#^https?://#i', $location) ? $location : 'https://' . parse_url($url, PHP_URL_HOST) . '/' . ltrim($location, '/');
        if (!allowed($next, $ALLOWED_HOSTS)) {
            header('X-SC-Redirect: ' . $next); header('Content-Type: application/json'); header('Cache-Control: no-store');
            echo json_encode(['redirect' => $next]); exit;
        }
        $url = $next;
        if ($code !== 307 && $code !== 308) $reqBody = null;
        continue;
    }
    http_response_code($code);
    header('Content-Type: ' . ($ctype !== '' ? $ctype : 'application/octet-stream'));
    if ($cdisp !== '') header('Content-Disposition: ' . $cdisp);
    header('Cache-Control: no-store');
    echo $body; exit;
}
fail(508, 'too many redirects');
