<?php
// ===== api/data.php =====
// GET: mengirim semua data yang dibutuhkan halaman dalam satu kali panggil
// (pengguna yang masuk, anggota, jenis iuran, pembayaran, pengeluaran).
// Bendahara dan Anggota sama-sama boleh membaca (anggota hanya lihat).
//
// Parameter opsional untuk ringkasan dasbor (dihitung dengan SQL, lihat config/laporan.php):
//   ?bulan=2026-10   (bulan berjalan; semester berjalan dicari server dari tabel semester)

require_once __DIR__ . '/../config/helper.php';
require_once __DIR__ . '/../config/laporan.php';
mulaiApi();
wajibMetode(['GET']);

$pengguna = wajibLogin();
$pdo = ambilKoneksi();

$anggota = [];
foreach ($pdo->query('SELECT nim, nama, jabatan, kelas FROM anggota ORDER BY id_anggota') as $b) {
    $anggota[] = bentukAnggota($b);
}

$jenisIuran = [];
foreach ($pdo->query('SELECT id_iuran, nama_iuran, nominal, periode FROM jenis_iuran ORDER BY id_iuran') as $b) {
    $jenisIuran[] = bentukJenisIuran($b);
}

$pembayaran = [];
$sqlBayar = 'SELECT p.id_bayar, p.tanggal, a.nim, p.id_iuran, p.bulan_iuran, p.keterangan, p.nominal
               FROM pembayaran p
               JOIN anggota a ON a.id_anggota = p.id_anggota
              ORDER BY p.id_bayar';
foreach ($pdo->query($sqlBayar) as $b) {
    $pembayaran[] = bentukPembayaran($b);
}

$pengeluaran = [];
foreach ($pdo->query('SELECT id_keluar, tanggal, keperluan, keterangan, nominal FROM pengeluaran ORDER BY id_keluar') as $b) {
    $pengeluaran[] = bentukPengeluaran($b);
}

$semester = [];
foreach ($pdo->query('SELECT id_semester, nama, tanggal_mulai, tanggal_akhir FROM semester ORDER BY tanggal_mulai') as $b) {
    $semester[] = bentukSemester($b);
}

// ringkasan dasbor: saldo, total semester, per bulan, tunggakan (semua dari query SQL)
$bulan = bersihkanTeks($_GET['bulan'] ?? '');

if (!bulanValid($bulan)) {
    gagal(422, 'Parameter bulan wajib diisi dengan benar.');
}

list($mulai, $akhir) = semesterUntukBulan($pdo, $bulan);

$ringkasan = ringkasanDasbor($pdo, (int) $pengguna['id_anggota'], $bulan, $mulai, $akhir);

sukses([
    'pengguna'    => bentukAnggota($pengguna),
    'peran'       => peranDariJabatan($pengguna['jabatan']),
    'anggota'     => $anggota,
    'jenisIuran'  => $jenisIuran,
    'semester'    => $semester,
    'pembayaran'  => $pembayaran,
    'pengeluaran' => $pengeluaran,
    'ringkasan'   => $ringkasan,
]);
