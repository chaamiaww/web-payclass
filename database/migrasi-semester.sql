-- ===== database/migrasi-semester.sql =====
-- Untuk database payclass yang SUDAH berisi data dari versi sebelumnya.
-- Menambah tabel semester tanpa menghapus data lain. Aman dijalankan lebih dari sekali.
-- Kalau kamu menjalankan ulang skema.sql, berkas ini TIDAK perlu dijalankan.

USE payclass;

CREATE TABLE IF NOT EXISTS semester (
    id_semester   INT         NOT NULL AUTO_INCREMENT,
    nama          VARCHAR(30) NOT NULL,
    tanggal_mulai DATE        NOT NULL,
    tanggal_akhir DATE        NOT NULL,
    PRIMARY KEY (id_semester),
    UNIQUE KEY uq_semester_nama (nama),
    CONSTRAINT ck_semester_tanggal CHECK (tanggal_akhir > tanggal_mulai)
) ENGINE = InnoDB;

INSERT IGNORE INTO semester (nama, tanggal_mulai, tanggal_akhir) VALUES
    ('Genap 2025/2026',  '2026-03-01', '2026-08-31'),
    ('Ganjil 2026/2027', '2026-09-01', '2027-02-28');
