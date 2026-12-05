<?php
// Free face-only try-on: the customer's face is swapped onto the model in the product photo
// via a public Hugging Face Space (default: tonyassi/face-swap, Gradio 6, endpoint /swap_faces).
// NOTE: InsightFace/inswapper models are research / non-commercial. Free shared quota can run out.
require __DIR__ . '/config.php';
header('Content-Type: application/json');
session_start();
set_time_limit(150);

function fail(int $code, string $msg) { http_response_code($code); echo json_encode(['error' => $msg]); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST only');

$cfg = @include __DIR__ . '/secrets.php';
$space = rtrim($cfg['swap_space'] ?? 'https://tonyassi-face-swap.hf.space', '/');
$api = $space . '/gradio_api';
$hdr = !empty($cfg['hf_token']) ? ['Authorization: Bearer ' . $cfg['hf_token']] : [];
$limit = (int)($cfg['tryon_limit_per_session'] ?? 8);
if (($_SESSION['swaps'] ?? 0) >= $limit) fail(429, 'Try-on limit reached for this session. Please try again later.');

$in = json_decode(file_get_contents('php://input'), true) ?: [];
if (!preg_match('#^data:image/jpeg;base64,([A-Za-z0-9+/=]+)$#', $in['face'] ?? '', $m) || strlen($in['face']) > 4_000_000) fail(422, 'Invalid face photo.');
$faceBytes = base64_decode($m[1], true);
if ($faceBytes === false) fail(422, 'Invalid face photo.');

$st = db()->prepare('SELECT * FROM products WHERE id = ?');
$st->execute([(int)($in['id'] ?? 0)]);
$p = $st->fetch();
if (!$p) fail(404, 'Unknown product.');
$img = ($p['img'] && strpos($p['img'], '..') === false && is_file(__DIR__ . '/' . $p['img'])) ? __DIR__ . '/' . $p['img'] : '';
if (!$img) fail(422, 'This product has no photo.');

function http(string $url, array $opt = []): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, $opt + [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 120, CURLOPT_FOLLOWLOCATION => true]);
    $body = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
    return [$body, $code, $err];
}
function upload(string $api, array $hdr, string $path, string $name): string {
    [$b, $c, $e] = http($api . '/upload', [CURLOPT_POST => true, CURLOPT_HTTPHEADER => $hdr,
        CURLOPT_POSTFIELDS => ['files' => new CURLFile($path, 'image/jpeg', $name)]]);
    $j = json_decode((string)$b, true);
    if ($c !== 200 || empty($j[0])) fail(502, 'The try-on service is unavailable right now (' . $c . ' ' . $e . ').');
    return $j[0];
}
$tmp = tempnam(sys_get_temp_dir(), 'vf'); file_put_contents($tmp, $faceBytes);
$fPath = upload($api, $hdr, $tmp, 'face.jpg'); @unlink($tmp);
$tPath = upload($api, $hdr, $img, 'target.jpg');

$fd = fn($path) => ['path' => $path, 'meta' => ['_type' => 'gradio.FileData']];
[$b, $c, $e] = http($api . '/call/swap_faces', [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode(['data' => [$fd($fPath), $fd($tPath)]]),
    CURLOPT_HTTPHEADER => array_merge($hdr, ['Content-Type: application/json'])]);
$event = json_decode((string)$b, true)['event_id'] ?? null;
if ($c !== 200 || !$event) fail(502, 'The try-on service refused the request (' . $c . ').');

[$stream, $c, $e] = http($api . '/call/swap_faces/' . $event, [CURLOPT_HTTPHEADER => $hdr]);
if ($stream === false) fail(504, 'Try-on timed out. Please try again.');
if (!preg_match('/event: complete\s+data: (\[.*\])/s', $stream, $mm)) {
    $quota = stripos($stream, 'quota') !== false || stripos($stream, 'GPU') !== false;
    fail(503, $quota ? 'The free AI quota is used up right now. Please try again later.'
                     : 'No clear face was found. Use a bright, front-facing photo of your face. (Some product photos hide the model\'s face.)');
}
$out = json_decode($mm[1], true);
$url = $out[0]['url'] ?? null;
if (!$url || strpos($url, $space) !== 0) fail(502, 'Unexpected result from the try-on service.');
[$png, $c, $e] = http($url, [CURLOPT_HTTPHEADER => $hdr]);
if ($c !== 200 || !$png) fail(502, 'Could not fetch the generated image.');
$_SESSION['swaps'] = ($_SESSION['swaps'] ?? 0) + 1;
echo json_encode(['image' => 'data:image/png;base64,' . base64_encode($png), 'left' => max(0, $limit - $_SESSION['swaps'])]);
