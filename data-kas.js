// ===== data-kas.js =====
// Sumber data bersama untuk semua halaman dalam (Dashboard, Data Anggota, Jenis Iuran, Transaksi, Laporan).
// Data diambil dari database MySQL lewat PHP (api/data.php) saat halaman dibuka, lalu disimpan
// di array berikut selama halaman terbuka. Setiap tambah/ubah/hapus dikirim ke PHP, lalu data
// dimuat ulang dari server, jadi tampilan selalu sama dengan isi database.
//
//   daftarAnggota    : { nim, nama, jabatan, kelas }                    <- tabel anggota
//   daftarJenisIuran : { id, nama, nominal, periode }                   <- tabel jenis_iuran
//   daftarTransaksi  : { id, tanggal, tipe, nim, idJenis, idKeperluan, keperluan,
//                        bulanIuran, keterangan, nominal }              <- tabel pembayaran (tipe 'masuk')
//                                                                          dan pengeluaran (tipe 'keluar')
//   daftarKeperluan  : { id, nama }  daftar pilihan, disusun dari teks keperluan yang pernah dipakai
//
// Angka rekap (saldo, total semester, per bulan, tunggakan, status Lunas) TIDAK dihitung di browser.
// Semuanya dihitung oleh query SQL di PHP (config/laporan.php) dan diterima lewat api/data.php
// sebagai "ringkasan", lalu dipakai halaman dasbor. Halaman Laporan memanggil api/laporan.php.
// Membutuhkan api.js (dimuat lebih dulu).


// 1. Daftar nama bulan (urutan ke-0 = Januari)
const namaBulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// 2. Pengaturan umum
// Bulan dan tahun berjalan diambil otomatis dari tanggal perangkat, jadi kartu Tunggakan,
// status iuran, dan bulan bawaan di form selalu mengikuti bulan yang sedang berjalan.
const hariIniDate   = new Date();
const bulanSekarang = hariIniDate.getMonth() + 1;      // 1 - 12
const tahunSekarang = hariIniDate.getFullYear();
const tahunData = tahunSekarang;

// 3. Daftar semester dibuat otomatis dari tanggal perangkat (Ganjil: September - Februari, Genap: Maret - Agustus)
// Mulai dari Genap 2025/2026 sampai semester yang sedang berjalan; semester terakhir = semester berjalan.
function buatDaftarSemester() {
    const hasil = [];
    const hariIni = hariIniDate.getFullYear() + '-' + duaDigit(hariIniDate.getMonth() + 1) + '-' + duaDigit(hariIniDate.getDate());
    let tahun = 2026, bulan = 3;                    // awal: Genap 2025/2026 (1 Maret 2026)

    while (hasil.length === 0 || (tahun + '-' + duaDigit(bulan) + '-01') <= hariIni) {
        const mulai = tahun + '-' + duaDigit(bulan) + '-01';
        if (bulan === 3) {
            hasil.push({ nama: 'Genap ' + (tahun - 1) + '/' + tahun, mulai: mulai, akhir: tahun + '-08-31' });
            bulan = 9;
        } else {
            const akhirFeb = new Date(tahun + 1, 2, 0).getDate();      // 28 atau 29
            hasil.push({ nama: 'Ganjil ' + tahun + '/' + (tahun + 1), mulai: mulai, akhir: (tahun + 1) + '-02-' + akhirFeb });
            tahun = tahun + 1;
            bulan = 3;
        }
    }
    return hasil;
}
const daftarSemester = buatDaftarSemester();

// Semester dari kode bulan: Ganjil = September - Februari, Genap = Maret - Agustus
// contoh: '2027-01' -> { nama: 'Ganjil 2026/2027', awal: '2026-09', akhir: '2027-02' }
function infoSemester(kodeBulan) {
    const tahun = Number(kodeBulan.slice(0, 4));
    const bulan = Number(kodeBulan.slice(5, 7));
    if (bulan >= 3 && bulan <= 8) {
        return { nama: 'Genap ' + (tahun - 1) + '/' + tahun, awal: tahun + '-03', akhir: tahun + '-08' };
    }
    const t = bulan >= 9 ? tahun : tahun - 1;
    return { nama: 'Ganjil ' + t + '/' + (t + 1), awal: t + '-09', akhir: (t + 1) + '-02' };
}

// 4. Batas tanggal untuk menghitung "semua waktu"
const awalWaktu = '0000-01-01';
const akhirWaktu = '9999-12-31';


// 5. Fungsi bantu umum -------------------------------------------------------

// Mengambil elemen HTML berdasarkan id
function ambil(id) {
    return document.getElementById(id);
}

// Mengubah angka 5 menjadi teks "05"
function duaDigit(angka) {
    return String(angka).padStart(2, '0');
}

