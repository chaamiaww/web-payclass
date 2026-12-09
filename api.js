// ===== api.js =====
// Penghubung JavaScript <-> PHP. Semua permintaan ke folder api/ lewat satu fungsi: panggilApi().
// Menggantikan localStorage: data tidak lagi disimpan di browser, tetapi di database MySQL.
//
// Contoh:
//   const hasil = await panggilApi('POST', 'anggota.php', { nim: '...', nama: '...' });
//
// Kalau server menolak (data tidak valid, belum login, dst.), panggilApi melempar GalatApi:
//   err.message  -> pesan siap tampil untuk pengguna
//   err.kodeHttp -> kode HTTP (0 = tidak bisa terhubung ke server)
//   err.galat    -> pesan per kolom, contoh { nim: 'NIM ini sudah terdaftar' }
//   err.kode     -> kode khusus dari server (contoh: 'wajib_ganti_sandi'), kalau ada

const ALAMAT_API = 'api/';

class GalatApi extends Error {
    constructor(pesan, kodeHttp, galat, kode) {
        super(pesan);
        this.name = 'GalatApi';
        this.kodeHttp = kodeHttp || 0;
        this.galat = galat || {};
        this.kode = kode || '';
    }
}

// opsi.tanpaAlih = true: jangan alihkan ke halaman login saat server menjawab 401 (dipakai oleh halaman login)
async function panggilApi(metode, berkas, data, opsi) {
    opsi = opsi || {};

    const permintaan = {
        method: metode,
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'fetch' }
    };

    if (data !== undefined && data !== null) {
        permintaan.headers['Content-Type'] = 'application/json';
        permintaan.body = JSON.stringify(data);
    }

    let respons;
    try {
        respons = await fetch(ALAMAT_API + berkas, permintaan);
    } catch (err) {
        if (window.location.protocol === 'file:') {
            throw new GalatApi('Aplikasi harus dibuka lewat server (contoh: http://localhost/payclass/), bukan langsung dari file.', 0);
        }
        throw new GalatApi('Tidak dapat terhubung ke server. Pastikan Apache dan MySQL sudah berjalan.', 0);
    }

    let isi;
    try {
        isi = await respons.json();
    } catch (err) {
        throw new GalatApi('Server memberi respons yang tidak dapat dibaca. Pastikan PHP berjalan di folder aplikasi ini.', respons.status);
    }

    // sesi habis atau belum masuk: kembali ke halaman login
    if (respons.status === 401 && !opsi.tanpaAlih) {
        window.location.replace('login.html');
        throw new GalatApi(isi.pesan || 'Sesi berakhir. Silakan masuk kembali.', 401);
    }

    // pengguna wajib mengganti kata sandi dulu: semua halaman lain mengarahkannya ke halaman ganti kata sandi
    if (respons.status === 403 && isi.kode === 'wajib_ganti_sandi' && !opsi.tanpaAlih
        && !window.location.pathname.endsWith('ganti-sandi.html')) {
        window.location.replace('ganti-sandi.html');
        throw new GalatApi(isi.pesan, 403, null, isi.kode);
    }

    if (!respons.ok || isi.status !== 'sukses') {
        throw new GalatApi(isi.pesan || 'Permintaan gagal.', respons.status, isi.galat, isi.kode);
    }

    return isi.data === undefined ? null : isi.data;
}

// Menampilkan pesan per kolom dari server memakai fungsi tampilError milik halaman.
// Mengembalikan true kalau ada kolom yang berhasil diberi pesan.
function terapkanGalatServer(err, tampilError) {
    let ada = false;

    Object.keys(err.galat || {}).forEach(function (kolom) {
        try {
            tampilError(kolom, err.galat[kolom]);
            ada = true;
        } catch (e) {
            // kolom itu tidak ada di form ini: abaikan
        }
    });

    return ada;
}
