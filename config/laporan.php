<?php
// ===== config/laporan.php =====
// Semua perhitungan laporan dilakukan di sini dengan query SQL (SUM, GROUP BY, UNION, window function),
// bukan di JavaScript. Dipakai oleh api/data.php (dasbor) dan api/laporan.php (halaman Laporan).
//
// Aturan yang dipakai (sama dengan versi sebelumnya):
//   - Pemasukan = tabel pembayaran, pengeluaran = tabel pengeluaran, dihitung menurut kolom tanggal.
//   - Kalau satu anggota dipilih, hanya pemasukan anggota itu yang ikut (pengeluaran tidak punya anggota).
//   - Saldo awal semester = semua pemasukan dikurangi pengeluaran sebelum tanggal mulai semester.
//
// Catatan versi database: running saldo memakai window function, jadi butuh MySQL 8.0+ atau MariaDB 10.2+.

require_once __DIR__ . '/koneksi.php';

const TANGGAL_PALING_AWAL  = '1000-01-01';
const TANGGAL_PALING_AKHIR = '9999-12-31';


// 1. Total ----------------------------------------------------------------

// Jumlah pemasukan (pembayaran) pada rentang tanggal, boleh dibatasi satu anggota
function totalMasuk($pdo, $mulai, $akhir, $idAnggota = null)
{
    $sql = 'SELECT COALESCE(SUM(nominal), 0) FROM pembayaran WHERE tanggal BETWEEN ? AND ?';
    $param = [$mulai, $akhir];

    if ($idAnggota !== null) {
        $sql .= ' AND id_anggota = ?';
        $param[] = $idAnggota;
    }

    $stmt = $pdo->prepare($sql);
    $stmt->execute($param);
    return (float) $stmt->fetchColumn();
}

// Jumlah pengeluaran kas pada rentang tanggal
function totalKeluar($pdo, $mulai, $akhir)
{
    $stmt = $pdo->prepare('SELECT COALESCE(SUM(nominal), 0) FROM pengeluaran WHERE tanggal BETWEEN ? AND ?');
    $stmt->execute([$mulai, $akhir]);
    return (float) $stmt->fetchColumn();
}

// Saldo = pemasukan - pengeluaran pada rentang tanggal.
// Kalau anggota dipilih, pengeluaran tidak ikut dihitung.
function saldoRentang($pdo, $mulai, $akhir, $idAnggota = null)
{
    $keluar = $idAnggota === null ? totalKeluar($pdo, $mulai, $akhir) : 0.0;
    return totalMasuk($pdo, $mulai, $akhir, $idAnggota) - $keluar;
}

function hariSebelum($tanggal)
{
    return (new DateTime($tanggal))->modify('-1 day')->format('Y-m-d');
}

// Saldo awal semester = sisa kas dari semua tanggal sebelum $mulai
function saldoAwalSebelum($pdo, $mulai, $idAnggota = null)
{
    return saldoRentang($pdo, TANGGAL_PALING_AWAL, hariSebelum($mulai), $idAnggota);
}


// 2. Rekap per bulan ------------------------------------------------------

