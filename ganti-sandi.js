// ===== ganti-sandi.js =====
// Halaman Ganti Kata Sandi. Dipakai dalam dua keadaan:
//   - Wajib : akun masih memakai kata sandi awal (NIM), jadi tidak bisa ke mana-mana sebelum menggantinya.
//   - Sukarela: pengguna membuka dari menu nama di pojok kanan atas, dan boleh kembali.
// Kata sandi baru dikirim ke PHP (api/auth.php?aksi=ganti-sandi) dan disimpan sebagai hash.
// Membutuhkan api.js dan sesi.js (dimuat lebih dulu).

const form       = document.getElementById('form-sandi');
const subForm    = document.getElementById('sub-form');
const penjelasan = document.getElementById('penjelasan');
const pesanUmum  = document.getElementById('pesan-sandi');
const tombol     = document.getElementById('tombol-simpan');
const tautan     = document.getElementById('tautan-bawah');

const kolom = {
    sandiLama: document.getElementById('sandi-lama'),
    sandiBaru: document.getElementById('sandi-baru'),
    sandiUlang: document.getElementById('sandi-ulang')
};
const idGalat = { sandiLama: 'galat-sandi-lama', sandiBaru: 'galat-sandi-baru', sandiUlang: 'galat-sandi-ulang' };

let pengguna = null;      // akun yang sedang masuk
let peran = '';           // 'bendahara' atau 'anggota'


// 1. Lihat / sembunyikan kata sandi
document.querySelectorAll('.mata').forEach(function (ikon) {
    ikon.addEventListener('click', function () {
        const input = document.getElementById(ikon.dataset.untuk);
        const tampil = input.type === 'password';

        input.type = tampil ? 'text' : 'password';
        ikon.className = (tampil ? 'bx bx-hide' : 'bx bx-show') + ' mata';
    });
});


// 2. Pesan kesalahan
function tampilGalat(nama, teks) {
    document.getElementById(idGalat[nama]).textContent = teks;
}

function bersihkanGalat() {
    Object.keys(idGalat).forEach(function (nama) { tampilGalat(nama, ''); });
    pesanUmum.textContent = '';
}

// pesan hilang begitu pengguna mengetik lagi
Object.keys(kolom).forEach(function (nama) {
    kolom[nama].addEventListener('input', bersihkanGalat);
});


// 3. Memeriksa isian (aturan yang sama dengan di server)
function periksa() {
    const lama = kolom.sandiLama.value;
    const baru = kolom.sandiBaru.value;
    const ulang = kolom.sandiUlang.value;
    let salah = false;

    if (lama === '') {
        tampilGalat('sandiLama', 'Kata sandi lama wajib diisi');
        salah = true;
    }

    if (baru === '') {
        tampilGalat('sandiBaru', 'Kata sandi baru wajib diisi');
        salah = true;
    } else if (baru.length < 8) {
        tampilGalat('sandiBaru', 'Kata sandi minimal 8 karakter');
        salah = true;
    } else if (baru.length > 72) {
        tampilGalat('sandiBaru', 'Kata sandi maksimal 72 karakter');
        salah = true;
    } else if (pengguna !== null && baru === pengguna.nim) {
        tampilGalat('sandiBaru', 'Kata sandi tidak boleh sama dengan NIM');
        salah = true;
    } else if (!/[A-Za-z]/.test(baru) || !/\d/.test(baru)) {
        tampilGalat('sandiBaru', 'Kata sandi harus mengandung huruf dan angka');
        salah = true;
    } else if (baru === lama) {
        tampilGalat('sandiBaru', 'Harus berbeda dari kata sandi lama');
        salah = true;
    }

    if (ulang === '') {
        tampilGalat('sandiUlang', 'Ulangi kata sandi baru');
        salah = true;
    } else if (ulang !== baru) {
        tampilGalat('sandiUlang', 'Kata sandi tidak sama');
        salah = true;
    }

    return !salah;
}


// 4. Kirim ke server
form.addEventListener('submit', async function (e) {
    e.preventDefault();
    bersihkanGalat();

    if (pengguna === null || !periksa()) {
        return;
    }

    tombol.disabled = true;

    try {
        await panggilApi('POST', 'auth.php?aksi=ganti-sandi', {
            sandiLama: kolom.sandiLama.value,
            sandiBaru: kolom.sandiBaru.value
        });
    } catch (err) {
        tombol.disabled = false;
        // pesan per kolom dari server (kalau ada), selain itu pesan umum
        if (!terapkanGalatServer(err, tampilGalat)) {
            pesanUmum.textContent = err.message;
        }
        return;
    }

    window.location.href = halamanAwal(peran);
});


// 5. Keluar (kalau wajib ganti, tidak ada tombol kembali)
tautan.addEventListener('click', async function (e) {
    if (tautan.dataset.mode !== 'keluar') {
        return;     // mode kembali: biarkan tautan biasa
    }

    e.preventDefault();

    try {
        await panggilApi('POST', 'auth.php?aksi=keluar', null, { tanpaAlih: true });
    } catch (err) {
        // tetap kembali ke login
    }
    window.location.replace('login.html');
});


// 6. Saat halaman dibuka: cek siapa yang masuk dan apakah wajib ganti
async function mulai() {
    let hasil;

    try {
        hasil = await panggilApi('GET', 'auth.php?aksi=saya');     // 401 -> otomatis ke halaman login
    } catch (err) {
        subForm.textContent = err.message;
        tombol.disabled = true;
        return;
    }

    pengguna = hasil.pengguna;
    peran = hasil.peran;

    if (hasil.wajibGanti) {
        subForm.textContent = 'Demi keamanan, ganti kata sandi awalmu sebelum melanjutkan.';
        penjelasan.textContent = 'Kata sandi awalmu masih sama dengan NIM. Buat yang baru sebelum memakai aplikasi.';
        tautan.textContent = 'Keluar';
        tautan.href = 'login.html';
        tautan.dataset.mode = 'keluar';
    } else {
        subForm.textContent = 'Masukkan kata sandi lama, lalu buat yang baru.';
        tautan.textContent = 'Kembali';
        tautan.href = halamanAwal(peran);
        tautan.dataset.mode = 'kembali';
    }

    kolom.sandiLama.focus();
}

mulai();
