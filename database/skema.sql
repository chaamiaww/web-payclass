-- ===== database/skema.sql =====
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


-- ===== Data uji ============================================================

INSERT INTO anggota (nim, nama, kelas, jabatan, password_hash) VALUES
    ('3312601044', 'Ariel', 'IF-1B', 'Ketua Kelas', '$2y$10$AtAcajN0i.deUE9Iix3oteaSGBgFCiqZ5TOmaAHu0xszkrSj5tY5W'),
    ('3312601045', 'Charisa Dwi Putri', 'IF-1B', 'Bendahara', '$2y$10$/o2qw5M0Ud6pBa7wcEHmU.YHYNZTUSWQX8/uydPSpL6pIS0FY8.ly'),
    ('3312601046', 'Budi Utomo', 'IF-1B', 'Anggota', '$2y$10$ZAchjM.GdtsupHGu9s9zEOxymmseiKnVMVnAxRe6ZuNjBqH8SdAGW'),
    ('3312601047', 'Siti Aminah', 'IF-1B', 'Sekretaris', '$2y$10$xBQKAAN9vcZeBLZ.hlfaG.eGVf41tAaTcO1Hf58Ox32cQ/Y1hztCG'),
    ('3312601048', 'Rizky Pratama', 'IF-1B', 'Anggota', '$2y$10$mK1IrR8nTNP3U0Vzt/1V6.PBxfR/uSZVhzkmA0dnaoSX9Egog2F5y'),
    ('3312601049', 'Dewi Lestari', 'IF-1B', 'Anggota', '$2y$10$LCTvT2BxHaQHfiXsVTgrGeASfNWD7AUXfGPU942mJZ1l7bjKvMYhm'),
    ('3312601050', 'Andi Saputra', 'IF-1B', 'Anggota', '$2y$10$GwDJ/58tSrwmUePMoMyIvOcJl6H9bqDppDcP2f7tiAogZ5Qmc2tfm'),
    ('3312601051', 'Nur Halimah', 'IF-1B', 'Anggota', '$2y$10$dpwtzENMD2dD.CPKHCZM9ud0uZErCJhFU93/VEvsUWJpeYxHbA1zW'),
    ('3312601052', 'Fajar Nugroho', 'IF-1B', 'Anggota', '$2y$10$yoMqBk8mw0mb.OC4zqZwfOumIQTIzXZSvDaYo0YN8iyv2kwHYOXCW'),
    ('3312601053', 'Maya Sari', 'IF-1B', 'Anggota', '$2y$10$G5PjyN8U1StleL7PBKA16e2Zg0GMWvKroMGRxczbdPIPSOyqzIweC'),
    ('3312601054', 'Dimas Prasetyo', 'IF-1B', 'Anggota', '$2y$10$M.bsLSRXiv13V3pu9kJU9eNF9KMaeY82fVavsGKraasEdWPYdAipG'),
    ('3312601055', 'Putri Rahayu', 'IF-1B', 'Anggota', '$2y$10$aQ9cRz20g0Jl.byO5DpL6egnEDXXUyYAgrsDskMtvpLn2spm2DVm6'),
    ('3312601056', 'Hendra Wijaya', 'IF-1B', 'Anggota', '$2y$10$7fFB23YH0Hm3gkP54WxOnu3ho0LSuwseM7BCv7grC/GgXhRBcU7ae'),
    ('3312601057', 'Lina Marlina', 'IF-1B', 'Anggota', '$2y$10$zb8qHzACOLAdx8cWD0483OYn6Ap3DqpMbF9VdgzFpuxtkDoqisvou'),
    ('3312601058', 'Yoga Permana', 'IF-1B', 'Anggota', '$2y$10$R5/RbTU1M3HveiswPZu7HuWtlivZKdInP0Shbz2zzOfcTkwIBveIG');

INSERT INTO jenis_iuran (nama_iuran, nominal, periode) VALUES
    ('Kas Bulanan', 10000, 'Per Bulan'),
    ('Iuran Kegiatan', 20000, 'Per Semester'),
    ('Kas Tambahan', 5000, 'Per Bulan');

