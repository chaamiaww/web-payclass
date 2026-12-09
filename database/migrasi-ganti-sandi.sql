-- ===== database/migrasi-ganti-sandi.sql =====
-- Untuk database payclass yang SUDAH berisi data dari versi sebelumnya.
-- Menambah kolom wajib_ganti_sandi tanpa menghapus data.
-- Semua akun yang sudah ada akan diminta mengganti kata sandi saat masuk berikutnya.
-- Kalau kamu menjalankan ulang skema.sql (data kembali ke data uji), berkas ini TIDAK perlu dijalankan.

USE payclass;

ALTER TABLE anggota
    ADD COLUMN wajib_ganti_sandi TINYINT(1) NOT NULL DEFAULT 1
        COMMENT '1 = harus ganti kata sandi saat masuk berikutnya'
        AFTER password_hash;
