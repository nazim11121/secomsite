<?php
// Free AI try-on via the public Hugging Face Space "yisol/IDM-VTON" (full-body person photo + product photo).
// NOTE: IDM-VTON's licence is cc-by-nc-sa-4.0 (non-commercial). Free ZeroGPU quota is shared and can run out.
require __DIR__ . '/config.php';
header('Content-Type: application/json');
session_start();
set_time_limit(200);

function fail(int $code, string $msg) { http_response_code($code); echo json_encode(['error' => $msg]); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST only');

$cfg = @include __DIR__ . '/secrets.php';
$space = rtrim($cfg['hf_space'] ?? 'https://yisol-idm-vton.hf.space', '/');
$hdr = !empty($cfg['hf_token']) ? ['Authorization: Bearer ' . $cfg['hf_token']] : [];
$limit = (int)($cfg['tryon_limit_per_session'] ?? 8);
if (($_SESSION['hf_tryons'] ?? 0) >= $limit) fail(429, 'Try-on limit reached for this session. Please try again later.');

$in = json_decode(file_get_contents('php://input'), true) ?: [];
$person = $in['person'] ?? '';
if (!preg_match('#^data:image/jpeg;base64,([A-Za-z0-9+/=]+)$#', $person, $m) || strlen($person) > 4_000_000) fail(422, 'Invalid photo.');
$personBytes = base64_decode($m[1], true);
if ($personBytes === false) fail(422, 'Invalid photo.');

$st = db()->prepare('SELECT * FROM products WHERE id = ?');
$st->execute([(int)($in['id'] ?? 0)]);
$p = $st->fetch();
if (!$p) fail(404, 'Unknown product.');
$img = ($p['img'] && strpos($p['img'], '..') === false && is_file(__DIR__ . '/' . $p['img'])) ? __DIR__ . '/' . $p['img'] : '';
if (!$img) fail(422, 'This product has no photo.');

function http(string $url, array $opt = []): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, $opt + [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 170, CURLOPT_FOLLOWLOCATION => true]);
    $body = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
    return [$body, $code, $err];
}
function upload(string $space, array $hdr, string $path, string $mime, string $name): string {
    [$b, $c, $e] = http($space . '/upload', [CURLOPT_POST => true, CURLOPT_HTTPHEADER => $hdr,
        CURLOPT_POSTFIELDS => ['files' => new CURLFile($path, $mime, $name)]]);
    $j = json_decode((string)$b, true);
    if ($c !== 200 || empty($j[0])) fail(502, 'Try-on service is unavailable right now (upload ' . $c . ' ' . $e . ').');
    return $j[0];
}
$tmp = tempnam(sys_get_temp_dir(), 'vp'); file_put_contents($tmp, $personBytes);
$pPath = upload($space, $hdr, $tmp, 'image/jpeg', 'person.jpg'); @unlink($tmp);
$gPath = upload($space, $hdr, $img, 'image/jpeg', 'garment.jpg');

$fd = fn($path) => ['path' => $path, 'meta' => ['_type' => 'gradio.FileData']];
$payload = json_encode(['data' => [['background' => $fd($pPath), 'layers' => [], 'composite' => null], $fd($gPath), $p['name'], true, true, 30, 42]]);
[$b, $c, $e] = http($space . '/call/tryon', [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $payload, CURLOPT_HTTPHEADER => array_merge($hdr, ['Content-Type: application/json'])]);
$event = json_decode((string)$b, true)['event_id'] ?? null;
if ($c !== 200 || !$event) fail(502, 'Try-on service refused the request (' . $c . ').');

[$stream, $c, $e] = http($space . '/call/tryon/' . $event, [CURLOPT_HTTPHEADER => $hdr]);
if ($stream === false) fail(504, 'Try-on timed out. Please try again.');
if (!preg_match('/event: complete\s+data: (\[.*\])/s', $stream, $mm)) {
    $quota = stripos($stream, 'quota') !== false || stripos($stream, 'GPU') !== false;
    fail(503, $quota ? 'The free AI GPU quota is used up right now. Please try again later.' : 'The try-on service could not process this photo. Use a clear, standing, full-body photo.');
}
$out = json_decode($mm[1], true);
$url = $out[0]['url'] ?? null;
if (!$url || strpos($url, $space) !== 0) fail(502, 'Unexpected result from the try-on service.');
[$png, $c, $e] = http($url, [CURLOPT_HTTPHEADER => $hdr]);
if ($c !== 200 || !$png) fail(502, 'Could not fetch the generated image.');
$_SESSION['hf_tryons'] = ($_SESSION['hf_tryons'] ?? 0) + 1;
echo json_encode(['image' => 'data:image/png;base64,' . base64_encode($png), 'left' => max(0, $limit - $_SESSION['hf_tryons'])]);
