<?php
// DB bootstrap: auto-creates DB, tables and seed data on first run (WAMP defaults: root / no password).
const DB_HOST = '127.0.0.1', DB_USER = 'root', DB_PASS = '', DB_NAME = 'secomsite';

function db(): PDO {
    static $pdo;
    if ($pdo) return $pdo;
    $pdo = new PDO('mysql:host=' . DB_HOST . ';charset=utf8mb4', DB_USER, DB_PASS,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $pdo->exec('CREATE DATABASE IF NOT EXISTS `' . DB_NAME . '` CHARACTER SET utf8mb4');
    $pdo->exec('USE `' . DB_NAME . '`');
    $pdo->exec('CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120), gender VARCHAR(10), type VARCHAR(20),
        price DECIMAL(8,2), c1 VARCHAR(9), c2 VARCHAR(9), pattern VARCHAR(10), tag VARCHAR(20) DEFAULT "",
        img VARCHAR(255) DEFAULT ""
    )');
    try { $pdo->exec('ALTER TABLE products ADD COLUMN img VARCHAR(255) DEFAULT ""'); } catch (Throwable $e) {}
    $pdo->exec('CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120), email VARCHAR(160), address TEXT,
        total DECIMAL(10,2), items TEXT, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS reviews (
        id INT AUTO_INCREMENT PRIMARY KEY, product_id INT NOT NULL, name VARCHAR(60), rating TINYINT, body VARCHAR(800),
        created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (product_id)
    )');
    // catalog is defined in catalog.php; reseed when the photo-based catalog differs from what is stored
    $rows = require __DIR__ . '/catalog.php';
    $have = (int)$pdo->query("SELECT COUNT(*) FROM products WHERE img LIKE 'assets/img/%'")->fetchColumn();
    if ($have !== count($rows)) {
        $pdo->exec('DELETE FROM products');
        $st = $pdo->prepare('INSERT INTO products (name,gender,type,price,c1,c2,pattern,tag,img) VALUES (?,?,?,?,?,?,?,?,?)');
        foreach ($rows as $r) $st->execute($r);
    }
    return $pdo;
}
