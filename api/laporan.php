<?php
// ===== api/laporan.php =====  (FR-06 dan FR-07: laporan dari database)
// GET, boleh dibuka Bendahara dan Anggota. Semua angka dihitung dengan SQL (lihat config/laporan.php).
//
//   ?mulai=2026-09-01&akhir=2027-02-28[&nim=3312601044][&rentang[]=2026-03-01_2026-08-31&rentang[]=...]
//       -> kartu (saldo awal, pemasukan, pengeluaran, saldo akhir), rekap per bulan,
//          rekap per semester (satu baris per rentang), dan buku kas dengan saldo berjalan
//   ?aksi=status&idJenis=1&bulan=2026-10&mulai=2026-09-01&akhir=2027-02-28[&nim=...]
//       -> status Lunas / Belum Bayar tiap anggota untuk satu jenis iuran
//   ?aksi=total-saya&mulai=2026-09-01&akhir=2027-02-28[&idJenis=1]
//       -> total dan jumlah pembayaran milik pengguna yang sedang masuk (halaman Riwayat Iuran)

require_once __DIR__ . '/../config/helper.php';
require_once __DIR__ . '/../config/laporan.php';

mulaiApi();
wajibMetode(['GET']);
$pengguna = wajibLogin();
$pdo = ambilKoneksi();

// ---- membaca dan memeriksa parameter ----
$galat = [];

$mulai = bersihkanTeks($_GET['mulai'] ?? '');
$akhir = bersihkanTeks($_GET['akhir'] ?? '');

if (!tanggalValid($mulai)) { $galat['mulai'] = 'Tanggal mulai tidak valid'; }
if (!tanggalValid($akhir)) { $galat['akhir'] = 'Tanggal akhir tidak valid'; }
if (count($galat) === 0 && $mulai > $akhir) { $galat['mulai'] = 'Tanggal mulai harus sebelum tanggal akhir'; }

$idAnggota = null;
$nim = bersihkanTeks($_GET['nim'] ?? '');

if ($nim !== '') {
    if (!preg_match('/^\d{10}$/', $nim)) {
        $galat['nim'] = 'NIM tidak valid';
    } else {
        $stmt = $pdo->prepare('SELECT id_anggota FROM anggota WHERE nim = ?');
        $stmt->execute([$nim]);
        $idAnggota = $stmt->fetchColumn();

        if ($idAnggota === false) {
            $galat['nim'] = 'Anggota tidak ditemukan';
        } else {
            $idAnggota = (int) $idAnggota;
        }
    }
}

tolakJikaAdaGalat($galat);


// ---- total pembayaran milik saya (Riwayat Iuran) ----
if (($_GET['aksi'] ?? '') === 'total-saya') {
    $sql = 'SELECT COALESCE(SUM(nominal), 0) AS total, COUNT(*) AS jumlah
              FROM pembayaran WHERE id_anggota = ? AND tanggal BETWEEN ? AND ?';
    $param = [(int) $pengguna['id_anggota'], $mulai, $akhir];

    if (isset($_GET['idJenis']) && $_GET['idJenis'] !== '') {
        $idJenis = bacaId($_GET['idJenis']);
        if ($idJenis === 0) {
            gagal(422, 'Jenis iuran tidak valid.', ['idJenis' => 'Jenis iuran tidak valid']);
        }
        $sql .= ' AND id_iuran = ?';
        $param[] = $idJenis;
    }

    $stmt = $pdo->prepare($sql);
    $stmt->execute($param);
    $b = $stmt->fetch();

    sukses(['total' => (float) $b['total'], 'jumlah' => (int) $b['jumlah']]);
}


// ---- status iuran ----
if (($_GET['aksi'] ?? '') === 'status') {
    $idJenis = bacaId($_GET['idJenis'] ?? null);
    $bulan   = bersihkanTeks($_GET['bulan'] ?? '');

    $stmt = $pdo->prepare('SELECT id_iuran, nama_iuran, periode FROM jenis_iuran WHERE id_iuran = ?');
    $stmt->execute([$idJenis]);
    $jenis = $stmt->fetch();

    if ($idJenis === 0 || $jenis === false) {
        gagal(404, 'Jenis iuran tidak ditemukan.');
    }

    if ($jenis['periode'] === 'Per Bulan') {
        if (!bulanValid($bulan)) {
            gagal(422, 'Bulan iuran tidak valid.', ['bulan' => 'Bulan iuran tidak valid']);
        }
        $awalBulan = $bulan;
        $akhirBulan = $bulan;
    } else {
        // iuran per semester: lunas kalau ada pembayaran di bulan mana pun dalam semester itu
        $awalBulan = substr($mulai, 0, 7);
        $akhirBulan = substr($akhir, 0, 7);
    }

    $anggota = statusIuran($pdo, $idJenis, $awalBulan, $akhirBulan, $idAnggota);
    $lunas = 0;
    foreach ($anggota as $a) {
        if ($a['lunas']) { $lunas++; }
    }

    sukses([
        'jenis'         => ['id' => (int) $jenis['id_iuran'], 'nama' => $jenis['nama_iuran'], 'periode' => $jenis['periode']],
        'anggota'       => $anggota,
        'jumlahAnggota' => count($anggota),
        'jumlahLunas'   => $lunas,
    ]);
}


// ---- laporan kas ----
$daftarRentang = [];
$rentang = $_GET['rentang'] ?? [];

if (is_array($rentang)) {
    if (count($rentang) > 12) {
        gagal(422, 'Terlalu banyak rentang semester.');
    }
    foreach ($rentang as $r) {
        $bagian = is_string($r) ? explode('_', $r) : [];
        if (count($bagian) !== 2 || !tanggalValid($bagian[0]) || !tanggalValid($bagian[1]) || $bagian[0] > $bagian[1]) {
            gagal(422, 'Rentang semester tidak valid.', ['rentang' => 'Rentang semester tidak valid']);
        }
        $daftarRentang[] = [$bagian[0], $bagian[1]];
    }
}

$saldoAwal = saldoAwalSebelum($pdo, $mulai, $idAnggota);
$masuk     = totalMasuk($pdo, $mulai, $akhir, $idAnggota);
$keluar    = $idAnggota === null ? totalKeluar($pdo, $mulai, $akhir) : 0.0;

sukses([
    'kartu' => [
        'saldoAwal'  => $saldoAwal,
        'masuk'      => $masuk,
        'keluar'     => $keluar,
        'saldoAkhir' => $saldoAwal + $masuk - $keluar,
    ],
    'perBulan'      => rekapPerBulan($pdo, $mulai, $akhir, $idAnggota),
    'rekapSemester' => rekapPerSemester($pdo, $daftarRentang, $idAnggota),
    'bukuKas'       => bukuKas($pdo, $mulai, $akhir, $saldoAwal, $idAnggota),
]);
