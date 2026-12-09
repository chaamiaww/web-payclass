// ===== laporan.js =====
// Halaman Laporan (FR-07): kartu ringkasan, rekap per bulan, rekap per semester,
// buku kas, dan status iuran anggota.
// Semua angka DIHITUNG OLEH SQL di server (api/laporan.php -> config/laporan.php) dari tabel
// pembayaran dan pengeluaran. Halaman ini hanya meminta angkanya dan menampilkannya.
// Membutuhkan api.js dan data-kas.js (dimuat lebih dulu di laporan.html)


// 1. Ambil elemen yang dibutuhkan
const fSemester     = ambil('f-semester');
const fAnggota      = ambil('f-anggota');
const catatanAnggota = ambil('catatan-anggota');

const lapMasuk  = ambil('lap-masuk');
const lapKeluar = ambil('lap-keluar');
const lapSaldo  = ambil('lap-saldo');
const ketMasuk  = ambil('ket-masuk');
const ketKeluar = ambil('ket-keluar');
const ketSaldo  = ambil('ket-saldo');

const fBulanRekap     = ambil('f-bulan-rekap');
const isiRekapBulan   = ambil('isi-rekap-bulan');
const fSemesterRekap  = ambil('f-semester-rekap');
const isiRekapSemester = ambil('isi-rekap-semester');
const isiBukuKas      = ambil('isi-buku-kas');

const fJenisStatus = ambil('f-jenis-status');
const fBulanStatus = ambil('f-bulan-status');
const fStatus      = ambil('f-status');
const isiStatus    = ambil('isi-status');
const ringkasStatus = ambil('ringkas-status');


// 2. Fungsi bantu tampilan -------------------------------------------------

// Semester yang sedang dipilih di filter utama
function semesterTerpilih() {
    return daftarSemester[Number(fSemester.value)];
}

// Daftar kode bulan dalam satu semester, contoh: ['2026-08', '2026-09', ..., '2027-01']
function bulanDalamSemester(semester) {
    return kodeBulanSemester(semester);
}

// Menulis angka selisih/saldo: kalau minus tampil merah
function tulisSelisih(angka) {
    if (angka < 0) {
        return '<span class="teks-merah">- ' + formatRupiah(-angka) + '</span>';
    }
    return formatRupiah(angka);
}

// Satu baris pesan kosong untuk tabel
function barisKosong(jumlahKolom) {
    return '<tr><td colspan="' + jumlahKolom + '">Data tidak ditemukan</td></tr>';
}

// Pemasukan dan pengeluaran satu bulan dari hasil SQL (bulan tanpa transaksi = 0)
function cariBulanLaporan(kodeBulan) {
    for (let i = 0; i < dataLaporan.perBulan.length; i++) {
        if (dataLaporan.perBulan[i].bulan === kodeBulan) {
            return dataLaporan.perBulan[i];
        }
    }
    return { bulan: kodeBulan, masuk: 0, keluar: 0 };
}


// 3. Mengisi pilihan filter ------------------------------------------------

function isiPilihanAwal() {
    // semester (bawaan: semester berjalan, yaitu yang terakhir di daftar)
    let semester = '';

    for (let i = 0; i < daftarSemester.length; i++) {
        semester += '<option value="' + i + '">Semester ' + esc(daftarSemester[i].nama) + '</option>';
    }
    fSemester.innerHTML = semester;
    fSemester.value = String(daftarSemester.length - 1);

    // anggota
    let anggota = '<option value="">Semua anggota</option>';

    for (let i = 0; i < daftarAnggota.length; i++) {
        anggota += '<option value="' + esc(daftarAnggota[i].nim) + '">' + esc(daftarAnggota[i].nama) + '</option>';
    }
    fAnggota.innerHTML = anggota;

    // filter di tabel rekap per semester
    let semesterRekap = '<option value="">Semua semester</option>';

    for (let i = 0; i < daftarSemester.length; i++) {
        semesterRekap += '<option value="' + i + '">Semester ' + esc(daftarSemester[i].nama) + '</option>';
    }
    fSemesterRekap.innerHTML = semesterRekap;

    // jenis iuran untuk tabel status (bawaan: iuran bulanan wajib)
    let jenis = '';

    for (let i = 0; i < daftarJenisIuran.length; i++) {
        jenis += '<option value="' + daftarJenisIuran[i].id + '">' + esc(daftarJenisIuran[i].nama) + '</option>';
    }
    fJenisStatus.innerHTML = jenis;

    const wajib = jenisWajib();
    if (wajib !== null) {
        fJenisStatus.value = String(wajib.id);
    }
}

