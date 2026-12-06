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
        $rows = $pdo->query('SELECT p.*, COALESCE(r.c,0) AS rc, COALESCE(r.a,0) AS ra FROM products p
            LEFT JOIN (SELECT product_id, COUNT(*) c, ROUND(AVG(rating),1) a FROM reviews GROUP BY product_id) r ON r.product_id = p.id ORDER BY p.id')->fetchAll();
        $rank = [];
        $heads = is_file(__DIR__ . '/assets/img/heads.json') ? (json_decode(file_get_contents(__DIR__ . '/assets/img/heads.json'), true) ?: []) : [];
        foreach ($rows as &$r) {
            $r['id'] = (int)$r['id']; $r['price'] = (float)$r['price']; $r['rc'] = (int)$r['rc']; $r['ra'] = (float)$r['ra'];
            $rank[$r['type']] = ($rank[$r['type']] ?? 0) + 1;
            $r['img'] = photo_for($r, $rank[$r['type']]);
            $r['head'] = $heads[basename($r['img'])] ?? null;
        }
        echo json_encode($rows);
    } elseif ($action === 'reviews') {
        $id = (int)($_GET['id'] ?? 0);
        if ($id === 0) { // latest reviews across the store (home page)
            $list = $pdo->query('SELECT r.name,r.rating,r.body,r.created,r.product_id pid,p.name pname FROM reviews r JOIN products p ON p.id=r.product_id ORDER BY r.id DESC LIMIT 12')->fetchAll();
            $dist = array_fill(1, 5, 0);
            foreach ($pdo->query('SELECT rating,COUNT(*) c FROM reviews GROUP BY rating')->fetchAll() as $d) if (isset($dist[(int)$d['rating']])) $dist[(int)$d['rating']] = (int)$d['c'];
            $n = array_sum($dist); $avg = $n ? round(array_sum(array_map(fn($k) => $k * $dist[$k], array_keys($dist))) / $n, 1) : 0;
            foreach ($list as &$x) { $x['rating'] = (int)$x['rating']; $x['pid'] = (int)$x['pid']; }
            echo json_encode(['reviews' => $list, 'count' => $n, 'avg' => $avg, 'dist' => $dist]); exit;
        }
        $st = $pdo->prepare('SELECT name,rating,body,created FROM reviews WHERE product_id=? ORDER BY id DESC LIMIT 50');
        $st->execute([$id]);
        $list = $st->fetchAll();
        foreach ($list as &$x) $x['rating'] = (int)$x['rating'];
        $st = $pdo->prepare('SELECT COUNT(*) c, COALESCE(ROUND(AVG(rating),1),0) a FROM reviews WHERE product_id=?');
        $st->execute([$id]);
        $s = $st->fetch();
        echo json_encode(['reviews' => $list, 'count' => (int)$s['c'], 'avg' => (float)$s['a']]);
    } elseif ($action === 'review' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        session_start();
        $in = json_decode(file_get_contents('php://input'), true) ?: [];
        $pid = (int)($in['id'] ?? 0); $rate = (int)($in['rating'] ?? 0);
        $name = mb_substr(trim(strip_tags((string)($in['name'] ?? ''))), 0, 60);
        $body = mb_substr(trim(strip_tags((string)($in['body'] ?? ''))), 0, 800);
        $st = $pdo->prepare('SELECT COUNT(*) FROM products WHERE id=?'); $st->execute([$pid]);
        if (!$st->fetchColumn()) { http_response_code(404); echo json_encode(['error' => 'Unknown product.']); exit; }
        if ($rate < 1 || $rate > 5 || $name === '' || mb_strlen($body) < 5) {
            http_response_code(422); echo json_encode(['error' => 'Please give a rating, your name and a short review.']); exit;
        }
        $now = time();
        $rv = array_values(array_filter($_SESSION['rv'] ?? [], fn($t) => $t > $now - 3600));
        if (count($rv) >= 5) { http_response_code(429); echo json_encode(['error' => 'Too many reviews. Please try later.']); exit; }
        $rv[] = $now; $_SESSION['rv'] = $rv;
        $pdo->prepare('INSERT INTO reviews (product_id,name,rating,body) VALUES (?,?,?,?)')->execute([$pid, $name, $rate, $body]);
        echo json_encode(['ok' => true]);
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
