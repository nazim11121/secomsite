<?php
require __DIR__ . '/config.php';
header('Content-Type: application/json');

// Photo discovery: assets/img/<id>.(jpg|jpeg|png|webp) or assets/img/<type>-<n>.* (n = order within that type)
function photo_for(array $p, int $rank): string {
    $dir = __DIR__ . '/assets/img/';
    if (!empty($p['img']) && is_file(__DIR__ . '/' . $p['img'])) return $p['img'];
    foreach ([$p['id'], $p['type'] . '-' . $rank] as $base)
        foreach (['jpg', 'jpeg', 'png', 'webp'] as $ext)
            if (is_file($dir . $base . '.' . $ext)) return 'assets/img/' . $base . '.' . $ext;
    return '';
}

try {
    $pdo = db();
    $action = $_GET['action'] ?? '';
    if ($action === 'products') {
        $rows = $pdo->query('SELECT * FROM products ORDER BY id')->fetchAll();
        $rank = [];
        $heads = is_file(__DIR__ . '/assets/img/heads.json') ? (json_decode(file_get_contents(__DIR__ . '/assets/img/heads.json'), true) ?: []) : [];
        foreach ($rows as &$r) {
            $r['id'] = (int)$r['id']; $r['price'] = (float)$r['price'];
            $rank[$r['type']] = ($rank[$r['type']] ?? 0) + 1;
            $r['img'] = photo_for($r, $rank[$r['type']]);
            $r['head'] = $heads[basename($r['img'])] ?? null;
        }
        echo json_encode($rows);
    } elseif ($action === 'order' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = json_decode(file_get_contents('php://input'), true) ?: [];
        $name = trim($in['name'] ?? ''); $email = trim($in['email'] ?? ''); $addr = trim($in['address'] ?? '');
        if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $addr === '' || empty($in['items'])) {
            http_response_code(422); echo json_encode(['error' => 'Please complete all fields.']); exit;
        }
        $total = 0; $lines = [];
        $st = $pdo->prepare('SELECT name, price FROM products WHERE id = ?');
        foreach ($in['items'] as $it) {           // price is always taken from the DB, never the client
            $st->execute([(int)$it['id']]);
            if (!($p = $st->fetch())) continue;
            $qty = max(1, min(20, (int)($it['qty'] ?? 1)));
            $total += $p['price'] * $qty;
            $lines[] = ['name' => $p['name'], 'size' => substr((string)($it['size'] ?? ''), 0, 8), 'qty' => $qty];
        }
        if (!$lines) { http_response_code(422); echo json_encode(['error' => 'Cart is empty.']); exit; }
        $pdo->prepare('INSERT INTO orders (name,email,address,total,items) VALUES (?,?,?,?,?)')
            ->execute([$name, $email, $addr, $total, json_encode($lines)]);
        echo json_encode(['ok' => true, 'order' => (int)$pdo->lastInsertId(), 'total' => $total]);
    } else { http_response_code(400); echo json_encode(['error' => 'Bad request']); }
} catch (Throwable $e) {
    http_response_code(500); echo json_encode(['error' => 'Server error: ' . $e->getMessage()]);
}
