<?php
// ===== config/helper.php =====
// Fungsi bantu yang dipakai semua endpoint di folder api/.
// Isinya: format respons JSON, sesi login, pengecekan peran, dan validasi input.
//
// Semua respons berbentuk:
//   { "status": "sukses" | "gagal", "pesan": "...", "data": ..., "galat": { kolom: "pesan" }, "kode": "..." }
// "kode" hanya ada untuk kasus khusus, contoh: wajib_ganti_sandi.

require_once __DIR__ . '/koneksi.php';


// ------------------------------------------------------------------
// 1. Awal setiap endpoint
// ------------------------------------------------------------------

// Dipanggil di baris pertama setiap endpoint.
// Mengatur header, penanganan error, dan sesi.
function mulaiApi()
{
    $k = ambilPengaturan();
    date_default_timezone_set($k['zona_waktu']);

    // error PHP tidak boleh bocor ke browser; dicatat di log server
    ini_set('display_errors', '0');
    error_reporting(E_ALL);

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header('Cross-Origin-Resource-Policy: same-origin');

    // semua error yang tidak tertangkap menjadi respons 500 yang rapi
    set_exception_handler(function ($e) {
        error_log('[PayClass] ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());

        if ($e instanceof PDOException && in_array((int) $e->getCode(), [2002, 1044, 1045, 1049], true)) {
            gagal(503, 'Tidak dapat terhubung ke database. Periksa pengaturan di config/konfigurasi.php.');
        }
        gagal(500, 'Terjadi kesalahan pada server. Coba lagi beberapa saat.');
    });

    mulaiSesi();
}

function mulaiSesi()
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_name('payclass_sesi');
    session_set_cookie_params([
        'lifetime' => 0,                 // hilang saat browser ditutup
        'path'     => '/',
        'secure'   => !empty($_SERVER['HTTPS']),
        'httponly' => true,              // tidak bisa dibaca JavaScript
        'samesite' => 'Lax',             // tidak ikut terkirim dari situs lain
    ]);
    session_start();
}


// ------------------------------------------------------------------
// 2. Respons JSON
// ------------------------------------------------------------------

function kirimJson($kodeHttp, $status, $pesan, $data = null, $galat = null, $kode = null)
{
    http_response_code($kodeHttp);

    $isi = ['status' => $status, 'pesan' => $pesan];
    if ($data !== null) {
        $isi['data'] = $data;
    }
    if ($galat !== null) {
        $isi['galat'] = $galat;
    }
    if ($kode !== null) {
        $isi['kode'] = $kode;
    }

    echo json_encode($isi, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
    exit;
}

function sukses($data = null, $pesan = 'Berhasil', $kodeHttp = 200)
{
    kirimJson($kodeHttp, 'sukses', $pesan, $data);
}

function gagal($kodeHttp, $pesan, $galat = null, $kode = null)
{
    kirimJson($kodeHttp, 'gagal', $pesan, null, $galat, $kode);
}


// ------------------------------------------------------------------
// 3. Membaca permintaan
// ------------------------------------------------------------------

// Metode yang diizinkan untuk endpoint ini. Mengembalikan metode yang dipakai.
function wajibMetode(array $boleh)
{
    $metode = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if (!in_array($metode, $boleh, true)) {
        header('Allow: ' . implode(', ', $boleh));
        gagal(405, 'Metode ' . $metode . ' tidak diizinkan.');
    }

    // Permintaan yang mengubah data harus datang dari JavaScript aplikasi ini.
    // Header khusus ini tidak bisa dikirim oleh form dari situs lain (perlindungan CSRF).
    if ($metode !== 'GET' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'fetch') {
        gagal(403, 'Permintaan ditolak.');
    }

    return $metode;
}

// Membaca isi permintaan berformat JSON menjadi array
function bacaJson()
{
    $tipe = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($tipe, 'application/json') !== 0) {
        gagal(415, 'Data harus dikirim sebagai JSON.');
    }

    $mentah = file_get_contents('php://input');
    if ($mentah === false || strlen($mentah) > 20000) {
        gagal(413, 'Data yang dikirim terlalu besar.');
    }

    $data = json_decode($mentah, true);
    if (!is_array($data)) {
        gagal(400, 'Format data tidak valid.');
    }

    return $data;
}


// ------------------------------------------------------------------
// 4. Login dan peran
// ------------------------------------------------------------------

function peranDariJabatan($jabatan)
{
    return $jabatan === 'Bendahara' ? 'bendahara' : 'anggota';
}

// Pengguna yang sedang masuk (diambil ulang dari database), atau null
function penggunaSaatIni()
{
    if (empty($_SESSION['id_anggota'])) {
        return null;
    }

    $stmt = ambilKoneksi()->prepare(
        'SELECT id_anggota, nim, nama, jabatan, kelas, wajib_ganti_sandi FROM anggota WHERE id_anggota = ?'
    );
    $stmt->execute([(int) $_SESSION['id_anggota']]);
    $baris = $stmt->fetch();

    if ($baris === false) {
        // akun sudah dihapus: sesi tidak berlaku lagi
        $_SESSION = [];
        return null;
    }

    return $baris;
}

