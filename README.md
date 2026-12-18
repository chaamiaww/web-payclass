# PayClass

Aplikasi web pengelolaan iuran kas kelas. Proyek PBL Kelompok 7 (PBLIF1-PB07), Jurusan Teknik Informatika, Politeknik Negeri Batam. Sesuai modul **PRO-07: Aplikasi Pengelolaan Iuran Kas Kelas**.

PayClass membantu bendahara mencatat iuran dan pengeluaran kas kelas, sementara anggota bisa melihat saldo kas, status iuran, dan riwayat pembayarannya sendiri. Saldo, rekap, tunggakan, dan status iuran dihitung otomatis oleh **query SQL** dari data transaksi di database.

> **Status:** tampilan lengkap dan terhubung ke **PHP + MySQL**. Data tersimpan di database relasional (bukan lagi di browser).

## Fitur

### Bendahara (pengelola data)

| Halaman | Fungsi | Kode modul |
|---|---|---|
| Dasbor | Kartu saldo, pemasukan, pengeluaran, dan tunggakan; grafik per bulan; status iuran bulan ini; transaksi terbaru | FR-06 |
| Data Anggota | Tambah, ubah, hapus, dan cari anggota (NIM 10 digit, tidak boleh kembar); tombol **Reset Kata Sandi** untuk anggota yang lupa | FR-01 |
| Jenis Iuran | Tambah, ubah, hapus, dan cari jenis iuran dengan nominal dan periode (per bulan / per semester) | FR-02 |
| Data Transaksi | Catat, ubah, hapus pemasukan (pembayaran iuran) dan pengeluaran kas; cari dan filter berdasarkan kata kunci, anggota, jenis, dan tanggal | FR-03, FR-04, FR-05 |
| Laporan | Rekap per bulan dan semester, buku kas dengan saldo berjalan, status iuran anggota (Lunas / Belum Bayar) | FR-07 |

### Anggota (hanya lihat)

| Halaman | Fungsi |
|---|---|
| Dasbor Anggota | Saldo kas kelas, status iuran dan tunggakan sendiri, lima pembayaran terbaru, pengeluaran kas kelas |
| Riwayat Iuran | Riwayat pembayaran sendiri dengan filter semester dan jenis iuran, serta status iuran per bulan |

### Semua pengguna yang sudah masuk

- **Profil:** buka lewat kotak nama di pojok kanan atas, lalu pilih *Profil*. Menampilkan data diri akun yang sedang masuk.
- **Ganti Kata Sandi:** juga lewat kotak nama. Akun yang masih memakai kata sandi awal **wajib** menggantinya saat pertama masuk.
- **Keluar:** lewat kotak nama yang sama.

### Halaman depan (sebelum masuk)

Beranda, Profil Pengembang, Kontak (formulir tersimpan di tabel `pesan_kontak`), lalu Masuk.

Hak akses ditentukan dari **jabatan** di Data Anggota. Jabatan **Bendahara** masuk sebagai pengelola. Jabatan **Ketua Kelas**, **Sekretaris**, dan **Anggota** masuk sebagai anggota. Hak akses dicek **di server (PHP)**: anggota tidak bisa mengubah data walaupun memanggil API langsung.

### Aturan yang dijaga sistem

Dicek di JavaScript (agar cepat terlihat) **dan** di PHP (yang menentukan):

- Kolom wajib terisi, NIM berupa 10 digit angka, dan nominal lebih dari nol.
- Nama jenis iuran tidak boleh kembar.
- Anggota atau jenis iuran yang sudah dipakai transaksi tidak bisa dihapus (juga dijaga foreign key `ON DELETE RESTRICT`).
- Pembayaran ganda ditolak: iuran bulanan sekali per bulan, iuran semesteran sekali per semester.
- Akun yang sedang masuk tidak bisa dihapus atau diubah jabatannya.
- Peringatan muncul jika pengeluaran melebihi saldo kas.
- Hapus data selalu meminta konfirmasi, dan setiap simpan, ubah, hapus menampilkan notifikasi berhasil atau gagal.
- Pencarian yang tidak menemukan data menampilkan "Data tidak ditemukan".

