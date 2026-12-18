<?php
// ===== api/semester.php =====  (tambah semester, hanya Bendahara)
//   POST   body: { nama, mulai, akhir }    -> tambah semester baru
// Daftar semester dikirim lewat api/data.php. Rentang semester tidak boleh tumpang tindih.

require_once __DIR__ . '/../config/helper.php';
mulaiApi();

wajibMetode(['POST']);
wajibBendahara();
$pdo = ambilKoneksi();

$data  = bacaJson();
$nama  = bersihkanTeks($data['nama'] ?? '');
$mulai = bersihkanTeks($data['mulai'] ?? '');
$akhir = bersihkanTeks($data['akhir'] ?? '');
$galat = [];

if ($nama === '') {
    $galat['nama'] = 'Kolom ini wajib diisi';
} elseif (panjangTeks($nama) > 30) {
    $galat['nama'] = 'Nama maksimal 30 huruf';
} else {
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM semester WHERE nama = ?');
    $stmt->execute([$nama]);
    if ((int) $stmt->fetchColumn() > 0) {
        $galat['nama'] = 'Nama semester sudah ada';
    }
}

if ($mulai === '') {
    $galat['mulai'] = 'Kolom ini wajib diisi';
} elseif (!tanggalValid($mulai)) {
    $galat['mulai'] = 'Tanggal tidak valid';
}

if ($akhir === '') {
    $galat['akhir'] = 'Kolom ini wajib diisi';
} elseif (!tanggalValid($akhir)) {
    $galat['akhir'] = 'Tanggal tidak valid';
}

if (!isset($galat['mulai']) && !isset($galat['akhir'])) {
    if ($akhir <= $mulai) {
        $galat['akhir'] = 'Tanggal akhir harus setelah tanggal mulai';
    } else {
        // rentang tidak boleh bersinggungan dengan semester lain
        $stmt = $pdo->prepare('SELECT nama FROM semester WHERE tanggal_mulai <= ? AND tanggal_akhir >= ? LIMIT 1');
        $stmt->execute([$akhir, $mulai]);
        $bentrok = $stmt->fetchColumn();
        if ($bentrok !== false) {
            $galat['mulai'] = 'Rentang tanggal tumpang tindih dengan semester ' . $bentrok;
        }
    }
}

tolakJikaAdaGalat($galat);

try {
    $stmt = $pdo->prepare('INSERT INTO semester (nama, tanggal_mulai, tanggal_akhir) VALUES (?, ?, ?)');
    $stmt->execute([$nama, $mulai, $akhir]);
} catch (PDOException $e) {
    if (($e->errorInfo[1] ?? 0) === 1062) {
        gagal(409, 'Nama semester sudah ada.', ['nama' => 'Nama semester sudah ada']);
    }
    throw $e;
}

$id = (int) $pdo->lastInsertId();
sukses(['id' => $id, 'nama' => $nama, 'mulai' => $mulai, 'akhir' => $akhir], 'Semester berhasil disimpan', 201);
