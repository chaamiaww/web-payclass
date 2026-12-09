<?php
// ===== config/koneksi.php =====
// Satu-satunya tempat yang membuat koneksi ke MySQL (PDO).
// Semua endpoint memanggil ambilKoneksi(), jadi pengaturan koneksi tidak tersebar.
//
// Pengaman yang dipakai:
//   - ERRMODE_EXCEPTION     : error SQL menjadi exception, bukan gagal diam-diam
//   - EMULATE_PREPARES=false: prepared statement sungguhan di sisi server MySQL,
//                             nilai tidak pernah digabung ke teks SQL (anti SQL injection)
//   - charset utf8mb4       : mendukung semua huruf

function ambilPengaturan()
{
    static $pengaturan = null;
    if ($pengaturan === null) {
        $pengaturan = require __DIR__ . '/konfigurasi.php';
    }
    return $pengaturan;
}

function ambilKoneksi()
{
    static $pdo = null;

    if ($pdo !== null) {
        return $pdo;
    }

    $k = ambilPengaturan();
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $k['db_host'],
        $k['db_port'],
        $k['db_nama']
    );

    $pdo = new PDO($dsn, $k['db_user'], $k['db_pass'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
        PDO::ATTR_STRINGIFY_FETCHES  => false,
    ]);

    return $pdo;
}