INSERT INTO pembayaran (id_anggota, id_iuran, tanggal, nominal, keterangan, bulan_iuran) VALUES
    (1, 1, '2026-05-01', 10000, NULL, '2026-05'),
    (2, 1, '2026-05-02', 10000, NULL, '2026-05'),
    (3, 1, '2026-05-03', 10000, NULL, '2026-05'),
    (4, 1, '2026-05-04', 10000, NULL, '2026-05'),
    (5, 1, '2026-05-05', 10000, NULL, '2026-05'),
    (6, 1, '2026-05-06', 10000, NULL, '2026-05'),
    (7, 1, '2026-05-07', 10000, NULL, '2026-05'),
    (8, 1, '2026-05-08', 10000, NULL, '2026-05'),
    (9, 1, '2026-05-09', 10000, NULL, '2026-05'),
    (10, 1, '2026-05-10', 10000, NULL, '2026-05'),
    (11, 1, '2026-05-11', 10000, NULL, '2026-05'),
    (1, 1, '2026-06-01', 10000, NULL, '2026-06'),
    (2, 1, '2026-06-02', 10000, NULL, '2026-06'),
    (3, 1, '2026-06-03', 10000, NULL, '2026-06'),
    (4, 1, '2026-06-04', 10000, NULL, '2026-06'),
    (5, 1, '2026-06-05', 10000, NULL, '2026-06'),
    (6, 1, '2026-06-06', 10000, NULL, '2026-06'),
    (7, 1, '2026-06-07', 10000, NULL, '2026-06'),
    (8, 1, '2026-06-08', 10000, NULL, '2026-06'),
    (9, 1, '2026-06-09', 10000, NULL, '2026-06'),
    (10, 1, '2026-06-10', 10000, NULL, '2026-06'),
    (11, 1, '2026-06-11', 10000, NULL, '2026-06'),
    (12, 1, '2026-06-12', 10000, NULL, '2026-06'),
    (1, 1, '2026-07-01', 10000, NULL, '2026-07'),
    (2, 1, '2026-07-02', 10000, NULL, '2026-07'),
    (3, 1, '2026-07-03', 10000, NULL, '2026-07'),
    (4, 1, '2026-07-04', 10000, NULL, '2026-07'),
    (5, 1, '2026-07-05', 10000, NULL, '2026-07'),
    (6, 1, '2026-07-06', 10000, NULL, '2026-07'),
    (7, 1, '2026-07-07', 10000, NULL, '2026-07'),
    (8, 1, '2026-07-08', 10000, NULL, '2026-07'),
    (9, 1, '2026-07-09', 10000, NULL, '2026-07'),
    (10, 1, '2026-07-10', 10000, NULL, '2026-07'),
    (11, 1, '2026-07-11', 10000, NULL, '2026-07'),
    (12, 1, '2026-07-12', 10000, NULL, '2026-07'),
    (13, 1, '2026-07-13', 10000, NULL, '2026-07'),
    (1, 1, '2026-08-01', 10000, NULL, '2026-08'),
    (2, 1, '2026-08-02', 10000, NULL, '2026-08'),
    (3, 1, '2026-08-03', 10000, NULL, '2026-08'),
    (4, 1, '2026-08-04', 10000, NULL, '2026-08'),
    (5, 1, '2026-08-05', 10000, NULL, '2026-08'),
    (6, 1, '2026-08-06', 10000, NULL, '2026-08'),
    (7, 1, '2026-08-07', 10000, NULL, '2026-08'),
    (8, 1, '2026-08-08', 10000, NULL, '2026-08'),
    (9, 1, '2026-08-09', 10000, NULL, '2026-08'),
    (10, 1, '2026-08-10', 10000, NULL, '2026-08'),
    (11, 1, '2026-08-11', 10000, NULL, '2026-08'),
    (12, 1, '2026-08-12', 10000, NULL, '2026-08'),
    (13, 1, '2026-08-13', 10000, NULL, '2026-08'),
    (1, 1, '2026-09-01', 10000, NULL, '2026-09'),
    (2, 1, '2026-09-02', 10000, NULL, '2026-09'),
    (3, 1, '2026-09-03', 10000, NULL, '2026-09'),
    (4, 1, '2026-09-04', 10000, NULL, '2026-09'),
    (5, 1, '2026-09-05', 10000, NULL, '2026-09'),
    (6, 1, '2026-09-06', 10000, NULL, '2026-09'),
    (7, 1, '2026-09-07', 10000, NULL, '2026-09'),
    (8, 1, '2026-09-08', 10000, NULL, '2026-09'),
    (9, 1, '2026-09-09', 10000, NULL, '2026-09'),
    (10, 1, '2026-09-10', 10000, NULL, '2026-09'),
    (11, 1, '2026-09-11', 10000, NULL, '2026-09'),
    (12, 1, '2026-09-12', 10000, NULL, '2026-09'),
    (1, 1, '2026-10-01', 10000, NULL, '2026-10'),
    (2, 1, '2026-10-02', 10000, NULL, '2026-10'),
    (3, 1, '2026-10-03', 10000, NULL, '2026-10'),
    (4, 1, '2026-10-04', 10000, NULL, '2026-10'),
    (5, 1, '2026-10-05', 10000, NULL, '2026-10'),
    (6, 1, '2026-10-06', 10000, NULL, '2026-10'),
    (7, 1, '2026-10-07', 10000, NULL, '2026-10'),
    (8, 1, '2026-10-08', 10000, NULL, '2026-10'),
    (9, 1, '2026-10-09', 10000, NULL, '2026-10'),
    (1, 2, '2026-08-02', 20000, NULL, '2026-08'),
    (2, 2, '2026-08-03', 20000, NULL, '2026-08'),
    (3, 2, '2026-08-04', 20000, NULL, '2026-08'),
    (4, 2, '2026-08-05', 20000, NULL, '2026-08'),
    (5, 2, '2026-08-06', 20000, NULL, '2026-08'),
    (6, 2, '2026-08-07', 20000, NULL, '2026-08'),
    (7, 2, '2026-08-08', 20000, NULL, '2026-08'),
    (8, 2, '2026-08-09', 20000, NULL, '2026-08'),
    (9, 2, '2026-08-10', 20000, NULL, '2026-08'),
    (10, 2, '2026-08-11', 20000, NULL, '2026-08'),
    (11, 2, '2026-08-12', 20000, NULL, '2026-08'),
    (12, 2, '2026-08-13', 20000, NULL, '2026-08');

