<?php
// AI try-on proxy: face photo + product photo -> xAI image edit. The API key stays on the server.
require __DIR__ . '/config.php';
header('Content-Type: application/json');
session_start();

function fail(int $code, string $msg) { http_response_code($code); echo json_encode(['error' => $msg]); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST only');
$cfg = @include __DIR__ . '/secrets.php';
if (empty($cfg['xai_api_key'])) fail(503, 'AI try-on is not configured yet (missing API key on the server).');
$limit = (int)($cfg['tryon_limit_per_session'] ?? 8);
if (($_SESSION['tryons'] ?? 0) >= $limit) fail(429, 'Try-on limit reached for this session. Please try again later.');

$in = json_decode(file_get_contents('php://input'), true) ?: [];
$face = $in['face'] ?? '';
if (!preg_match('#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$#', $face) || strlen($face) > 4_000_000) fail(422, 'Invalid face image.');

$st = db()->prepare('SELECT * FROM products WHERE id = ?');
$st->execute([(int)($in['id'] ?? 0)]);
$p = $st->fetch();
if (!$p) fail(404, 'Unknown product.');

// the product photo comes from the DB (never from client input)
$img = ($p['img'] && strpos($p['img'], '..') === false && is_file(__DIR__ . '/' . $p['img'])) ? $p['img'] : '';
if (!$img) fail(422, 'This product has no photo yet, so it cannot be tried on.');
$mime = ['jpg' => 'jpeg', 'jpeg' => 'jpeg', 'png' => 'png', 'webp' => 'webp'][strtolower(pathinfo($img, PATHINFO_EXTENSION))];
$garment = 'data:image/' . $mime . ';base64,' . base64_encode(file_get_contents(__DIR__ . '/' . $img));

$gender = ['men' => 'man', 'women' => 'woman', 'kids' => 'child'][$p['gender']] ?? 'person';
$prompt = "Virtual try-on: Put the exact outfit from <IMAGE_1> ({$p['name']}) onto the person in <IMAGE_0>, who is a real {$gender}. "
    . "<IMAGE_0> shows only the face, so create a natural full-body standing pose that suits the outfit. Keep the person's original face, hair and skin tone unchanged. "
    . "Perfectly adapt the clothing to the person's body type and proportions. Keep the garment's colour, pattern, cut and details faithful. "
    . "Make the fabric look natural with realistic folds, wrinkles, tension and drape. Match lighting and shadows. "
    . "Photorealistic fashion virtual try-on, studio quality, highly detailed, commercial photography style.";

$payload = json_encode([
    'model' => $cfg['xai_model'] ?? 'grok-imagine-image-2.0',
    'prompt' => $prompt,
    'images' => [['url' => $face], ['url' => $garment]],
    'aspect_ratio' => '3:4',
    'resolution' => $cfg['xai_resolution'] ?? '1k',   // '2k' = sharper but costs more
    'n' => 1,
    'response_format' => 'b64_json',
]);
$ch = curl_init('https://api.x.ai/v1/images/edits');
curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $payload, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 120,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $cfg['xai_api_key']]]);
$res = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
if ($res === false) fail(502, 'Could not reach the try-on service: ' . $err);
$j = json_decode($res, true);
$b64 = $j['data'][0]['b64_json'] ?? null;
if ($code >= 400 || !$b64) fail(502, 'Try-on service error (HTTP ' . $code . '): ' . substr(is_string($res) ? $res : '', 0, 300));
$_SESSION['tryons'] = ($_SESSION['tryons'] ?? 0) + 1;
echo json_encode(['image' => 'data:image/jpeg;base64,' . $b64, 'left' => max(0, $limit - $_SESSION['tryons'])]);