// $bolehBelumGanti = true hanya dipakai oleh endpoint ganti kata sandi, cek sesi, dan keluar.
// Selama pengguna masih wajib mengganti kata sandi, semua endpoint lain menjawab 403.
function wajibLogin($bolehBelumGanti = false)
{
    $pengguna = penggunaSaatIni();
    if ($pengguna === null) {
        gagal(401, 'Sesi berakhir. Silakan masuk kembali.');
    }

    if (!$bolehBelumGanti && (int) $pengguna['wajib_ganti_sandi'] === 1) {
        gagal(403, 'Ganti kata sandi terlebih dahulu sebelum memakai aplikasi.', null, 'wajib_ganti_sandi');
    }
    return $pengguna;
}

function wajibBendahara()
{
    $pengguna = wajibLogin();
    if (peranDariJabatan($pengguna['jabatan']) !== 'bendahara') {
        gagal(403, 'Hanya Bendahara yang boleh mengubah data.');
    }
    return $pengguna;
}


// ------------------------------------------------------------------
// 5. Validasi input
// ------------------------------------------------------------------

// Mengambil teks dari input: dipaksa menjadi string, spasi pinggir dibuang,
// karakter kontrol dihapus. (Tidak ada escape HTML di sini: output ditampilkan
// browser lewat textContent / esc(), dan SQL memakai prepared statement.)
function bersihkanTeks($nilai)
{
    if (!is_string($nilai) && !is_int($nilai) && !is_float($nilai)) {
        return '';
    }
    $teks = trim((string) $nilai);
    return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $teks);
}

// Panjang teks dalam huruf (bukan byte), supaya huruf berakson dihitung benar
function panjangTeks($teks)
{
    return preg_match_all('/./us', $teks);
}

function tanggalValid($teks)
{
    if (!is_string($teks) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $teks)) {
        return false;
    }
    $d = DateTime::createFromFormat('Y-m-d', $teks);
    return $d !== false
        && $d->format('Y-m-d') === $teks
        && $teks >= '2000-01-01'
        && $teks <= '2100-12-31';
}

function bulanValid($teks)
{
    return is_string($teks) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $teks) === 1;
}

// Nominal rupiah: angka lebih dari 0 dan muat di DECIMAL(10,2). Mengembalikan angka atau null.
// Yang diterima: angka JSON (10000) atau teks angka polos ("10000" / "10000.50").
// Teks berformat ribuan seperti "10.000" DITOLAK karena bisa terbaca sebagai 10,00.
function bacaNominal($nilai)
{
    if (is_string($nilai)) {
        $nilai = trim($nilai);
        if (!preg_match('/^\d{1,8}(\.\d{1,2})?$/', $nilai)) {
            return null;
        }
    } elseif (!is_int($nilai) && !is_float($nilai)) {
        return null;
    }

    $angka = round((float) $nilai, 2);
    if (!is_finite($angka) || $angka <= 0 || $angka > 99999999.99) {
        return null;
    }
    return $angka;
}

// Bilangan bulat positif dari input (id), atau 0 kalau tidak valid
function bacaId($nilai)
{
    if (is_int($nilai)) {
        return $nilai > 0 ? $nilai : 0;
    }
    if (is_string($nilai) && preg_match('/^[1-9]\d{0,9}$/', $nilai)) {
        return (int) $nilai;
    }
    return 0;
}

// Kalau ada kolom yang salah, hentikan dengan respons 422 berisi pesan per kolom
function tolakJikaAdaGalat(array $galat)
{
    if (count($galat) > 0) {
        gagal(422, 'Data belum valid. Periksa kembali isian.', $galat);
    }
}

// Aturan kata sandi baru. Mengembalikan pesan salah, atau null kalau memenuhi syarat.
//   - 8 sampai 72 karakter (bcrypt hanya membaca 72 karakter pertama)
//   - mengandung huruf dan angka
//   - tidak sama dengan NIM
function periksaKataSandiBaru($baru, $nim)
{
    if (!is_string($baru) || $baru === '') {
        return 'Kata sandi baru wajib diisi';
    }
    if (strlen($baru) < 8) {
        return 'Kata sandi minimal 8 karakter';
    }
    if (strlen($baru) > 72) {
        return 'Kata sandi maksimal 72 karakter';
    }
    if ($baru === $nim) {
        return 'Kata sandi tidak boleh sama dengan NIM';
    }
    if (!preg_match('/[A-Za-z]/', $baru) || !preg_match('/\d/', $baru)) {
        return 'Kata sandi harus mengandung huruf dan angka';
    }
    return null;
}

