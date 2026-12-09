<?php
// ===== api/auth.php =====
// Login, logout, cek sesi, dan ganti kata sandi.
//   POST ?aksi=masuk        body: { nim, password }               -> membuat sesi
//   POST ?aksi=keluar                                            -> menghapus sesi
//   GET  ?aksi=saya                                              -> data pengguna yang sedang masuk
//   POST ?aksi=ganti-sandi  body: { sandiLama, sandiBaru }       -> ganti kata sandi sendiri
// Kata sandi disimpan sebagai hash (password_hash) dan dicek dengan password_verify.

require_once __DIR__ . '/../config/helper.php';
mulaiApi();

// Hash palsu: dipakai supaya waktu proses sama walaupun NIM tidak ditemukan
const HASH_PALSU = '$2y$10$yCR3Z4.cfE6WAsD48EtPputFMuQzT.ElndgnY/07TkLxDxBw.kBHu';
const BATAS_GAGAL = 5;          // gagal berturut-turut sebelum dikunci
const DURASI_KUNCI = 60;        // detik

$aksi = $_GET['aksi'] ?? '';

if ($aksi === 'saya') {
    wajibMetode(['GET']);
    $pengguna = wajibLogin(true);
    sukses([
        'pengguna'   => bentukAnggota($pengguna),
        'peran'      => peranDariJabatan($pengguna['jabatan']),
        'wajibGanti' => (int) $pengguna['wajib_ganti_sandi'] === 1,
    ]);
}

if ($aksi === 'ganti-sandi') {
    wajibMetode(['POST']);
    $pengguna = wajibLogin(true);      // boleh dipakai walau masih wajib ganti kata sandi
    $data = bacaJson();

    $lama = is_string($data['sandiLama'] ?? null) ? $data['sandiLama'] : '';
    $baru = is_string($data['sandiBaru'] ?? null) ? $data['sandiBaru'] : '';

    $galat = [];
    if ($lama === '') {
        $galat['sandiLama'] = 'Kata sandi lama wajib diisi';
    }
    $pesanBaru = periksaKataSandiBaru($baru, $pengguna['nim']);
    if ($pesanBaru !== null) {
        $galat['sandiBaru'] = $pesanBaru;
    }
    tolakJikaAdaGalat($galat);

    // salah mengetik kata sandi lama dihitung sama seperti salah saat masuk
    if (($_SESSION['kunci_sampai'] ?? 0) > time()) {
        gagal(429, 'Terlalu banyak percobaan. Coba lagi dalam satu menit.');
    }

    $stmt = ambilKoneksi()->prepare('SELECT password_hash FROM anggota WHERE id_anggota = ?');
    $stmt->execute([(int) $pengguna['id_anggota']]);
    $hashLama = (string) $stmt->fetchColumn();

    if (!password_verify(substr($lama, 0, 200), $hashLama)) {
        $_SESSION['gagal_masuk'] = ($_SESSION['gagal_masuk'] ?? 0) + 1;
        if ($_SESSION['gagal_masuk'] >= BATAS_GAGAL) {
            $_SESSION['kunci_sampai'] = time() + DURASI_KUNCI;
            $_SESSION['gagal_masuk'] = 0;
        }
        usleep(400000);
        gagal(422, 'Kata sandi lama salah.', ['sandiLama' => 'Kata sandi lama salah']);
    }

    if (password_verify($baru, $hashLama)) {
        gagal(422, 'Kata sandi baru harus berbeda dari yang lama.', ['sandiBaru' => 'Harus berbeda dari kata sandi lama']);
    }

    $stmt = ambilKoneksi()->prepare('UPDATE anggota SET password_hash = ?, wajib_ganti_sandi = 0 WHERE id_anggota = ?');
    $stmt->execute([password_hash($baru, PASSWORD_DEFAULT), (int) $pengguna['id_anggota']]);

    session_regenerate_id(true);
    $_SESSION['gagal_masuk'] = 0;

    sukses(['peran' => peranDariJabatan($pengguna['jabatan'])], 'Kata sandi berhasil diganti.');
}

if ($aksi === 'keluar') {
    wajibMetode(['POST']);
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $c = session_get_cookie_params();
        setcookie(session_name(), '', time() - 3600, $c['path'], $c['domain'], $c['secure'], $c['httponly']);
    }
    session_destroy();
    sukses(null, 'Berhasil keluar.');
}

if ($aksi === 'masuk') {
    wajibMetode(['POST']);
    $data = bacaJson();

    $nim = bersihkanTeks($data['nim'] ?? '');
    $kataSandi = is_string($data['password'] ?? null) ? $data['password'] : '';

    if ($nim === '' || $kataSandi === '') {
        gagal(422, 'NIM dan kata sandi wajib diisi.');
    }

    // dikunci sementara setelah terlalu banyak percobaan gagal
    if (($_SESSION['kunci_sampai'] ?? 0) > time()) {
        gagal(429, 'Terlalu banyak percobaan. Coba lagi dalam satu menit.');
    }

    $stmt = ambilKoneksi()->prepare(
        'SELECT id_anggota, nim, nama, jabatan, kelas, password_hash, wajib_ganti_sandi FROM anggota WHERE nim = ?'
    );
    $stmt->execute([$nim]);
    $akun = $stmt->fetch();

    $cocok = password_verify(substr($kataSandi, 0, 200), $akun !== false ? $akun['password_hash'] : HASH_PALSU);

    if ($akun === false || !$cocok) {
        $_SESSION['gagal_masuk'] = ($_SESSION['gagal_masuk'] ?? 0) + 1;
        if ($_SESSION['gagal_masuk'] >= BATAS_GAGAL) {
            $_SESSION['kunci_sampai'] = time() + DURASI_KUNCI;
            $_SESSION['gagal_masuk'] = 0;
        }
        usleep(400000);   // memperlambat tebak-tebakan kata sandi
        gagal(401, 'NIM atau kata sandi salah.');
    }

    // berhasil: sesi baru supaya id sesi lama tidak bisa dipakai (anti session fixation)
    session_regenerate_id(true);
    $_SESSION['id_anggota'] = (int) $akun['id_anggota'];
    $_SESSION['gagal_masuk'] = 0;
    unset($_SESSION['kunci_sampai']);

    sukses([
        'pengguna'   => bentukAnggota($akun),
        'peran'      => peranDariJabatan($akun['jabatan']),
        'wajibGanti' => (int) $akun['wajib_ganti_sandi'] === 1,
    ], 'Berhasil masuk.');
}

gagal(404, 'Aksi tidak dikenal.');