## Teknologi

- **Frontend:** HTML, CSS, dan JavaScript murni (tanpa framework), memakai `fetch` untuk memanggil API
- **Backend:** PHP 8.0+ dengan **PDO** dan prepared statement
- **Database:** **MySQL 8.0+** atau **MariaDB 10.2+** (butuh *window function* untuk saldo berjalan di buku kas). Diuji pada MariaDB 10.11 dan PHP 8.3.
- **Server lokal:** Laragon (atau XAMPP)

## Cara menjalankan (Laragon)

1. **Salin proyek** ke folder web Laragon, misalnya `C:\laragon\www\payclass\`.
2. **Nyalakan** Apache dan MySQL di Laragon (tombol *Start All*).
3. **Buat database:** buka phpMyAdmin (atau HeidiSQL), tab *SQL*, tempel isi `database/skema.sql`, lalu jalankan. Berkas ini membuat database `payclass`, semua tabel, dan data uji. Atau lewat terminal:
   ```
   mysql -u root < database/skema.sql
   ```
4. **Cek koneksi:** buka `config/konfigurasi.php`. Bawaan Laragon (user `root`, tanpa kata sandi) sudah sesuai. Ubah kalau berbeda.
5. **Buka** `http://localhost/payclass/` di browser.

> Aplikasi **tidak bisa** dibuka dengan klik dua kali pada `index.html` (alamat `file://`), karena PHP butuh server. Kalau dibuka seperti itu akan muncul pesan "Aplikasi harus dibuka lewat server".

### Akun contoh

Kata sandi awal semua akun contoh **sama dengan NIM-nya** (di database tersimpan sebagai hash bcrypt, bukan teks asli). **Saat pertama masuk, aplikasi memaksa kamu membuat kata sandi baru** sebelum bisa memakai fitur apa pun. Aturan kata sandi baru: minimal 8 karakter, mengandung huruf dan angka, dan tidak boleh sama dengan NIM.

| Peran | NIM | Kata sandi | Nama |
|---|---|---|---|
| Bendahara | `3312601045` | `3312601045` | Charisa Dwi Putri |
| Anggota (Ketua Kelas) | `3312601044` | `3312601044` | Ariel |
| Anggota (Sekretaris) | `3312601047` | `3312601047` | Siti Aminah |
| Anggota | `3312601046` | `3312601046` | Budi Utomo |

Anggota baru yang ditambahkan Bendahara juga mendapat kata sandi awal = NIM-nya dan wajib menggantinya saat pertama masuk.

**Anggota lupa kata sandi?** Bendahara membuka *Data Anggota* dan menekan tombol **Reset Kata Sandi** pada baris anggota itu. Kata sandinya kembali ke NIM dan wajib diganti lagi saat masuk. Bendahara tidak pernah melihat kata sandi anggota.

**Catatan untuk demo:** setelah akun contoh ganti kata sandi, kata sandinya tidak lagi sama dengan NIM. Kembalikan ke kondisi awal dengan menjalankan ulang `database/skema.sql`.

Data uji: 15 anggota, 3 jenis iuran, 82 pembayaran, dan 15 pengeluaran (Semester Genap 2025/2026 dan Ganjil 2026/2027). Saldo awal: Rp 120.000.

### Mengembalikan data awal

Jalankan ulang `database/skema.sql`. Berkas itu menghapus tabel lama dan membuatnya kembali beserta data uji.

### Database sudah terlanjur dibuat dari versi lama?

Jangan hapus datanya. Cukup jalankan `database/migrasi-ganti-sandi.sql` sekali. Berkas itu menambah kolom `wajib_ganti_sandi`, dan semua akun yang ada diminta mengganti kata sandi saat masuk berikutnya.

### Kalau ada masalah