// Membuat teks tanggal, contoh: buatTanggal(5, 1) -> "2026-05-01"
function buatTanggal(bulan, hari) {
    return tahunData + '-' + duaDigit(bulan) + '-' + duaDigit(hari);
}

// Mengubah angka menjadi format rupiah, contoh: 10000 -> "Rp 10.000"
function formatRupiah(angka) {
    return 'Rp ' + Number(angka).toLocaleString('id-ID');
}

// Mengubah "2026-10-08" menjadi "08/10/2026"
function formatTanggal(teks) {
    const bagian = teks.split('-');
    return bagian[2] + '/' + bagian[1] + '/' + bagian[0];
}

// Mengubah "2026-10" menjadi "Oktober 2026"
function namaBulanIuran(kode) {
    if (!kode) {
        return '-';
    }
    const bagian = kode.split('-');
    return namaBulan[Number(bagian[1]) - 1] + ' ' + bagian[0];
}

// Label periode pembayaran: iuran per semester -> "Semester Ganjil 2026/2027", iuran bulanan -> "Oktober 2026"
function labelPeriodeIuran(t) {
    const jenis = cariJenis(t.idJenis);
    if (!t.bulanIuran) {
        return '-';
    }
    const nama = infoSemester(t.bulanIuran).nama;
    if (jenis !== null && jenis.periode === 'Per Semester') {
        return 'Semester ' + nama;
    }
    return namaBulanIuran(t.bulanIuran) + ' (' + nama.split(' ')[0] + ')';
}

