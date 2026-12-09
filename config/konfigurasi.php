<?php
// ===== config/konfigurasi.php =====
// Pengaturan koneksi database. Ubah nilai di bawah sesuai komputermu.
//
// Laragon / XAMPP bawaan: user "root" tanpa kata sandi.
// Nilai juga bisa diisi lewat environment variable (PAYCLASS_DB_HOST, dst.)
// supaya kata sandi tidak perlu ditulis di file ini saat dipakai di server.

return [
    'db_host' => getenv('PAYCLASS_DB_HOST') ?: '127.0.0.1',
    'db_port' => (int) (getenv('PAYCLASS_DB_PORT') ?: 3306),
    'db_nama' => getenv('PAYCLASS_DB_NAME') ?: 'payclass',
    'db_user' => getenv('PAYCLASS_DB_USER') ?: 'root',
    'db_pass' => getenv('PAYCLASS_DB_PASS') !== false ? getenv('PAYCLASS_DB_PASS') : '',

    // Kelas yang dikelola aplikasi ini (modul PRO-07: satu kelas)
    'kelas'   => 'IF-1B',

    // Zona waktu untuk tanggal di sisi PHP
    'zona_waktu' => 'Asia/Jakarta',
];