// Pilihan bulan mengikuti semester yang dipilih
function isiPilihanBulan() {
    const kode = bulanDalamSemester(semesterTerpilih());
    const lamaRekap  = fBulanRekap.value;
    const lamaStatus = fBulanStatus.value;

    let rekap = '<option value="">Semua bulan</option>';
    let status = '';

    for (let i = 0; i < kode.length; i++) {
        rekap  += '<option value="' + kode[i] + '">' + namaBulanIuran(kode[i]) + '</option>';
        status += '<option value="' + kode[i] + '">' + namaBulanIuran(kode[i]) + '</option>';
    }

    fBulanRekap.innerHTML  = rekap;
    fBulanStatus.innerHTML = status;

    // pertahankan pilihan lama kalau masih ada di semester ini
    fBulanRekap.value = kode.indexOf(lamaRekap) >= 0 ? lamaRekap : '';

    // bulan bawaan untuk status = bulan berjalan, kalau tidak ada di semester ini pakai bulan terakhir
    const bawaan = tahunSekarang + '-' + duaDigit(bulanSekarang);

    if (kode.indexOf(lamaStatus) >= 0) {
        fBulanStatus.value = lamaStatus;
    } else if (kode.indexOf(bawaan) >= 0) {
        fBulanStatus.value = bawaan;
    } else {
        fBulanStatus.value = kode[kode.length - 1];
    }
}


// 4. Mengambil angka dari server (query SQL) ----------------------------------

let dataLaporan = null;     // kartu, perBulan, rekapSemester, bukuKas
let dataStatus  = null;     // status Lunas / Belum Bayar (null kalau belum ada jenis iuran)
let nomorMuat   = 0;        // supaya hasil permintaan lama tidak menimpa hasil yang lebih baru

function muatLaporan() {
    const semester = semesterTerpilih();
    const parameter = new URLSearchParams({ mulai: semester.mulai, akhir: semester.akhir });

    if (fAnggota.value !== '') {
        parameter.set('nim', fAnggota.value);
    }
    daftarSemester.forEach(function (s) {
        parameter.append('rentang[]', s.mulai + '_' + s.akhir);
    });

    return panggilApi('GET', 'laporan.php?' + parameter.toString());
}

function muatStatus() {
    const jenis = cariJenis(Number(fJenisStatus.value));

    if (jenis === null) {
        return Promise.resolve(null);
    }

    // iuran per semester tidak dihitung per bulan, jadi pilihan bulan dimatikan
    fBulanStatus.disabled = (jenis.periode !== 'Per Bulan');

    const semester = semesterTerpilih();
    const parameter = new URLSearchParams({
        aksi: 'status', idJenis: jenis.id, bulan: fBulanStatus.value,
        mulai: semester.mulai, akhir: semester.akhir
    });

    if (fAnggota.value !== '') {
        parameter.set('nim', fAnggota.value);
    }

    return panggilApi('GET', 'laporan.php?' + parameter.toString());
}

// Kalau server gagal, semua tabel menampilkan pesannya
function tampilkanGalat(err) {
    const pesan = function (kolom) {
        return '<tr><td colspan="' + kolom + '">Data gagal dimuat: ' + esc(err.message) + '</td></tr>';
    };

    isiRekapBulan.innerHTML = pesan(4);
    isiRekapSemester.innerHTML = pesan(4);
    isiBukuKas.innerHTML = pesan(5);
    isiStatus.innerHTML = pesan(3);
    ringkasStatus.textContent = '';
    lapMasuk.textContent = '-';
    lapKeluar.textContent = '-';
    lapSaldo.textContent = '-';
}


// 5. Tiga kartu ringkasan
function tampilkanKartu() {
    const kartu = dataLaporan.kartu;
    const semester = semesterTerpilih();

    lapMasuk.textContent  = formatRupiah(kartu.masuk);
    lapKeluar.textContent = formatRupiah(kartu.keluar);
    lapSaldo.textContent  = kartu.saldoAkhir < 0 ? '- ' + formatRupiah(-kartu.saldoAkhir) : formatRupiah(kartu.saldoAkhir);

    ketMasuk.textContent  = 'Semester ' + semester.nama;
    ketKeluar.textContent = 'Semester ' + semester.nama;
    ketSaldo.textContent  = 'Termasuk saldo awal ' + (kartu.saldoAwal < 0 ? '- ' + formatRupiah(-kartu.saldoAwal) : formatRupiah(kartu.saldoAwal));
}