INSERT INTO pengeluaran (tanggal, keperluan, nominal, keterangan) VALUES
    ('2026-05-20', 'Alat Tulis', 45000, 'Beli spidol & penghapus'),
    ('2026-05-28', 'Fotokopi', 35000, 'Fotokopi soal latihan'),
    ('2026-06-05', 'Konsumsi', 60000, 'Konsumsi rapat akhir semester'),
    ('2026-06-18', 'Kegiatan Kelas', 80000, 'Perlengkapan perpisahan semester'),
    ('2026-07-02', 'Alat Tulis', 25000, 'Beli penghapus papan tulis'),
    ('2026-07-15', 'Fotokopi', 60000, 'Fotokopi materi'),
    ('2026-07-25', 'Konsumsi', 50000, 'Konsumsi kerja bakti kelas'),
    ('2026-08-14', 'Kegiatan Kelas', 90000, 'Lomba 17 Agustus antar kelas'),
    ('2026-08-20', 'Alat Tulis', 30000, 'Spidol dan kertas HVS'),
    ('2026-09-03', 'Fotokopi', 40000, 'Fotokopi modul praktikum'),
    ('2026-09-10', 'Fotokopi', 70000, 'Cetak tugas kelompok'),
    ('2026-09-22', 'Konsumsi', 55000, 'Konsumsi rapat kelas'),
    ('2026-10-02', 'Alat Tulis', 20000, 'Beli lakban dan stapler'),
    ('2026-10-08', 'Konsumsi', 85000, 'Konsumsi rapat kelas'),
    ('2026-10-15', 'Kegiatan Kelas', 75000, 'Perlengkapan kegiatan kelas');