// Mengamankan teks sebelum dimasukkan ke innerHTML (mencegah kode berbahaya)
function esc(teks) {
    return String(teks)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Mengambil huruf pertama nama depan dan belakang: "Budi Utomo" -> "BU"
function inisialNama(nama) {
    const kata = nama.trim().split(/\s+/);
    let inisial = kata[0][0];

    if (kata.length > 1) {
        inisial = inisial + kata[kata.length - 1][0];
    }

    return inisial.toUpperCase();
}


// 6. Data dari server (database MySQL) ------------------------------------------

let daftarAnggota    = [];
let daftarJenisIuran = [];
let daftarKeperluan  = [];
let daftarTransaksi  = [];

// Pengguna yang sedang masuk (diisi dari server, null kalau belum masuk)
let penggunaSaatIni = null;

// Hasil perhitungan SQL dari server untuk dasbor (diisi oleh terapkanData):
//   saldo, semester {masuk, keluar, saldoAwal}, perBulan [{bulan, masuk, keluar}],
//   tunggakan {idJenis, bulan, jumlah, belumBayar[]}, bulanDibayarSaya[]
let ringkasan = null;

// Pembayaran (pemasukan) dan pengeluaran ada di dua tabel dengan nomor id masing-masing.
// Supaya id di tampilan tidak bentrok, id pengeluaran digeser sebesar angka ini.
//   pemasukan : id = id_bayar
//   pengeluaran: id = GESER_ID_KELUAR + id_keluar
const GESER_ID_KELUAR = 1000000;

// Id asli di database (untuk dikirim ke PHP)
function idAsli(transaksi) {
    return transaksi.tipe === 'masuk' ? transaksi.id : transaksi.id - GESER_ID_KELUAR;
}

function bentukTransaksiMasuk(p) {
    return {
        id: p.id, tanggal: p.tanggal, tipe: 'masuk', nim: p.nim, idJenis: p.idJenis,
        idKeperluan: 0, keperluan: '', bulanIuran: p.bulanIuran, keterangan: p.keterangan, nominal: p.nominal
    };
}

function bentukTransaksiKeluar(p) {
    return {
        id: GESER_ID_KELUAR + p.id, tanggal: p.tanggal, tipe: 'keluar', nim: '', idJenis: 0,
        idKeperluan: 0, keperluan: p.keperluan, bulanIuran: '', keterangan: p.keterangan, nominal: p.nominal
    };
}

// Pilihan keperluan disusun dari teks keperluan pada pengeluaran (huruf besar/kecil dianggap sama)
function bangunDaftarKeperluan() {
    const sudah = {};
    const nama = [];

    daftarTransaksi.forEach(function (t) {
        if (t.tipe === 'keluar' && !sudah[t.keperluan.toLowerCase()]) {
            sudah[t.keperluan.toLowerCase()] = true;
            nama.push(t.keperluan);
        }
    });

    nama.sort(function (a, b) { return a.localeCompare(b, 'id'); });
    daftarKeperluan = nama.map(function (n, i) { return { id: i + 1, nama: n }; });

    daftarTransaksi.forEach(function (t) {
        if (t.tipe === 'keluar') {
            t.idKeperluan = idKeperluanDari(t.keperluan);
        }
    });
}

function idKeperluanDari(nama) {
    for (let i = 0; i < daftarKeperluan.length; i++) {
        if (daftarKeperluan[i].nama.toLowerCase() === nama.toLowerCase()) {
            return daftarKeperluan[i].id;
        }
    }
    return 0;
}

// Memasukkan data dari server ke array yang dipakai halaman
function terapkanData(data) {
    penggunaSaatIni  = data.pengguna;
    ringkasan        = data.ringkasan;
    daftarAnggota    = data.anggota;
    daftarJenisIuran = data.jenisIuran;
    daftarTransaksi  = data.pembayaran.map(bentukTransaksiMasuk).concat(data.pengeluaran.map(bentukTransaksiKeluar));
    bangunDaftarKeperluan();
}

// Mengambil semua data dari server. Dipanggil saat halaman dibuka dan setelah setiap perubahan data.
// Bulan berjalan dan semester berjalan dikirim ke server supaya ringkasan dasbor dihitung untuk periode itu.
async function muatSemuaData() {
    const semester = ambilSemesterBerjalan();
    const parameter = new URLSearchParams({
        bulan: tahunSekarang + '-' + duaDigit(bulanSekarang),
        mulai: semester.mulai,
        akhir: semester.akhir
    });

    const data = await panggilApi('GET', 'data.php?' + parameter.toString());
    terapkanData(data);
}


// 7. Memulai halaman dalam ------------------------------------------------------
// Dipakai di bagian bawah setiap halaman dalam:
//   jalankanHalaman('bendahara', ['modal-transaksi.js', 'dashboard-isi.js']);
// Urutannya: ambil data dari server -> cek peran -> baru jalankan skrip halaman.
// Dengan begitu skrip halaman selalu menemukan data yang sudah lengkap.

function tampilPemuat(pesan) {
    let pemuat = document.getElementById('muat-halaman');

    if (pemuat === null) {
        pemuat = document.createElement('div');
        pemuat.id = 'muat-halaman';
        pemuat.className = 'muat-halaman';
        pemuat.setAttribute('role', 'status');
        document.body.appendChild(pemuat);
    }

    pemuat.innerHTML = '<div class="muat-isi"><span class="muat-putar"></span><p></p></div>';
    pemuat.querySelector('p').textContent = pesan || 'Memuat data...';
}

function sembunyiPemuat() {
    const pemuat = document.getElementById('muat-halaman');
    if (pemuat !== null) {
        pemuat.remove();
    }
}

function tampilGalatMuat(err) {
    const pemuat = document.getElementById('muat-halaman');
    if (pemuat === null) {
        return;
    }

    pemuat.innerHTML = '<div class="muat-isi"><p class="muat-galat"></p><button type="button" class="btn btn-simpan">Coba Lagi</button></div>';
    pemuat.querySelector('p').textContent = err && err.message ? err.message : 'Data gagal dimuat.';
    pemuat.querySelector('button').addEventListener('click', function () {
        window.location.reload();
    });
}

function muatSkrip(alamat) {
    return new Promise(function (selesai, gagal) {
        const el = document.createElement('script');
        el.src = alamat;
        el.async = false;
        el.onload = selesai;
        el.onerror = function () { gagal(new Error('Gagal memuat ' + alamat)); };
        document.body.appendChild(el);
    });
}

function jalankanHalaman(peranHalaman, daftarSkrip) {
    tampilPemuat();

    muatSemuaData()
        .then(function () {
            // belum masuk atau peran tidak cocok: jagaHalaman mengalihkan halaman
            if (jagaHalaman(peranHalaman) === null) {
                return null;
            }

            // skrip dimuat satu per satu sesuai urutan
            return daftarSkrip.reduce(function (rantai, alamat) {
                return rantai.then(function () { return muatSkrip(alamat); });
            }, Promise.resolve()).then(sembunyiPemuat);
        })
        .catch(tampilGalatMuat);
}


// 9. Fungsi cari --------------------------------------------------------------

function cariAnggota(nim) {
    for (let i = 0; i < daftarAnggota.length; i++) {
        if (daftarAnggota[i].nim === nim) {
            return daftarAnggota[i];
        }
    }
    return null;
}

// Mencari nama anggota dari NIM (kalau tidak ada, hasilnya "-")
function cariNamaAnggota(nim) {
    const a = cariAnggota(nim);
    return a === null ? '-' : a.nama;
}

function cariJenis(id) {
    for (let i = 0; i < daftarJenisIuran.length; i++) {
        if (daftarJenisIuran[i].id === id) {
            return daftarJenisIuran[i];
        }
    }
    return null;
}

function cariNamaJenis(id) {
    const j = cariJenis(id);
    return j === null ? '-' : j.nama;
}

function cariNamaKeperluan(id) {
    for (let i = 0; i < daftarKeperluan.length; i++) {
        if (daftarKeperluan[i].id === id) {
            return daftarKeperluan[i].nama;
        }
    }
    return '-';
}

// Teks untuk kolom "Jenis Iuran / Keperluan"
function namaJenisAtauKeperluan(t) {
    return t.tipe === 'masuk' ? cariNamaJenis(t.idJenis) : t.keperluan;
}

function cariTransaksi(id) {
    for (let i = 0; i < daftarTransaksi.length; i++) {
        if (daftarTransaksi[i].id === id) {
            return daftarTransaksi[i];
        }
    }
    return null;
}

// 10. Angka ringkasan (hasil SQL dari server) ------------------------------------

// Saldo kas = total pemasukan - total pengeluaran (FR-06), dihitung oleh SQL
function hitungSaldo() {
    return ringkasan.saldo;
}

// Pemasukan dan pengeluaran pada satu bulan (kode bulan '2026-10'), dihitung oleh SQL
function ringkasanBulan(kodeBulan) {
    for (let i = 0; i < ringkasan.perBulan.length; i++) {
        if (ringkasan.perBulan[i].bulan === kodeBulan) {
            return ringkasan.perBulan[i];
        }
    }
    return { bulan: kodeBulan, masuk: 0, keluar: 0 };
}

// Jenis iuran yang dipakai untuk status Lunas/Belum Bayar bulanan = jenis pertama berperiode "Per Bulan"
function jenisWajib() {
    for (let i = 0; i < daftarJenisIuran.length; i++) {
        if (daftarJenisIuran[i].periode === 'Per Bulan') {
            return daftarJenisIuran[i];
        }
    }
    return null;
}

// Anggota yang belum membayar iuran wajib bulan berjalan (angka "Tunggakan"), dari SQL
function jumlahTunggakan() {
    return ringkasan.tunggakan === null ? 0 : ringkasan.tunggakan.jumlah;
}

// Apakah anggota ini belum membayar iuran wajib bulan berjalan? (dari SQL)
function belumBayarBulanIni(nim) {
    return ringkasan.tunggakan !== null && ringkasan.tunggakan.belumBayar.indexOf(nim) !== -1;
}

// Apakah pengguna yang sedang masuk sudah membayar iuran wajib untuk bulan ini? (kode bulan '2026-10')
function sudahBayarSaya(kodeBulan) {
    return ringkasan.bulanDibayarSaya.indexOf(kodeBulan) !== -1;
}

// Berapa transaksi yang memakai data master tertentu (untuk aturan: master yang dipakai tidak boleh dihapus)
function hitungPemakaianJenis(idJenis) {
    let jumlah = 0;
    for (let i = 0; i < daftarTransaksi.length; i++) {
        if (daftarTransaksi[i].tipe === 'masuk' && daftarTransaksi[i].idJenis === idJenis) {
            jumlah = jumlah + 1;
        }
    }
    return jumlah;
}

function hitungPemakaianAnggota(nim) {
    let jumlah = 0;
    for (let i = 0; i < daftarTransaksi.length; i++) {
        if (daftarTransaksi[i].nim === nim) {
            jumlah = jumlah + 1;
        }
    }
    return jumlah;
}

// Semester berjalan = semester terakhir di daftarSemester
function ambilSemesterBerjalan() {
    return daftarSemester[daftarSemester.length - 1];
}

// Daftar kode bulan dalam satu semester, contoh: ['2026-09', '2026-10', ..., '2027-02']
function kodeBulanSemester(semester) {
    const hasil = [];

    let tahun = Number(semester.mulai.slice(0, 4));
    let bulan = Number(semester.mulai.slice(5, 7));
    const tahunAkhir = Number(semester.akhir.slice(0, 4));
    const bulanAkhir = Number(semester.akhir.slice(5, 7));

    while (tahun < tahunAkhir || (tahun === tahunAkhir && bulan <= bulanAkhir)) {
        hasil.push(tahun + '-' + duaDigit(bulan));
        bulan = bulan + 1;

        if (bulan > 12) {
            bulan = 1;
            tahun = tahun + 1;
        }
    }

    return hasil;
}


// Mengurutkan transaksi dari tanggal terbaru (tanggal sama: id terbesar lebih dulu)
function urutkanTransaksi() {
    const salinan = daftarTransaksi.slice();   // disalin supaya urutan data asli tidak berubah

    salinan.sort(function (a, b) {
        if (a.tanggal < b.tanggal) { return 1; }
        if (a.tanggal > b.tanggal) { return -1; }
        return b.id - a.id;
    });

    return salinan;
}