// 6. Rekap per bulan (hasil GROUP BY di SQL)
function tampilkanRekapBulan() {
    let kode = bulanDalamSemester(semesterTerpilih());
    const semuaBulan = (fBulanRekap.value === '');

    // filter bulan: hanya satu bulan yang ditampilkan
    if (!semuaBulan) {
        kode = [fBulanRekap.value];
    }

    let isi = '';
    let totalMasuk = 0;
    let totalKeluar = 0;

    for (let i = 0; i < kode.length; i++) {
        const bulan = cariBulanLaporan(kode[i]);

        isi += '<tr>' +
            '<td>' + namaBulanIuran(kode[i]) + '</td>' +
            '<td class="kanan teks-hijau">' + formatRupiah(bulan.masuk) + '</td>' +
            '<td class="kanan">' + formatRupiah(bulan.keluar) + '</td>' +
            '<td class="kanan">' + tulisSelisih(bulan.masuk - bulan.keluar) + '</td>' +
            '</tr>';

        totalMasuk = bulan.masuk;
        totalKeluar = bulan.keluar;
    }

    // total semua bulan = total semester dari SQL; satu bulan = nilai bulan itu
    if (semuaBulan) {
        totalMasuk = dataLaporan.kartu.masuk;
        totalKeluar = dataLaporan.kartu.keluar;
    }

    if (isi === '') {
        isi = barisKosong(4);
    } else {
        isi += '<tr class="baris-total">' +
            '<td>Total</td>' +
            '<td class="kanan">' + formatRupiah(totalMasuk) + '</td>' +
            '<td class="kanan">' + formatRupiah(totalKeluar) + '</td>' +
            '<td class="kanan">' + tulisSelisih(totalMasuk - totalKeluar) + '</td>' +
            '</tr>';
    }

    isiRekapBulan.innerHTML = isi;
}


// 7. Rekap per semester (satu baris per semester, dihitung SQL)
function tampilkanRekapSemester() {
    let isi = '';

    for (let i = 0; i < daftarSemester.length; i++) {
        // filter semester: lewati semester yang tidak dipilih
        if (fSemesterRekap.value !== '' && Number(fSemesterRekap.value) !== i) {
            continue;
        }

        const s = daftarSemester[i];
        const r = dataLaporan.rekapSemester[i];

        // saldo akhir = semua pemasukan dikurangi semua pengeluaran sampai akhir semester itu
        isi += '<tr>' +
            '<td>Semester ' + esc(s.nama) + '</td>' +
            '<td class="kanan teks-hijau">' + formatRupiah(r.masuk) + '</td>' +
            '<td class="kanan">' + formatRupiah(r.keluar) + '</td>' +
            '<td class="kanan">' + tulisSelisih(r.saldo) + '</td>' +
            '</tr>';
    }

    isiRekapSemester.innerHTML = isi === '' ? barisKosong(4) : isi;
}


// 8. Buku kas: daftar transaksi berurutan dengan saldo berjalan (window function di SQL)
function keteranganBuku(t) {
    if (t.tipe === 'masuk') {
        let teks = esc(cariNamaAnggota(t.nim)) + ', ' + esc(cariNamaJenis(t.idJenis)) + ' (' + namaBulanIuran(t.bulanIuran) + ')';

        if (t.keterangan) {
            teks += ' - ' + esc(t.keterangan);
        }
        return teks;
    }

    let teks = esc(t.keperluan);

    if (t.keterangan) {
        teks += ' - ' + esc(t.keterangan);
    }
    return teks;
}

function tampilkanBukuKas() {
    const kartu = dataLaporan.kartu;
    const baris = dataLaporan.bukuKas;

    // baris pertama: saldo awal semester
    let isi = '<tr class="baris-awal">' +
        '<td>-</td>' +
        '<td>Saldo awal semester</td>' +
        '<td class="kanan">-</td>' +
        '<td class="kanan">-</td>' +
        '<td class="kanan">' + tulisSelisih(kartu.saldoAwal) + '</td>' +
        '</tr>';

    for (let i = 0; i < baris.length; i++) {
        const b = baris[i];
        // detail transaksi (nama, jenis, keterangan) diambil dari daftar yang sudah dimuat
        const t = cariTransaksi(b.tipe === 'masuk' ? b.id : GESER_ID_KELUAR + b.id);

        isi += '<tr>' +
            '<td>' + formatTanggal(b.tanggal) + '</td>' +
            '<td>' + (t === null ? '-' : keteranganBuku(t)) + '</td>' +
            '<td class="kanan">' + (b.tipe === 'masuk' ? formatRupiah(b.nominal) : '-') + '</td>' +
            '<td class="kanan">' + (b.tipe === 'keluar' ? formatRupiah(b.nominal) : '-') + '</td>' +
            '<td class="kanan">' + tulisSelisih(b.saldo) + '</td>' +
            '</tr>';
    }

    if (baris.length === 0) {
        isi += barisKosong(5);
    }

    // baris terakhir: total
    isi += '<tr class="baris-total">' +
        '<td colspan="2">Total</td>' +
        '<td class="kanan">' + formatRupiah(kartu.masuk) + '</td>' +
        '<td class="kanan">' + formatRupiah(kartu.keluar) + '</td>' +
        '<td class="kanan">' + tulisSelisih(kartu.saldoAkhir) + '</td>' +
        '</tr>';

    isiBukuKas.innerHTML = isi;
}