// Pemasukan dan pengeluaran per bulan (berdasarkan tanggal transaksi) dalam satu rentang.
// Bulan yang tidak punya transaksi tidak muncul; halaman yang mengisi nol.
function rekapPerBulan($pdo, $mulai, $akhir, $idAnggota = null)
{
    if ($idAnggota === null) {
        $sql = "SELECT bulan, SUM(masuk) AS masuk, SUM(keluar) AS keluar
                  FROM (
                        SELECT DATE_FORMAT(tanggal, '%Y-%m') AS bulan, nominal AS masuk, 0 AS keluar
                          FROM pembayaran WHERE tanggal BETWEEN ? AND ?
                        UNION ALL
                        SELECT DATE_FORMAT(tanggal, '%Y-%m'), 0, nominal
                          FROM pengeluaran WHERE tanggal BETWEEN ? AND ?
                       ) AS gabungan
                 GROUP BY bulan
                 ORDER BY bulan";
        $param = [$mulai, $akhir, $mulai, $akhir];
    } else {
        $sql = "SELECT DATE_FORMAT(tanggal, '%Y-%m') AS bulan, SUM(nominal) AS masuk, 0 AS keluar
                  FROM pembayaran WHERE tanggal BETWEEN ? AND ? AND id_anggota = ?
                 GROUP BY bulan
                 ORDER BY bulan";
        $param = [$mulai, $akhir, $idAnggota];
    }

    $stmt = $pdo->prepare($sql);
    $stmt->execute($param);

    $hasil = [];
    foreach ($stmt->fetchAll() as $b) {
        $hasil[] = [
            'bulan'  => $b['bulan'],
            'masuk'  => (float) $b['masuk'],
            'keluar' => (float) $b['keluar'],
        ];
    }
    return $hasil;
}


// 3. Rekap per semester ---------------------------------------------------

// Untuk tiap rentang semester: pemasukan, pengeluaran, dan saldo akhir (sampai akhir semester itu)
function rekapPerSemester($pdo, array $daftarRentang, $idAnggota = null)
{
    $hasil = [];

    foreach ($daftarRentang as $r) {
        $masuk  = totalMasuk($pdo, $r[0], $r[1], $idAnggota);
        $keluar = $idAnggota === null ? totalKeluar($pdo, $r[0], $r[1]) : 0.0;

        $hasil[] = [
            'mulai'  => $r[0],
            'akhir'  => $r[1],
            'masuk'  => $masuk,
            'keluar' => $keluar,
            'saldo'  => saldoRentang($pdo, TANGGAL_PALING_AWAL, $r[1], $idAnggota),
        ];
    }
    return $hasil;
}


// 4. Buku kas -------------------------------------------------------------

// Daftar transaksi berurutan tanggal dengan saldo berjalan (window function SUM() OVER).
// Tanggal sama: pemasukan lebih dulu, lalu id terkecil.
function bukuKas($pdo, $mulai, $akhir, $saldoAwal, $idAnggota = null)
{
    $sqlMasuk = "SELECT 'masuk' AS tipe, id_bayar AS id, tanggal, nominal, 0 AS urut
                   FROM pembayaran WHERE tanggal BETWEEN ? AND ?";
    $param = [$mulai, $akhir];

    if ($idAnggota !== null) {
        $sqlMasuk .= ' AND id_anggota = ?';
        $param[] = $idAnggota;
        $sumber = $sqlMasuk;
    } else {
        $sumber = $sqlMasuk . "
                 UNION ALL
                 SELECT 'keluar', id_keluar, tanggal, nominal, 1
                   FROM pengeluaran WHERE tanggal BETWEEN ? AND ?";
        $param[] = $mulai;
        $param[] = $akhir;
    }

    $sql = "SELECT tipe, id, tanggal, nominal,
                   CAST(? AS DECIMAL(14,2))
                   + SUM(CASE WHEN tipe = 'masuk' THEN nominal ELSE -nominal END)
                     OVER (ORDER BY tanggal, urut, id ROWS UNBOUNDED PRECEDING) AS saldo
              FROM ($sumber) AS kas
             ORDER BY tanggal, urut, id";

    $stmt = $pdo->prepare($sql);
    $stmt->execute(array_merge([number_format($saldoAwal, 2, '.', '')], $param));

    $hasil = [];
    foreach ($stmt->fetchAll() as $b) {
        $hasil[] = [
            'tipe'    => $b['tipe'],
            'id'      => (int) $b['id'],
            'tanggal' => $b['tanggal'],
            'nominal' => (float) $b['nominal'],
            'saldo'   => (float) $b['saldo'],
        ];
    }
    return $hasil;
}


// 5. Status iuran (Lunas / Belum Bayar) ---------------------------------------

