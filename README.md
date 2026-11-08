# PayClass
 
Aplikasi web pengelolaan iuran kas kelas. Proyek PBL Kelompok 7 (PBLIF1-PB07), Jurusan Teknik Informatika, Politeknik Negeri Batam.
 
PayClass membantu bendahara mencatat iuran dan pengeluaran kas kelas, sementara anggota bisa melihat saldo kas, status iuran, dan riwayat pembayarannya sendiri. Saldo, tunggakan, dan status iuran dihitung otomatis dari data transaksi.
 
> **Status:** prototipe yang sudah berfungsi. Data masih disimpan sementara di browser (`localStorage`). Tahap berikutnya: penyimpanan diganti dengan PHP dan MySQL.
 
## Fitur
 
### Bendahara (pengelola data)
 
| Halaman | Fungsi |
|---|---|
| Dasbor | Kartu saldo, pemasukan, pengeluaran, dan tunggakan; grafik per bulan; status iuran bulan ini; transaksi terbaru |
| Data Anggota | Tambah, ubah, hapus, dan cari anggota (NIM 10 digit, tidak boleh kembar) |
| Jenis Iuran | Tambah, ubah, hapus, dan cari jenis iuran dengan nominal dan periode (per bulan / per semester) |
| Data Transaksi | Catat, ubah, hapus pemasukan dan pengeluaran; cari dan filter berdasarkan kata kunci, anggota, jenis, dan tanggal |
| Laporan | Rekap per bulan dan semester, buku kas dengan saldo berjalan, status iuran anggota (Lunas / Belum Bayar) |
 
### Anggota (hanya lihat)
 
| Halaman | Fungsi |
|---|---|
| Dasbor Anggota | Saldo kas kelas, status iuran dan tunggakan sendiri, lima pembayaran terbaru, pengeluaran kas kelas |
| Riwayat Iuran | Riwayat pembayaran sendiri dengan filter semester dan jenis iuran, serta status iuran per bulan |
 
Hak akses ditentukan dari **jabatan** di Data Anggota. Jabatan **Bendahara** masuk sebagai pengelola. Jabatan **Ketua Kelas**, **Sekretaris**, dan **Anggota** masuk sebagai anggota. Anggota yang mencoba membuka halaman Bendahara akan otomatis dialihkan ke dasbornya sendiri.
 
### Aturan yang dijaga sistem
 
- Kolom wajib terisi, NIM berupa 10 digit angka, dan nominal lebih dari nol.
- Nama jenis iuran tidak boleh kembar.
- Anggota atau jenis iuran yang sudah dipakai transaksi tidak bisa dihapus.
- Pembayaran ganda ditolak: iuran bulanan sekali per bulan, iuran semesteran sekali per semester.
- Peringatan muncul jika pengeluaran melebihi saldo kas.
- Hapus data selalu meminta konfirmasi.
## Teknologi
 
- HTML, CSS, dan JavaScript (tanpa framework)
- `localStorage` untuk data anggota, jenis iuran, keperluan pengeluaran, dan transaksi
- `sessionStorage` untuk sesi login
- Rencana tahap berikutnya: PHP, MySQL, dan Laragon sebagai server lokal
## Cara menjalankan
 
1. Unduh atau clone repositori ini.
2. Buka file `login.html` di browser (tidak perlu server).
3. Masuk dengan NIM yang terdaftar, lalu isi kata sandi apa saja.
> Login saat ini masih simulasi: sistem hanya memeriksa NIM terdaftar dan kata sandi tidak kosong. Pengecekan kata sandi terenkripsi (hash) akan dibuat pada tahap database.
 
### Akun contoh
 
| Peran | NIM | Nama |
|---|---|---|
| Bendahara | `3312601045` | Charisa Dwi Putri |
| Anggota (Ketua Kelas) | `3312601044` | Ariel |
| Anggota (Sekretaris) | `3312601047` | Siti Aminah |
| Anggota | `3312601046` | Budi Utomo |
 
Data contoh mencakup beberapa anggota dan transaksi untuk Semester Genap 2025/2026 dan Ganjil 2026/2027.
 
### Mengembalikan data awal
 
Karena data tersimpan di browser, data bisa dikembalikan ke kondisi awal dengan menghapus data situs (site data) untuk halaman ini lewat pengaturan browser, atau lewat tab Application di DevTools.
 
## Struktur berkas
 
```
login.html / login.js / login.css        Halaman masuk
sesi.js                                  Sesi login dan pembatasan akses per peran
data-kas.js                              Data awal dan fungsi penyimpanan, perhitungan saldo, tunggakan, dan status iuran
 
dashboard.html / dashboard*.js           Dasbor Bendahara
data-anggota.html / data-anggota.js      Data Anggota
data-jenis-iuran.html / .js              Jenis Iuran
data-transaksi.html / .js                Data Transaksi
modal-transaksi.js                       Form catat pemasukan dan pengeluaran (dipakai bersama)
laporan.html / laporan.js                Laporan Kas
 
dashboard-anggota.html / .js             Dasbor Anggota
riwayat-iuran.html / .js                 Riwayat Iuran Anggota
 
dashboard.css, konten.css, data-anggota.css   Gaya tampilan
background.jpg, logo-payclass.png        Aset gambar
```
 
## Rencana pengembangan
 
1. Membuat database MySQL dan program PHP.
2. Menghubungkan tampilan prototipe dengan backend.
3. Pengujian dan revisi.
4. Publikasi: laporan akhir, poster, video demonstrasi, dan manual book.
Ide pengembangan lanjutan: pengaturan nama kelas agar bisa dipakai kelas lain, pembayaran iuran secara cicilan, serta ekspor laporan ke PDF atau Excel.
 
## Tim
 
- **Benediktus Aprilian Lado** (ketua): pembayaran iuran, pengeluaran kas, pencarian dan filter transaksi, rekap kas, dan dasbor
- **Charisa Dwi Putri**: data anggota, jenis iuran, pencarian dan filter anggota dan iuran, serta rekap pembayaran iuran
 
