<?php
// ===== api/kontak.php =====
// POST body: { nama, email, pesan } -> menyimpan pesan dari halaman Kontak ke tabel pesan_kontak.
// Boleh dipakai pengunjung yang belum login. Dibatasi 5 pesan per 10 menit per sesi.

require_once __DIR__ . '/../config/helper.php';
mulaiApi();
wajibMetode(['POST']);

$data = bacaJson();
$galat = [];

$nama  = bersihkanTeks($data['nama'] ?? '');
$email = bersihkanTeks($data['email'] ?? '');
$pesan = bersihkanTeks($data['pesan'] ?? '');

if ($nama === '') {
    $galat['nama'] = 'Nama wajib diisi.';
} elseif (panjangTeks($nama) > 100) {
    $galat['nama'] = 'Nama maksimal 100 huruf.';
}

if ($email === '') {
    $galat['email'] = 'Email wajib diisi.';
} elseif (panjangTeks($email) > 150 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $galat['email'] = 'Format email belum benar, contoh: nama@email.com';
}

if ($pesan === '') {
    $galat['pesan'] = 'Pesan wajib diisi.';
} elseif (panjangTeks($pesan) > 1000) {
    $galat['pesan'] = 'Pesan maksimal 1000 huruf.';
}

tolakJikaAdaGalat($galat);

// pembatasan kiriman beruntun (mengurangi spam)
$sekarang = time();
$riwayat = array_filter($_SESSION['kontak_waktu'] ?? [], function ($t) use ($sekarang) {
    return $t > $sekarang - 600;
});
if (count($riwayat) >= 5) {
    gagal(429, 'Terlalu banyak pesan dalam waktu singkat. Coba lagi beberapa menit lagi.');
}

$stmt = ambilKoneksi()->prepare('INSERT INTO pesan_kontak (nama, email, pesan) VALUES (?, ?, ?)');
$stmt->execute([$nama, $email, $pesan]);

$riwayat[] = $sekarang;
$_SESSION['kontak_waktu'] = array_values($riwayat);

sukses(null, 'Pesan terkirim.', 201);