| Pesan | Penyebab dan solusi |
|---|---|
| "Aplikasi harus dibuka lewat server" | Halaman dibuka dari `file://`. Buka lewat `http://localhost/payclass/`. |
| "Tidak dapat terhubung ke server" | Apache belum menyala, atau folder proyek salah tempat. |
| "Tidak dapat terhubung ke database" | MySQL belum menyala, `skema.sql` belum dijalankan, atau pengaturan di `config/konfigurasi.php` keliru. |
| "Terjadi kesalahan pada server" saat membuka Laporan atau Dasbor | Versi MySQL terlalu lama (butuh 8.0+ atau MariaDB 10.2+). Lihat log PHP untuk pesan aslinya. |
| "NIM atau kata sandi salah" | Kata sandi awal = NIM (kalau belum pernah diganti). Lima kali salah berturut-turut mengunci login satu menit. |
| "Ganti kata sandi terlebih dahulu" | Akun masih memakai kata sandi awal. Ikuti halaman ganti kata sandi yang muncul. |
| Font atau ikon tidak tampil | Kebijakan keamanan (CSP) di `.htaccess` memblokirnya. Hapus satu baris `Content-Security-Policy` di `.htaccess`. |
| Kolom `wajib_ganti_sandi` tidak ditemukan | Database dibuat dari versi lama. Jalankan `database/migrasi-ganti-sandi.sql`. |

## Rancangan database

Tabel minimum sesuai modul PRO-07, ditambah beberapa atribut:

```
anggota      id_anggota PK AI, nim UNIQUE, nama, kelas, + jabatan, password_hash, wajib_ganti_sandi
jenis_iuran  id_iuran PK AI, nama_iuran UNIQUE, nominal DECIMAL(10,2), periode
pembayaran   id_bayar PK AI, id_anggota FK, id_iuran FK, tanggal, nominal, keterangan, + bulan_iuran
pengeluaran  id_keluar PK AI, tanggal, keperluan, nominal, keterangan
pesan_kontak id_pesan PK AI, nama, email, pesan, dibuat_pada      (tambahan, untuk halaman Kontak)
```

- `pembayaran` memakai foreign key ke `anggota` dan `jenis_iuran` dengan `ON DELETE RESTRICT`.
- Nominal wajib lebih dari 0 (`CHECK`), jabatan dan periode dibatasi nilainya (`CHECK`).
- Aplikasi mengelola **satu kelas** (IF-1B), sesuai modul. Kelas hanya atribut `anggota.kelas`.
- Laporan dan dasbor dihitung dari isi tabel oleh query SQL, bukan angka yang diketik manual (lihat bagian *Perhitungan laporan di SQL*).

## Perhitungan laporan di SQL

Semua angka rekap dihitung oleh database, bukan oleh JavaScript. Fungsinya ada di `config/laporan.php`, dan dipanggil oleh `api/data.php` (dasbor) dan `api/laporan.php` (halaman Laporan dan Riwayat).

| Angka | Teknik SQL | Fungsi PHP |
|---|---|---|
| Saldo kas, total pemasukan, total pengeluaran | `SUM()` dengan `BETWEEN` pada kolom `tanggal` | `totalMasuk`, `totalKeluar`, `saldoRentang` |
| Saldo awal semester | `SUM()` untuk semua tanggal sebelum semester dimulai | `saldoAwalSebelum` |
| Rekap per bulan | `UNION ALL` pembayaran dan pengeluaran, lalu `GROUP BY` bulan | `rekapPerBulan` |
| Rekap per semester | `SUM()` per rentang semester | `rekapPerSemester` |
| Buku kas dan saldo berjalan | `UNION ALL` dan window function `SUM() OVER (ORDER BY ...)` | `bukuKas` |
| Status Lunas / Belum Bayar, tunggakan | subquery `EXISTS` ke tabel pembayaran | `statusIuran` |
| Total pembayaran anggota | `SUM()` dan `COUNT()` dengan filter anggota dan jenis | `api/laporan.php?aksi=total-saya` |

JavaScript hanya meminta angkanya lewat `fetch` lalu menampilkannya. Semua parameter (tanggal, NIM, id) diperiksa dan dikirim sebagai parameter prepared statement.

## API (folder `api/`)