// 9. Status iuran anggota (Lunas / Belum Bayar), hasil EXISTS di SQL
function tampilkanStatus() {
    if (dataStatus === null) {
        ringkasStatus.textContent = 'Belum ada jenis iuran.';
        isiStatus.innerHTML = barisKosong(3);
        return;
    }

    const jenis = dataStatus.jenis;
    const semester = semesterTerpilih();
    const perBulan = (jenis.periode === 'Per Bulan');

    let isi = '';

    for (let i = 0; i < dataStatus.anggota.length; i++) {
        const lunas = dataStatus.anggota[i].lunas;
        const a = cariAnggota(dataStatus.anggota[i].nim);

        // filter status bayar
        if (fStatus.value === 'lunas' && !lunas) { continue; }
        if (fStatus.value === 'belum' && lunas)  { continue; }

        const label = lunas
            ? '<span class="lbl lbl-hijau">Lunas</span>'
            : '<span class="lbl lbl-merah">Belum Bayar</span>';

        isi += '<tr>' +
            '<td>' + esc(a.nama) + '</td>' +
            '<td>' + esc(a.kelas) + '</td>' +
            '<td>' + label + '</td>' +
            '</tr>';
    }

    const periodeTeks = perBulan ? namaBulanIuran(fBulanStatus.value) : 'Semester ' + semester.nama;
    ringkasStatus.textContent = jenis.nama + ', ' + periodeTeks + ': ' +
                                dataStatus.jumlahLunas + ' dari ' + dataStatus.jumlahAnggota + ' anggota lunas';

    isiStatus.innerHTML = isi === '' ? barisKosong(3) : isi;
}


// 10. Memuat dan menampilkan ------------------------------------------------

function tampilkanSemua() {
    tampilkanKartu();
    tampilkanRekapBulan();
    tampilkanRekapSemester();
    tampilkanBukuKas();
    tampilkanStatus();
}

// Minta semua angka ke server, lalu gambar semua tabel
async function muatDanTampilkanSemua() {
    const nomor = ++nomorMuat;

    // catatan kecil muncul kalau filter anggota dipakai
    catatanAnggota.hidden = (fAnggota.value === '');

    try {
        const hasil = await Promise.all([muatLaporan(), muatStatus()]);

        if (nomor !== nomorMuat) { return; }     // sudah ada permintaan yang lebih baru
        dataLaporan = hasil[0];
        dataStatus = hasil[1];
    } catch (err) {
        if (nomor === nomorMuat) { tampilkanGalat(err); }
        return;
    }

    tampilkanSemua();
}

// Hanya tabel status yang diminta ulang (ganti jenis iuran atau bulan)
async function muatDanTampilkanStatus() {
    const nomor = ++nomorMuat;

    try {
        const hasil = await muatStatus();

        if (nomor !== nomorMuat) { return; }
        dataStatus = hasil;
    } catch (err) {
        if (nomor === nomorMuat) { tampilkanGalat(err); }
        return;
    }

    tampilkanStatus();
}


// 11. Pasang pendengar
fSemester.addEventListener('change', function () {
    isiPilihanBulan();      // bulan mengikuti semester
    muatDanTampilkanSemua();
});
fAnggota.addEventListener('change', muatDanTampilkanSemua);

// Filter tampilan di tabel rekap dan status memakai data yang sudah dimuat
fBulanRekap.addEventListener('change', tampilkanRekapBulan);
fSemesterRekap.addEventListener('change', tampilkanRekapSemester);
fStatus.addEventListener('change', tampilkanStatus);

// Ganti jenis iuran atau bulan status: minta status baru ke server
fJenisStatus.addEventListener('change', muatDanTampilkanStatus);
fBulanStatus.addEventListener('change', muatDanTampilkanStatus);

// Kolom pencarian di topbar: tekan Enter untuk mencari di halaman Data Transaksi (FR-05)
ambil('cari').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
        window.location.href = 'data-transaksi.html?q=' + encodeURIComponent(this.value);
    }
});


// 12. Jalankan saat halaman dibuka
isiPilihanAwal();
isiPilihanBulan();
muatDanTampilkanSemua();
