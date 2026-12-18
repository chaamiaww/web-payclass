-- ===== database/skema-kosong.sql =====
-- Sama dengan skema.sql, tetapi tanpa data uji. Akun Bendahara: NIM 3312601045, kata sandi awal = NIM (wajib diganti saat masuk).
-- Skema basis data PayClass (modul PRO-07: Aplikasi Pengelolaan Iuran Kas Kelas).
-- Cara pakai (Laragon / XAMPP): buka phpMyAdmin > tab SQL > tempel isi file ini > Kirim.
-- Atau lewat terminal:  mysql -u root < database/skema.sql
--
-- Tabel minimum dari modul: anggota, jenis_iuran, pembayaran, pengeluaran.
-- Atribut tambahan: anggota.jabatan, password_hash, wajib_ganti_sandi (login), pembayaran.bulan_iuran (rekap per bulan).
-- Tabel tambahan: pesan_kontak (formulir halaman Kontak).
-- Kata sandi awal semua akun contoh = NIM masing-masing (disimpan sebagai hash bcrypt).
-- Semua akun WAJIB mengganti kata sandi saat pertama kali masuk (wajib_ganti_sandi = 1).

CREATE DATABASE IF NOT EXISTS payclass CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE payclass;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS pesan_kontak;
DROP TABLE IF EXISTS semester;
DROP TABLE IF EXISTS pembayaran;
DROP TABLE IF EXISTS pengeluaran;
DROP TABLE IF EXISTS jenis_iuran;
DROP TABLE IF EXISTS anggota;
SET FOREIGN_KEY_CHECKS = 1;


-- 1. Anggota kelas (FR-01) -------------------------------------------------
CREATE TABLE anggota (
    id_anggota    INT          NOT NULL AUTO_INCREMENT,
    nim           VARCHAR(20)  NOT NULL,
    nama          VARCHAR(100) NOT NULL,
    kelas         VARCHAR(20)  NOT NULL,
    jabatan       VARCHAR(20)  NOT NULL DEFAULT 'Anggota',
    password_hash VARCHAR(255) NOT NULL,
    wajib_ganti_sandi TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = harus ganti kata sandi saat masuk berikutnya',
    PRIMARY KEY (id_anggota),
    UNIQUE KEY uq_anggota_nim (nim),
    CONSTRAINT ck_anggota_jabatan CHECK (jabatan IN ('Anggota', 'Ketua Kelas', 'Sekretaris', 'Bendahara'))
) ENGINE = InnoDB;


-- 2. Jenis iuran / tagihan (FR-02) -----------------------------------------
CREATE TABLE jenis_iuran (
    id_iuran   INT           NOT NULL AUTO_INCREMENT,
    nama_iuran VARCHAR(100)  NOT NULL,
    nominal    DECIMAL(10,2) NOT NULL,
    periode    VARCHAR(30)   NOT NULL,
    PRIMARY KEY (id_iuran),
    UNIQUE KEY uq_jenis_nama (nama_iuran),
    CONSTRAINT ck_jenis_nominal CHECK (nominal > 0),
    CONSTRAINT ck_jenis_periode CHECK (periode IN ('Per Bulan', 'Per Semester'))
) ENGINE = InnoDB;


-- 3. Pembayaran iuran = pemasukan (FR-03) ---------------------------------
-- RESTRICT: anggota atau jenis iuran yang sudah dipakai pembayaran tidak bisa dihapus.
CREATE TABLE pembayaran (
    id_bayar    INT           NOT NULL AUTO_INCREMENT,
    id_anggota  INT           NOT NULL,
    id_iuran    INT           NOT NULL,
    tanggal     DATE          NOT NULL,
    nominal     DECIMAL(10,2) NOT NULL,
    keterangan  VARCHAR(150)  NULL,
    bulan_iuran CHAR(7)       NOT NULL COMMENT 'Iuran untuk bulan apa, format YYYY-MM',
    PRIMARY KEY (id_bayar),
    KEY idx_bayar_anggota_iuran (id_anggota, id_iuran, bulan_iuran),
    KEY idx_bayar_tanggal (tanggal),
    CONSTRAINT fk_bayar_anggota FOREIGN KEY (id_anggota) REFERENCES anggota (id_anggota)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_bayar_iuran FOREIGN KEY (id_iuran) REFERENCES jenis_iuran (id_iuran)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT ck_bayar_nominal CHECK (nominal > 0)
) ENGINE = InnoDB;


-- 4. Pengeluaran kas (FR-04) -----------------------------------------------
CREATE TABLE pengeluaran (
    id_keluar  INT           NOT NULL AUTO_INCREMENT,
    tanggal    DATE          NOT NULL,
    keperluan  VARCHAR(150)  NOT NULL,
    nominal    DECIMAL(10,2) NOT NULL,
    keterangan VARCHAR(150)  NULL,
    PRIMARY KEY (id_keluar),
    KEY idx_keluar_tanggal (tanggal),
    CONSTRAINT ck_keluar_nominal CHECK (nominal > 0)
) ENGINE = InnoDB;


-- 5. Pesan dari halaman Kontak (tambahan) -----------------------------------
CREATE TABLE pesan_kontak (
    id_pesan    INT          NOT NULL AUTO_INCREMENT,
    nama        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL,
    pesan       VARCHAR(1000) NOT NULL,
    dibuat_pada TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_pesan)
) ENGINE = InnoDB;


-- ===== Data awal (kosong): hanya akun Bendahara, jenis iuran, dan semester =====

INSERT INTO anggota (nim, nama, kelas, jabatan, password_hash) VALUES
    ('3312601045', 'Charisa Dwi Putri', 'IF-1B', 'Bendahara', '$2y$10$/o2qw5M0Ud6pBa7wcEHmU.YHYNZTUSWQX8/uydPSpL6pIS0FY8.ly');


INSERT INTO jenis_iuran (nama_iuran, nominal, periode) VALUES
    ('Kas Bulanan', 10000, 'Per Bulan'),
    ('Iuran Kegiatan', 20000, 'Per Semester'),
    ('Kas Tambahan', 5000, 'Per Bulan');

-- Semester: Ganjil = September - Februari, Genap = Maret - Agustus.
-- Iuran Per Semester disimpan dengan bulan_iuran = bulan pertama semester (contoh 2026-09).
-- (dikosongkan: isi lewat menu Catat Pemasukan / Catat Pengeluaran)

-- (dikosongkan: isi lewat menu Catat Pemasukan / Catat Pengeluaran)


-- 6. Semester (diatur Bendahara lewat form Catat Pemasukan) ----------------
-- Dipakai untuk iuran Per Semester, laporan, dan riwayat. Tidak ada tanggal semester yang ditulis di kode.
CREATE TABLE semester (
    id_semester   INT         NOT NULL AUTO_INCREMENT,
    nama          VARCHAR(30) NOT NULL,
    tanggal_mulai DATE        NOT NULL,
    tanggal_akhir DATE        NOT NULL,
    PRIMARY KEY (id_semester),
    UNIQUE KEY uq_semester_nama (nama),
    CONSTRAINT ck_semester_tanggal CHECK (tanggal_akhir > tanggal_mulai)
) ENGINE = InnoDB;

INSERT INTO semester (nama, tanggal_mulai, tanggal_akhir) VALUES
    ('Genap 2025/2026',  '2026-03-01', '2026-08-31'),
    ('Ganjil 2026/2027', '2026-09-01', '2027-02-28');