Semua respons berbentuk JSON: `{ "status": "sukses" | "gagal", "pesan": "...", "data": ..., "galat": { kolom: pesan } }`.

| Endpoint | Metode | Fungsi | Akses |
|---|---|---|---|
| `auth.php?aksi=masuk` | POST | Masuk (NIM + kata sandi) | Umum |
| `auth.php?aksi=keluar` | POST | Keluar | Login |
| `auth.php?aksi=saya` | GET | Data pengguna yang sedang masuk (dan apakah wajib ganti kata sandi) | Login |
| `auth.php?aksi=ganti-sandi` | POST | Ganti kata sandi sendiri (sandi lama + sandi baru) | Login |
| `data.php?bulan=&mulai=&akhir=` | GET | Semua data untuk halaman, ditambah ringkasan dasbor yang dihitung SQL (saldo, total semester, per bulan, tunggakan) | Login |
| `laporan.php?mulai=&akhir=&nim=&rentang[]=` | GET | Laporan kas: kartu, rekap per bulan, rekap per semester, buku kas dengan saldo berjalan | Login |
| `laporan.php?aksi=status&idJenis=&bulan=` | GET | Status Lunas / Belum Bayar tiap anggota | Login |
| `laporan.php?aksi=total-saya` | GET | Total pembayaran milik pengguna yang sedang masuk (Riwayat Iuran) | Login |
| `anggota.php` | POST / PUT / DELETE | CRUD anggota | Bendahara |
| `anggota.php?aksi=reset-sandi` | POST | Kembalikan kata sandi anggota ke NIM dan wajib ganti | Bendahara |
| `jenis-iuran.php` | POST / PUT / DELETE | CRUD jenis iuran | Bendahara |
| `pembayaran.php` | POST / PUT / DELETE | CRUD pembayaran iuran | Bendahara |
| `pengeluaran.php` | POST / PUT / DELETE | CRUD pengeluaran kas | Bendahara |
| `kontak.php` | POST | Kirim pesan dari halaman Kontak | Umum |

Kode HTTP yang dipakai: 200/201 berhasil, 400 permintaan salah, 401 belum masuk, 403 tidak berhak (atau wajib ganti kata sandi, dengan `"kode": "wajib_ganti_sandi"`), 404 tidak ditemukan, 409 bentrok aturan (data kembar, masih dipakai), 422 data tidak valid, 429 terlalu sering, 500/503 kesalahan server.

## Keamanan

- **SQL injection:** semua query memakai prepared statement PDO dengan parameter (`EMULATE_PREPARES = false`). Tidak ada nilai input yang disambung ke teks SQL.
- **Kata sandi:** disimpan dengan `password_hash` (bcrypt), dicek dengan `password_verify`. Pesan gagal login dibuat sama untuk NIM salah maupun kata sandi salah.
- **Kata sandi awal wajib diganti:** selama kolom `wajib_ganti_sandi` bernilai 1, **semua endpoint lain di server menjawab 403**. Pengguna tidak bisa melewatinya dengan mengetik alamat halaman.
- **Aturan kata sandi baru:** 8 sampai 72 karakter, ada huruf dan angka, tidak sama dengan NIM dan tidak sama dengan kata sandi lama. Salah mengetik kata sandi lama dihitung ke batas penguncian login.
- **Reset oleh Bendahara:** hanya mengembalikan ke NIM dan memaksa ganti lagi. Bendahara tidak bisa mereset akunnya sendiri.
- **Sesi:** cookie `HttpOnly` dan `SameSite=Lax`, id sesi diganti saat login (`session_regenerate_id`), login dikunci sementara setelah 5 kali gagal.
- **CSRF:** setiap permintaan yang mengubah data wajib berformat JSON dan membawa header `X-Requested-With`, yang tidak bisa dikirim form dari situs lain.
- **Hak akses:** dicek di server pada setiap endpoint, bukan hanya disembunyikan di tampilan.
- **XSS:** data ditampilkan lewat `textContent` / fungsi `esc()`, bukan disisipkan mentah sebagai HTML.
- **Header keamanan:** `.htaccess` di folder utama memasang `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, dan **Content-Security-Policy** (hanya sumber dari situs sendiri, Google Fonts, dan Boxicons). Respons API mengirim header yang sama dari PHP.
- **Berkas internal:** folder `config/` dan `database/` dilindungi `.htaccess` (Apache) agar tidak bisa dibuka lewat browser. Berkas `.sql`, `.md`, dan `.log` tidak disajikan, dan daftar isi folder dimatikan.
- Error server dicatat di log PHP, dan pengguna hanya melihat pesan umum.

## Struktur berkas

```
index.html / profil.html / kontak.html / 404.html   Halaman depan
login.html / login.js / login.css        Halaman masuk
ganti-sandi.html / ganti-sandi.js        Halaman ganti kata sandi (wajib saat pertama masuk)
profil.js / kontak.js / navigasi.js      Skrip halaman depan
gaya-depan.css                           Gaya halaman depan dan navbar (variabel warna di bagian atas)
foto/                                    Foto pengembang

