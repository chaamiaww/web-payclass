// ===== modal-transaksi.js =====
// Form pop-up yang dipakai bersama oleh Dashboard dan Data Transaksi:
//   - Catat / Ubah Pemasukan   (FR-03)
//   - Catat / Ubah Pengeluaran (FR-04)
//   - Notifikasi (toast) berhasil / gagal
// Data disimpan di database lewat PHP (api/pembayaran.php dan api/pengeluaran.php).
// Membutuhkan api.js dan data-kas.js (dimuat lebih dulu).
//
// Cara pakai di halaman:
//   - tombol dengan atribut data-buka="masuk" atau data-buka="keluar" membuka form
//   - halaman mengisi  window.setelahSimpan = function () { ...muat ulang tampilan... }
//   - window.bukaPemasukan(transaksi) dan window.bukaPengeluaran(transaksi) untuk mode ubah

(function () {

    // ---------- 1. Tempelkan HTML pop-up ke halaman ----------
    const kerangka = `
    <div class="modal-overlay" id="modal-masuk">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="judul-masuk">
            <div class="modal-header">
                <h3 id="judul-masuk">Catat Pemasukan</h3>
                <button type="button" class="modal-close" data-tutup aria-label="Tutup"><i class="bx bx-x"></i></button>
            </div>
            <form id="form-masuk" novalidate>
                <div class="modal-body">
                    <div class="form-group">
                        <label for="pm-anggota">Nama Anggota</label>
                        <select id="pm-anggota"></select>
                        <div class="pesan-error" id="err-pm-anggota"></div>
                    </div>
                    <div class="form-group">
                        <label for="pm-jenis">Jenis Iuran</label>
                        <select id="pm-jenis"></select>
                        <div class="pesan-error" id="err-pm-jenis"></div>
                    </div>
                    <div class="dua-kolom">
                        <div class="form-group">
                            <label for="pm-tanggal">Tanggal Pembayaran</label>
                            <input type="date" id="pm-tanggal">
                            <div class="pesan-error" id="err-pm-tanggal"></div>
                        </div>
                        <div class="form-group">
                            <label for="pm-nominal">Nominal (terisi otomatis)</label>
                            <div class="input-awalan">
                                <span>Rp</span>
                                <input type="text" id="pm-nominal" inputmode="numeric" placeholder="0">
                            </div>
                            <div class="pesan-error" id="err-pm-nominal"></div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="pm-bulan">Iuran Bulan</label>
                        <select id="pm-bulan"></select>
                        <div class="bulan-pilihan" id="pm-bulan-multi" hidden></div>
                        <div class="pesan-error" id="err-pm-bulan"></div>
                        <small id="pm-bulan-info">Pembayaran otomatis masuk ke rekap bulan dan semester terkait</small>
                    </div>
                    <div class="form-group">
                        <label for="pm-ket">Keterangan (opsional)</label>
                        <input type="text" id="pm-ket" placeholder="Contoh: Dibayar tunai">
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-batal" data-tutup>Batal</button>
                    <button type="submit" class="btn btn-simpan">Simpan Data</button>
                </div>
            </form>
        </div>
    </div>

    <div class="modal-overlay" id="modal-keluar">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="judul-keluar">
            <div class="modal-header">
                <h3 id="judul-keluar">Catat Pengeluaran</h3>
                <button type="button" class="modal-close" data-tutup aria-label="Tutup"><i class="bx bx-x"></i></button>
            </div>
            <form id="form-keluar" novalidate>
                <div class="modal-body">
                    <div class="form-group">
                        <label for="pg-keperluan">Keperluan</label>
                        <input type="text" id="pg-keperluan" list="daftar-keperluan" maxlength="150" autocomplete="off" placeholder="Contoh: Alat Tulis">
                        <datalist id="daftar-keperluan"></datalist>
                        <div class="pesan-error" id="err-pg-keperluan"></div>
                        <small>Pilih dari saran atau ketik keperluan baru</small>
                    </div>
                    <div class="dua-kolom">
                        <div class="form-group">
                            <label for="pg-tanggal">Tanggal</label>
                            <input type="date" id="pg-tanggal">
                            <div class="pesan-error" id="err-pg-tanggal"></div>
                        </div>
                        <div class="form-group">
                            <label for="pg-nominal">Nominal</label>
                            <div class="input-awalan">
                                <span>Rp</span>
                                <input type="text" id="pg-nominal" inputmode="numeric" placeholder="0">
                            </div>
                            <div class="pesan-error" id="err-pg-nominal"></div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="pg-ket">Keterangan (opsional)</label>
                        <input type="text" id="pg-ket" placeholder="Contoh: Fotokopi tugas kelompok">
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-batal" data-tutup>Batal</button>
                    <button type="submit" class="btn btn-simpan">Simpan Data</button>
                </div>
            </form>
        </div>
    </div>

    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    `;

    document.body.insertAdjacentHTML('beforeend', kerangka);


    // ---------- 2. Elemen dan penanda ----------
    function $(id) {
        return document.getElementById(id);
    }

    const modalMasuk  = $('modal-masuk');
    const modalKeluar = $('modal-keluar');
    const formMasuk   = $('form-masuk');
    const formKeluar  = $('form-keluar');
    const toastEl     = $('toast');

    let idMasukDiedit  = null;     // id transaksi yang sedang diubah (null = menambah baru)
    let idKeluarDiedit = null;
    let waktuToast     = null;


    // ---------- 3. Notifikasi (toast) ----------
    window.tampilToast = function (pesan, jenis) {
        toastEl.textContent = pesan;
        toastEl.className = 'toast show ' + jenis;     // jenis: 'sukses' atau 'gagal'

        clearTimeout(waktuToast);
        waktuToast = setTimeout(function () {
            toastEl.classList.remove('show');
        }, 2500);
    };


    // ---------- 4. Buka dan tutup pop-up ----------
    function buka(modal) {
        modal.classList.add('show');
    }

    function tutup(modal) {
        modal.classList.remove('show');
    }

    document.addEventListener('click', function (e) {
        // tombol Batal / x
        const tombolTutup = e.target.closest('[data-tutup]');
        if (tombolTutup !== null) {
            tutup(tombolTutup.closest('.modal-overlay'));
            return;
        }

        // klik area gelap di luar kotak = tutup
        if (e.target.classList.contains('modal-overlay')) {
            tutup(e.target);
            return;
        }

        // tombol pembuka: data-buka="masuk" atau "keluar"
        const tombolBuka = e.target.closest('[data-buka]');
        if (tombolBuka !== null) {
            if (tombolBuka.dataset.buka === 'masuk') {
                window.bukaPemasukan(null);
            } else if (tombolBuka.dataset.buka === 'keluar') {
                window.bukaPengeluaran(null);
            }
        }
    });

    // Esc menutup pop-up yang paling atas
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') {
            return;
        }
        const terbuka = document.querySelectorAll('.modal-overlay.show');
        if (terbuka.length > 0) {
            tutup(terbuka[terbuka.length - 1]);
        }
    });


    // ---------- 5. Pesan error di bawah kolom ----------
    function tampilError(idField, pesan) {
        $(idField).closest('.form-group').classList.add('error');
        $('err-' + idField).textContent = pesan;
    }

    function bersihkanError(form) {
        form.querySelectorAll('.form-group.error').forEach(function (g) {
            g.classList.remove('error');
        });
        form.querySelectorAll('.pesan-error').forEach(function (p) {
            p.textContent = '';
        });
    }

    // Error satu kolom hilang begitu pengguna mengisi lagi
    [formMasuk, formKeluar].forEach(function (form) {
        form.addEventListener('input', hapusErrorKolom);
        form.addEventListener('change', hapusErrorKolom);
    });

    function hapusErrorKolom(e) {
        const grup = e.target.closest('.form-group');
        if (grup === null) {
            return;
        }
        grup.classList.remove('error');
        const pesan = grup.querySelector('.pesan-error');
        if (pesan !== null) {
            pesan.textContent = '';
        }
    }


    // ---------- 6. Fungsi bantu form ----------
    function hariIni() {
        const d = new Date();
        return d.getFullYear() + '-' + duaDigit(d.getMonth() + 1) + '-' + duaDigit(d.getDate());
    }

    // "10.000" -> 10000
    function ambilAngka(teks) {
        return Number(String(teks).replace(/\D/g, ''));
    }

    // 10000 -> "10.000"
    function tulisAngka(angka) {
        return angka ? Number(angka).toLocaleString('id-ID') : '';
    }

    // Kolom nominal otomatis diberi titik ribuan saat diketik
    ['pm-nominal', 'pg-nominal'].forEach(function (id) {
        $(id).addEventListener('input', function () {
            this.value = tulisAngka(ambilAngka(this.value));
        });
    });

    function isiAnggota(terpilih) {
        let isi = '<option value="">Pilih anggota...</option>';

        for (let i = 0; i < daftarAnggota.length; i++) {
            const a = daftarAnggota[i];
            isi += '<option value="' + esc(a.nim) + '">' + esc(a.nama) + ' - ' + esc(a.nim) + '</option>';
        }

        $('pm-anggota').innerHTML = isi;
        $('pm-anggota').value = terpilih || '';
    }

    function isiJenis(terpilih) {
        let isi = '<option value="">Pilih jenis iuran...</option>';

        for (let i = 0; i < daftarJenisIuran.length; i++) {
            const j = daftarJenisIuran[i];
            isi += '<option value="' + j.id + '">' + esc(j.nama) + ' - ' + formatRupiah(j.nominal) + '</option>';
        }

        $('pm-jenis').innerHTML = isi;
        $('pm-jenis').value = terpilih ? String(terpilih) : '';
    }

    // Pilihan bulan iuran: semua bulan pada semester berjalan (contoh: Agustus 2026 - Januari 2027)
    function isiBulan(terpilih) {
        const semester = daftarSemester[daftarSemester.length - 1];
        const kode = [];

        let tahun = Number(semester.mulai.slice(0, 4));
        let bulan = Number(semester.mulai.slice(5, 7));
        const tahunAkhir = Number(semester.akhir.slice(0, 4));
        const bulanAkhir = Number(semester.akhir.slice(5, 7));

        while (tahun < tahunAkhir || (tahun === tahunAkhir && bulan <= bulanAkhir)) {
            kode.push(tahun + '-' + duaDigit(bulan));
            bulan = bulan + 1;
            if (bulan > 12) { bulan = 1; tahun = tahun + 1; }
        }
        if (terpilih && kode.indexOf(terpilih) < 0) {
            kode.push(terpilih);          // data lama di luar semester tetap bisa diubah
        }

        let isi = '';
        for (let i = 0; i < kode.length; i++) {
            isi += '<option value="' + kode[i] + '">' + namaBulanIuran(kode[i]) + '</option>';
        }

        $('pm-bulan').innerHTML = isi;
        $('pm-bulan').value = terpilih || (tahunSekarang + '-' + duaDigit(bulanSekarang));
    }

    // Saran keperluan diambil dari keperluan yang pernah dipakai; boleh juga mengetik yang baru
    function isiKeperluan(terpilih) {
        let isi = '';

        for (let i = 0; i < daftarKeperluan.length; i++) {
            isi += '<option value="' + esc(daftarKeperluan[i].nama) + '"></option>';
        }

        $('daftar-keperluan').innerHTML = isi;
        $('pg-keperluan').value = terpilih || '';
    }

    // Mencari semester dari kode bulan, contoh: '2026-10' -> 'Ganjil 2026/2027'.
    // Kalau bulan di luar semua semester, kode bulannya sendiri dikembalikan (dibandingkan per bulan).
    function semesterDari(kodeBulan) {
        for (let i = 0; i < daftarSemester.length; i++) {
            const s = daftarSemester[i];
            if (kodeBulan >= s.mulai.slice(0, 7) && kodeBulan <= s.akhir.slice(0, 7)) {
                return s.nama;
            }
        }
        return kodeBulan;
    }

    // Petunjuk di bawah pilihan "Iuran Bulan" menyesuaikan periode jenis iuran yang dipilih
    function perbaruiInfoBulan() {
        const jenis = cariJenis(Number($('pm-jenis').value));

        if (jenis !== null && jenis.periode === 'Per Semester') {
            $('pm-bulan-info').textContent = 'Iuran per semester: cukup dibayar sekali. Pilih bulan mana saja dalam semester ini';
        } else {
            $('pm-bulan-info').textContent = 'Pembayaran otomatis masuk ke rekap bulan dan semester terkait';
        }
    }

    // ----- Bayar beberapa bulan sekaligus (hanya saat mencatat baru, iuran "Per Bulan") -----

    // Mode pilih banyak bulan aktif kalau: bukan mode ubah, dan jenis iuran yang dipilih bulanan
    function modeBanyakBulan() {
        if (idMasukDiedit !== null) {
            return false;
        }
        const jenis = cariJenis(Number($('pm-jenis').value));
        return jenis !== null && jenis.periode === 'Per Bulan';
    }

    // Kode bulan (contoh '2026-12') yang sudah dibayar anggota untuk jenis iuran tertentu
    function bulanSudahDibayarAnggota(nim, idJenis) {
        const hasil = [];
        daftarTransaksi.forEach(function (t) {
            if (t.tipe === 'masuk' && t.nim === nim && t.idJenis === idJenis) {
                hasil.push(t.bulanIuran);
            }
        });
        return hasil;
    }

    // Kode bulan yang dicentang
    function bulanTercentang() {
        const hasil = [];
        $('pm-bulan-multi').querySelectorAll('input[type="checkbox"]:checked').forEach(function (c) {
            hasil.push(c.value);
        });
        return hasil;
    }

    // Total = nominal per bulan x jumlah bulan yang dicentang
    function hitungTotalBulan() {
        const jenis = cariJenis(Number($('pm-jenis').value));
        if (jenis === null || !modeBanyakBulan()) {
            return;
        }
        const jumlah = bulanTercentang().length;
        $('pm-nominal').value = jumlah === 0 ? '' : tulisAngka(jenis.nominal * jumlah);

        if (jumlah > 1) {
            $('pm-bulan-info').textContent = jumlah + ' bulan x ' + formatRupiah(jenis.nominal) + ' = ' +
                formatRupiah(jenis.nominal * jumlah) + '. Tiap bulan dicatat sebagai satu pembayaran';
        } else {
            $('pm-bulan-info').textContent = 'Centang lebih dari satu bulan kalau anggota membayar beberapa bulan sekaligus';
        }
    }

    // Menggambar ulang pilihan bulan sesuai anggota dan jenis iuran yang dipilih
    function segarkanBulan() {
        const banyak = modeBanyakBulan();
        $('pm-bulan').hidden = banyak;
        $('pm-bulan-multi').hidden = !banyak;

        if (!banyak) {
            perbaruiInfoBulan();
            return;
        }

        const nim = $('pm-anggota').value;
        const idJenis = Number($('pm-jenis').value);
        const sudah = nim === '' ? [] : bulanSudahDibayarAnggota(nim, idJenis);
        const sebelumnya = bulanTercentang();
        const bulanIni = tahunSekarang + '-' + duaDigit(bulanSekarang);
        const kode = kodeBulanSemester(ambilSemesterBerjalan());

        let isi = '';
        for (let i = 0; i < kode.length; i++) {
            const terbayar = sudah.indexOf(kode[i]) !== -1;
            // bawaan: bulan berjalan tercentang; pilihan yang sudah dicentang dipertahankan
            const centang = !terbayar && (sebelumnya.length > 0 ? sebelumnya.indexOf(kode[i]) !== -1 : kode[i] === bulanIni);

            isi += '<label class="bulan-item' + (terbayar ? ' sudah' : '') + (centang ? ' terpilih' : '') + '">' +
                '<input type="checkbox" value="' + kode[i] + '"' + (centang ? ' checked' : '') + (terbayar ? ' disabled' : '') + '>' +
                namaBulanIuran(kode[i]) +
                (terbayar ? '<small>sudah bayar</small>' : '') +
                '</label>';
        }
        $('pm-bulan-multi').innerHTML = isi;
        hitungTotalBulan();
    }

    $('pm-bulan-multi').addEventListener('change', function (e) {
        const label = e.target.closest('label');
        if (label !== null) {
            label.classList.toggle('terpilih', e.target.checked);
        }
        hitungTotalBulan();
    });

    // Ganti anggota -> bulan yang sudah dibayar anggota itu ikut berubah
    $('pm-anggota').addEventListener('change', segarkanBulan);

    // Pilih jenis iuran -> nominal terisi otomatis sesuai tagihan
    $('pm-jenis').addEventListener('change', function () {
        const jenis = cariJenis(Number(this.value));
        $('pm-nominal').value = jenis === null ? '' : tulisAngka(jenis.nominal);
        segarkanBulan();
    });

    function selesaiSimpan(pesan) {
        window.tampilToast(pesan, 'sukses');
        if (typeof window.setelahSimpan === 'function') {
            window.setelahSimpan();
        }
    }

    // ---------- 7. Form Pemasukan ----------
    window.bukaPemasukan = function (transaksi) {
        formMasuk.reset();
        bersihkanError(formMasuk);

        isiAnggota(transaksi ? transaksi.nim : '');
        isiJenis(transaksi ? transaksi.idJenis : '');
        isiBulan(transaksi ? transaksi.bulanIuran : '');

        if (transaksi) {
            idMasukDiedit = transaksi.id;
            $('judul-masuk').textContent = 'Ubah Pemasukan';
            $('pm-tanggal').value = transaksi.tanggal;
            $('pm-nominal').value = tulisAngka(transaksi.nominal);
            $('pm-ket').value = transaksi.keterangan;
        } else {
            idMasukDiedit = null;
            $('judul-masuk').textContent = 'Catat Pemasukan';
            $('pm-tanggal').value = hariIni();
        }

        segarkanBulan();
        buka(modalMasuk);
        $('pm-anggota').focus();
    };

    formMasuk.addEventListener('submit', async function (e) {
        e.preventDefault();
        bersihkanError(formMasuk);

        const data = {
            tanggal: $('pm-tanggal').value,
            tipe: 'masuk',
            nim: $('pm-anggota').value,
            idJenis: Number($('pm-jenis').value),
            idKeperluan: 0,
            bulanIuran: $('pm-bulan').value,
            keterangan: $('pm-ket').value.trim(),
            nominal: ambilAngka($('pm-nominal').value)
        };

        // ----- validasi -----
        let adaError = false;

        if (data.nim === '') {
            tampilError('pm-anggota', 'Kolom ini wajib diisi');
            adaError = true;
        }
        if (data.idJenis === 0) {
            tampilError('pm-jenis', 'Kolom ini wajib diisi');
            adaError = true;
        }
        if (data.tanggal === '') {
            tampilError('pm-tanggal', 'Kolom ini wajib diisi');
            adaError = true;
        }
        if (data.nominal <= 0) {
            tampilError('pm-nominal', 'Nominal harus lebih dari 0');
            adaError = true;
        }
        // Mode banyak bulan: bulan diambil dari kotak centang (boleh lebih dari satu)
        const banyakBulan = modeBanyakBulan();
        const daftarBulan = banyakBulan ? bulanTercentang() : [data.bulanIuran];
        let nominalPerBulan = data.nominal;

        if (banyakBulan) {
            if (daftarBulan.length === 0) {
                tampilError('pm-bulan', 'Pilih minimal satu bulan');
                adaError = true;
            } else if (data.nominal > 0 && data.nominal % daftarBulan.length !== 0) {
                tampilError('pm-nominal', 'Nominal harus bisa dibagi rata ke ' + daftarBulan.length + ' bulan');
                adaError = true;
            } else {
                nominalPerBulan = data.nominal / daftarBulan.length;
            }
        }

        if (!banyakBulan && data.bulanIuran === '') {
            tampilError('pm-bulan', 'Kolom ini wajib diisi');
            adaError = true;
        } else if (!banyakBulan && data.nim !== '' && data.idJenis !== 0) {
            // anggota yang sama tidak boleh membayar iuran yang sama dua kali:
            //   - iuran "Per Semester": dicek per semester (cukup sekali dalam satu semester)
            //   - iuran lainnya (Per Bulan): dicek per bulan
            const jenisDipilih = cariJenis(data.idJenis);
            const perSemester = (jenisDipilih !== null && jenisDipilih.periode === 'Per Semester');

            const kembar = daftarTransaksi.some(function (t) {
                if (t.tipe !== 'masuk' || t.nim !== data.nim || t.idJenis !== data.idJenis || t.id === idMasukDiedit) {
                    return false;
                }
                if (perSemester) {
                    return semesterDari(t.bulanIuran) === semesterDari(data.bulanIuran);
                }
                return t.bulanIuran === data.bulanIuran;
            });
            if (kembar) {
                tampilError('pm-bulan', perSemester
                    ? 'Anggota ini sudah membayar iuran tersebut untuk semester ini'
                    : 'Anggota ini sudah membayar iuran tersebut untuk bulan ini');
                adaError = true;
            }
        }

        if (adaError) {
            window.tampilToast('Data gagal disimpan. Periksa kembali isian.', 'gagal');
            return;
        }

        // ----- simpan ke database lewat PHP -----
        const modeUbah = (idMasukDiedit !== null);
        const tombol = formMasuk.querySelector('button[type="submit"]');
        const kirim = {
            tanggal: data.tanggal, nim: data.nim, idJenis: data.idJenis,
            bulanIuran: daftarBulan.length > 1 ? daftarBulan : daftarBulan[0],
            keterangan: data.keterangan, nominal: nominalPerBulan     // nominal per bulan
        };
        const petaKolom = { nim: 'pm-anggota', idJenis: 'pm-jenis', tanggal: 'pm-tanggal', nominal: 'pm-nominal', bulanIuran: 'pm-bulan' };

        tombol.disabled = true;

        try {
            if (modeUbah) {
                kirim.id = idMasukDiedit;
                await panggilApi('PUT', 'pembayaran.php', kirim);
            } else {
                await panggilApi('POST', 'pembayaran.php', kirim);
            }
            await muatSemuaData();
        } catch (err) {
            tombol.disabled = false;
            terapkanGalatServer(err, function (kolom, teks) { tampilError(petaKolom[kolom], teks); });
            window.tampilToast(err.message, 'gagal');
            return;
        }

        tombol.disabled = false;
        tutup(modalMasuk);
        selesaiSimpan(modeUbah ? 'Data berhasil diubah'
            : (daftarBulan.length > 1 ? daftarBulan.length + ' bulan iuran berhasil disimpan' : 'Data berhasil disimpan'));
    });


    // ---------- 8. Form Pengeluaran ----------
    window.bukaPengeluaran = function (transaksi) {
        formKeluar.reset();
        bersihkanError(formKeluar);

        isiKeperluan(transaksi ? transaksi.keperluan : '');

        if (transaksi) {
            idKeluarDiedit = transaksi.id;
            $('judul-keluar').textContent = 'Ubah Pengeluaran';
            $('pg-tanggal').value = transaksi.tanggal;
            $('pg-nominal').value = tulisAngka(transaksi.nominal);
            $('pg-ket').value = transaksi.keterangan;
        } else {
            idKeluarDiedit = null;
            $('judul-keluar').textContent = 'Catat Pengeluaran';
            $('pg-tanggal').value = hariIni();
        }

        buka(modalKeluar);
        $('pg-keperluan').focus();
    };

    formKeluar.addEventListener('submit', async function (e) {
        e.preventDefault();
        bersihkanError(formKeluar);

        const data = {
            tanggal: $('pg-tanggal').value,
            tipe: 'keluar',
            nim: '',
            idJenis: 0,
            keperluan: $('pg-keperluan').value.trim(),
            bulanIuran: '',
            keterangan: $('pg-ket').value.trim(),
            nominal: ambilAngka($('pg-nominal').value)
        };

        let adaError = false;

        if (data.keperluan === '') {
            tampilError('pg-keperluan', 'Kolom ini wajib diisi');
            adaError = true;
        } else if (data.keperluan.length > 150) {
            tampilError('pg-keperluan', 'Keperluan maksimal 150 huruf');
            adaError = true;
        }
        if (data.tanggal === '') {
            tampilError('pg-tanggal', 'Kolom ini wajib diisi');
            adaError = true;
        }
        if (data.nominal <= 0) {
            tampilError('pg-nominal', 'Nominal harus lebih dari 0');
            adaError = true;
        }

        if (adaError) {
            window.tampilToast('Data gagal disimpan. Periksa kembali isian.', 'gagal');
            return;
        }

        // peringatan: pengeluaran lebih besar dari saldo kas (saldo akan jadi minus)
        let saldoTersedia = hitungSaldo();
        if (idKeluarDiedit !== null) {
            const lama = cariTransaksi(idKeluarDiedit);
            if (lama !== null) {
                saldoTersedia = saldoTersedia + lama.nominal;     // nominal lama dikembalikan dulu
            }
        }
        if (data.nominal > saldoTersedia) {
            if (!confirm('Saldo kas ' + formatRupiah(saldoTersedia) + ' tidak cukup untuk pengeluaran ' +
                         formatRupiah(data.nominal) + '. Saldo akan menjadi minus. Tetap simpan?')) {
                return;
            }
        }

        // ----- simpan ke database lewat PHP -----
        const modeUbah = (idKeluarDiedit !== null);
        const tombol = formKeluar.querySelector('button[type="submit"]');
        const kirim = { tanggal: data.tanggal, keperluan: data.keperluan, keterangan: data.keterangan, nominal: data.nominal };
        const petaKolom = { keperluan: 'pg-keperluan', tanggal: 'pg-tanggal', nominal: 'pg-nominal' };

        tombol.disabled = true;

        try {
            if (modeUbah) {
                kirim.id = idKeluarDiedit - GESER_ID_KELUAR;      // id asli di tabel pengeluaran
                await panggilApi('PUT', 'pengeluaran.php', kirim);
            } else {
                await panggilApi('POST', 'pengeluaran.php', kirim);
            }
            await muatSemuaData();
        } catch (err) {
            tombol.disabled = false;
            terapkanGalatServer(err, function (kolom, teks) { tampilError(petaKolom[kolom], teks); });
            window.tampilToast(err.message, 'gagal');
            return;
        }

        tombol.disabled = false;
        tutup(modalKeluar);
        selesaiSimpan(modeUbah ? 'Data berhasil diubah' : 'Data berhasil disimpan');
    });

})();