// Daftar jabatan dan periode yang diizinkan
function daftarJabatan()
{
    return ['Anggota', 'Ketua Kelas', 'Sekretaris', 'Bendahara'];
}

function daftarPeriode()
{
    return ['Per Bulan', 'Per Semester'];
}

// Rentang bulan semester yang memuat kode bulan, contoh '2026-10' -> ['2026-09', '2027-02'].
// Data semester diambil dari tabel semester (diatur Bendahara), bukan ditulis tetap di kode.
// Mengembalikan null kalau belum ada semester yang memuat bulan itu.
function rentangSemester($pdo, $kodeBulan)
{
    $stmt = $pdo->prepare(
        "SELECT DATE_FORMAT(tanggal_mulai, '%Y-%m') AS awal, DATE_FORMAT(tanggal_akhir, '%Y-%m') AS akhir
           FROM semester
          WHERE DATE_FORMAT(tanggal_mulai, '%Y-%m') <= ? AND DATE_FORMAT(tanggal_akhir, '%Y-%m') >= ?
          ORDER BY tanggal_mulai
          LIMIT 1"
    );
    $stmt->execute([$kodeBulan, $kodeBulan]);
    $baris = $stmt->fetch();

    return $baris ? [$baris['awal'], $baris['akhir']] : null;
}

// Tanggal mulai dan akhir semester untuk ringkasan dasbor pada bulan tertentu.
// Urutan: semester yang memuat bulan itu, lalu semester terakhir yang sudah mulai, lalu semester pertama.
// Kalau tabel semester kosong, dipakai bulan itu sendiri.
function semesterUntukBulan($pdo, $kodeBulan)
{
    $hari = $kodeBulan . '-01';
    $kueri = [
        ['SELECT tanggal_mulai, tanggal_akhir FROM semester WHERE tanggal_mulai <= ? AND tanggal_akhir >= ? ORDER BY tanggal_mulai LIMIT 1', [$hari, $hari]],
        ['SELECT tanggal_mulai, tanggal_akhir FROM semester WHERE tanggal_mulai <= ? ORDER BY tanggal_mulai DESC LIMIT 1', [$hari]],
        ['SELECT tanggal_mulai, tanggal_akhir FROM semester ORDER BY tanggal_mulai LIMIT 1', []],
    ];
    foreach ($kueri as $k) {
        $stmt = $pdo->prepare($k[0]);
        $stmt->execute($k[1]);
        $baris = $stmt->fetch();
        if ($baris) {
            return [$baris['tanggal_mulai'], $baris['tanggal_akhir']];
        }
    }

    return [$hari, date('Y-m-t', strtotime($hari))];
}

function bentukSemester($b)
{
    return [
        'id'    => (int) $b['id_semester'],
        'nama'  => $b['nama'],
        'mulai' => $b['tanggal_mulai'],
        'akhir' => $b['tanggal_akhir'],
    ];
}


// ------------------------------------------------------------------
// 6. Bentuk data untuk dikirim ke JavaScript
// ------------------------------------------------------------------

function bentukAnggota($b)
{
    return [
        'nim'     => $b['nim'],
        'nama'    => $b['nama'],
        'jabatan' => $b['jabatan'],
        'kelas'   => $b['kelas'],
    ];
}

function bentukJenisIuran($b)
{
    return [
        'id'      => (int) $b['id_iuran'],
        'nama'    => $b['nama_iuran'],
        'nominal' => (float) $b['nominal'],
        'periode' => $b['periode'],
    ];
}

function bentukPembayaran($b)
{
    return [
        'id'         => (int) $b['id_bayar'],
        'tanggal'    => $b['tanggal'],
        'nim'        => $b['nim'],
        'idJenis'    => (int) $b['id_iuran'],
        'bulanIuran' => $b['bulan_iuran'],
        'keterangan' => $b['keterangan'] === null ? '' : $b['keterangan'],
        'nominal'    => (float) $b['nominal'],
    ];
}

function bentukPengeluaran($b)
{
    return [
        'id'         => (int) $b['id_keluar'],
        'tanggal'    => $b['tanggal'],
        'keperluan'  => $b['keperluan'],
        'keterangan' => $b['keterangan'] === null ? '' : $b['keterangan'],
        'nominal'    => (float) $b['nominal'],
    ];
}

// Satu pembayaran lengkap dengan NIM anggotanya (untuk respons setelah simpan)
function ambilPembayaran($idBayar)
{
    $stmt = ambilKoneksi()->prepare(
        'SELECT p.id_bayar, p.tanggal, a.nim, p.id_iuran, p.bulan_iuran, p.keterangan, p.nominal
           FROM pembayaran p
           JOIN anggota a ON a.id_anggota = p.id_anggota
          WHERE p.id_bayar = ?'
    );
    $stmt->execute([$idBayar]);
    $baris = $stmt->fetch();
    return $baris === false ? null : bentukPembayaran($baris);
}
