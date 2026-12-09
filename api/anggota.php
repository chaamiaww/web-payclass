<?php
// ===== api/anggota.php =====  (FR-01: CRUD anggota, hanya Bendahara)
//   POST   body: { nim, nama, jabatan, kelas }   -> tambah
//   PUT    body: { nim, nama, jabatan, kelas }   -> ubah (NIM sebagai penanda, tidak berubah)
//   DELETE ?nim=3312601044                       -> hapus
//   POST   ?aksi=reset-sandi  body: { nim }     -> kata sandi dikembalikan ke NIM dan wajib diganti lagi
// Kata sandi awal anggota baru = NIM-nya (disimpan sebagai hash), dan wajib diganti saat pertama masuk.

require_once __DIR__ . '/../config/helper.php';
mulaiApi();

$metode = wajibMetode(['POST', 'PUT', 'DELETE']);
$bendahara = wajibBendahara();
$pdo = ambilKoneksi();

// Mencari satu anggota dari NIM
function cariAnggotaDb($pdo, $nim)
{
    $stmt = $pdo->prepare('SELECT id_anggota, nim, nama, jabatan, kelas FROM anggota WHERE nim = ?');
    $stmt->execute([$nim]);
    return $stmt->fetch();
}

// Memeriksa isian dan mengembalikan data bersih. Berhenti dengan 422 kalau ada yang salah.
function periksaAnggota($data)
{
    $galat = [];

    $nim     = bersihkanTeks($data['nim'] ?? '');
    $nama    = bersihkanTeks($data['nama'] ?? '');
    $jabatan = bersihkanTeks($data['jabatan'] ?? '');
    $kelas   = bersihkanTeks($data['kelas'] ?? '');

    if ($nim === '') {
        $galat['nim'] = 'Kolom ini wajib diisi';
    } elseif (!preg_match('/^\d{10}$/', $nim)) {
        $galat['nim'] = 'NIM harus berupa 10 digit angka';
    }

    if ($nama === '') {
        $galat['nama'] = 'Kolom ini wajib diisi';
    } elseif (panjangTeks($nama) > 100) {
        $galat['nama'] = 'Nama maksimal 100 huruf';
    }

    if (!in_array($jabatan, daftarJabatan(), true)) {
        $galat['jabatan'] = 'Jabatan tidak valid';
    }

    if ($kelas === '') {
        $kelas = ambilPengaturan()['kelas'];
    } elseif (panjangTeks($kelas) > 20) {
        $galat['kelas'] = 'Kelas maksimal 20 huruf';
    }

    tolakJikaAdaGalat($galat);
    return ['nim' => $nim, 'nama' => $nama, 'jabatan' => $jabatan, 'kelas' => $kelas];
}


// Reset kata sandi anggota yang lupa: kembali ke NIM dan wajib diganti saat masuk berikutnya
if ($metode === 'POST' && ($_GET['aksi'] ?? '') === 'reset-sandi') {
    $data = bacaJson();
    $nim = bersihkanTeks($data['nim'] ?? '');

    if (!preg_match('/^\d{10}$/', $nim)) {
        gagal(400, 'NIM tidak valid.');
    }

    $anggota = cariAnggotaDb($pdo, $nim);
    if ($anggota === false) {
        gagal(404, 'Anggota tidak ditemukan.');
    }

    if ((int) $anggota['id_anggota'] === (int) $bendahara['id_anggota']) {
        gagal(409, 'Kata sandi akun sendiri diganti lewat menu Ganti Kata Sandi.');
    }

    $stmt = $pdo->prepare('UPDATE anggota SET password_hash = ?, wajib_ganti_sandi = 1 WHERE id_anggota = ?');
    $stmt->execute([password_hash($nim, PASSWORD_DEFAULT), $anggota['id_anggota']]);

    sukses(['nim' => $nim], 'Kata sandi direset ke NIM. Anggota wajib menggantinya saat masuk.');
}


if ($metode === 'POST') {
    $d = periksaAnggota(bacaJson());

    if (cariAnggotaDb($pdo, $d['nim']) !== false) {
        gagal(409, 'NIM ini sudah terdaftar.', ['nim' => 'NIM ini sudah terdaftar']);
    }

    try {
        $stmt = $pdo->prepare(
            'INSERT INTO anggota (nim, nama, kelas, jabatan, password_hash) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$d['nim'], $d['nama'], $d['kelas'], $d['jabatan'], password_hash($d['nim'], PASSWORD_DEFAULT)]);
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) === 1062) {      // dua permintaan bersamaan dengan NIM sama
            gagal(409, 'NIM ini sudah terdaftar.', ['nim' => 'NIM ini sudah terdaftar']);
        }
        throw $e;
    }

    sukses($d, 'Data berhasil disimpan', 201);
}


if ($metode === 'PUT') {
    $d = periksaAnggota(bacaJson());

    $lama = cariAnggotaDb($pdo, $d['nim']);
    if ($lama === false) {
        gagal(404, 'Anggota tidak ditemukan.');
    }

    // akun yang sedang dipakai tidak boleh kehilangan akses Bendahara dari sini
    if ((int) $lama['id_anggota'] === (int) $bendahara['id_anggota'] && $d['jabatan'] !== $lama['jabatan']) {
        gagal(409, 'Jabatan akun yang sedang masuk tidak dapat diubah.', ['jabatan' => 'Tidak dapat diubah untuk akun yang sedang masuk']);
    }

    $stmt = $pdo->prepare('UPDATE anggota SET nama = ?, kelas = ?, jabatan = ? WHERE id_anggota = ?');
    $stmt->execute([$d['nama'], $d['kelas'], $d['jabatan'], $lama['id_anggota']]);

    sukses($d, 'Data berhasil diubah');
}


// DELETE
$nim = bersihkanTeks($_GET['nim'] ?? '');
if (!preg_match('/^\d{10}$/', $nim)) {
    gagal(400, 'NIM tidak valid.');
}

$anggota = cariAnggotaDb($pdo, $nim);
if ($anggota === false) {
    gagal(404, 'Anggota tidak ditemukan.');
}

if ((int) $anggota['id_anggota'] === (int) $bendahara['id_anggota']) {
    gagal(409, 'Akun yang sedang masuk tidak dapat dihapus.');
}

// aturan: anggota yang sudah punya transaksi tidak boleh dihapus
$stmt = $pdo->prepare('SELECT COUNT(*) FROM pembayaran WHERE id_anggota = ?');
$stmt->execute([$anggota['id_anggota']]);
if ((int) $stmt->fetchColumn() > 0) {
    gagal(409, 'Tidak dapat dihapus karena sudah dipakai oleh transaksi.');
}

try {
    $stmt = $pdo->prepare('DELETE FROM anggota WHERE id_anggota = ?');
    $stmt->execute([$anggota['id_anggota']]);
} catch (PDOException $e) {
    if (($e->errorInfo[1] ?? 0) === 1451) {          // foreign key menolak
        gagal(409, 'Tidak dapat dihapus karena sudah dipakai oleh transaksi.');
    }
    throw $e;
}

sukses(['nim' => $nim], 'Data berhasil dihapus');