// Jenis iuran yang dipakai untuk tunggakan bulanan = jenis pertama berperiode "Per Bulan"
function jenisIuranWajib($pdo)
{
    $stmt = $pdo->query("SELECT id_iuran, nama_iuran, periode FROM jenis_iuran
                          WHERE periode = 'Per Bulan' ORDER BY id_iuran LIMIT 1");
    $b = $stmt->fetch();
    return $b === false ? null : $b;
}

// Status tiap anggota untuk satu jenis iuran.
//   Per Bulan   : lunas kalau ada pembayaran untuk bulan iuran $bulan
//   Per Semester: lunas kalau ada pembayaran di bulan mana pun dalam $bulanAwal..$bulanAkhir
// Mengembalikan daftar [nim, lunas]. Kalau $idAnggota diisi, hanya anggota itu.
function statusIuran($pdo, $idIuran, $bulanAwal, $bulanAkhir, $idAnggota = null)
{
    $sql = "SELECT a.nim,
                   EXISTS (SELECT 1 FROM pembayaran p
                            WHERE p.id_anggota = a.id_anggota
                              AND p.id_iuran = ?
                              AND p.bulan_iuran BETWEEN ? AND ?) AS lunas
              FROM anggota a";
    $param = [$idIuran, $bulanAwal, $bulanAkhir];

    if ($idAnggota !== null) {
        $sql .= ' WHERE a.id_anggota = ?';
        $param[] = $idAnggota;
    }

    $stmt = $pdo->prepare($sql . ' ORDER BY a.id_anggota');
    $stmt->execute($param);

    $hasil = [];
    foreach ($stmt->fetchAll() as $b) {
        $hasil[] = ['nim' => $b['nim'], 'lunas' => (int) $b['lunas'] === 1];
    }
    return $hasil;
}

// Bulan-bulan iuran yang sudah dibayar seorang anggota untuk satu jenis iuran
function bulanSudahDibayar($pdo, $idAnggota, $idIuran)
{
    $stmt = $pdo->prepare('SELECT DISTINCT bulan_iuran FROM pembayaran
                            WHERE id_anggota = ? AND id_iuran = ? ORDER BY bulan_iuran');
    $stmt->execute([$idAnggota, $idIuran]);
    return $stmt->fetchAll(PDO::FETCH_COLUMN);
}


// 6. Ringkasan untuk dasbor -------------------------------------------------

// Semua angka dasbor dalam satu paket: saldo, total semester, per bulan, tunggakan bulan ini
function ringkasanDasbor($pdo, $idPengguna, $bulan, $mulai, $akhir)
{
    $ringkasan = [
        'saldo'    => saldoRentang($pdo, TANGGAL_PALING_AWAL, TANGGAL_PALING_AKHIR),
        'semester' => [
            'masuk'     => totalMasuk($pdo, $mulai, $akhir),
            'keluar'    => totalKeluar($pdo, $mulai, $akhir),
            'saldoAwal' => saldoAwalSebelum($pdo, $mulai),
        ],
        'perBulan' => rekapPerBulan($pdo, $mulai, $akhir),
        'totalSayaSemester' => totalMasuk($pdo, $mulai, $akhir, $idPengguna),
        'tunggakan' => null,
        'bulanDibayarSaya' => [],
    ];

    $wajib = jenisIuranWajib($pdo);

    if ($wajib !== null) {
        $status = statusIuran($pdo, (int) $wajib['id_iuran'], $bulan, $bulan);
        $belum = [];
        foreach ($status as $s) {
            if (!$s['lunas']) {
                $belum[] = $s['nim'];
            }
        }

        $ringkasan['tunggakan'] = [
            'idJenis'    => (int) $wajib['id_iuran'],
            'bulan'      => $bulan,
            'jumlah'     => count($belum),
            'belumBayar' => $belum,
        ];
        $ringkasan['bulanDibayarSaya'] = bulanSudahDibayar($pdo, $idPengguna, (int) $wajib['id_iuran']);
    }

    return $ringkasan;
}