api.js                                   Penghubung JavaScript ke PHP: panggilApi()
data-kas.js                              Memuat data dari server, perhitungan saldo, tunggakan, status iuran
sesi.js                                  Pembatasan halaman per peran dan tombol Keluar
tema.css / tema.js                       Tema biru bersama untuk halaman dalam

dashboard.html / dashboard*.js           Dasbor Bendahara
data-anggota.html / data-anggota.js      Data Anggota
data-jenis-iuran.html / .js              Jenis Iuran
data-transaksi.html / .js                Data Transaksi
modal-transaksi.js                       Form catat pemasukan dan pengeluaran (dipakai bersama)
laporan.html / laporan.js                Laporan Kas
dashboard-anggota.html / .js             Dasbor Anggota
riwayat-iuran.html / .js                 Riwayat Iuran Anggota
profil-saya.html / profil-saya.js        Profil pengguna yang sedang masuk

config/konfigurasi.php                   Pengaturan koneksi database
config/koneksi.php                       Koneksi PDO
config/helper.php                        Respons JSON, sesi, validasi, pengecekan peran
config/laporan.php                       Query SQL untuk saldo, rekap, buku kas, status iuran
api/*.php                                Endpoint (lihat tabel API)
database/skema.sql                       Skema tabel dan data uji
database/migrasi-ganti-sandi.sql         Menambah kolom wajib_ganti_sandi ke database lama
.htaccess, api/.htaccess                 Header keamanan dan perlindungan folder (Apache)

dashboard.css, konten.css, data-anggota.css   Gaya halaman dalam
background.jpg, logo-payclass.png        Aset gambar
```

## Cara kerja singkat

1. Setiap halaman dalam memanggil `jalankanHalaman(peran, [skrip...])` (di `data-kas.js`).
2. Fungsi itu mengambil semua data dari `api/data.php` (termasuk ringkasan dasbor hasil SQL), mengecek peran, lalu memuat skrip halaman. Halaman Laporan dan Riwayat meminta angkanya ke `api/laporan.php`.
3. Setiap tambah, ubah, hapus dikirim ke endpoint PHP lewat `panggilApi()`. Kalau berhasil, data dimuat ulang dari server, jadi tampilan selalu sama dengan isi database.
4. Kalau server menolak, pesan galat (per kolom atau umum) ditampilkan di form.

## Tim

- **Benediktus Aprilian Lado** (ketua): pembayaran iuran, pengeluaran kas, pencarian dan filter transaksi, rekap kas, dan dasbor
- **Charisa Dwi Putri**: data anggota, jenis iuran, pencarian dan filter anggota dan iuran, serta rekap pembayaran iuran

## Ide pengembangan lanjutan

Pembayaran iuran secara cicilan, dukungan beberapa kelas, serta ekspor laporan ke PDF atau Excel. Kalau dipasang di server sungguhan: pakai HTTPS, buat pengguna database khusus (bukan `root`), dan tambahkan penguncian login per akun atau alamat IP.
