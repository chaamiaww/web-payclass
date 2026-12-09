// ===== login.js =====
// Halaman Masuk. NIM dan kata sandi dikirim ke PHP (api/auth.php), yang mencocokkannya
// dengan tabel anggota di database. Kata sandi tidak pernah dicek di browser.
// Membutuhkan api.js dan sesi.js (dimuat lebih dulu di login.html)

const inputNim = document.getElementById('nim');
const inputPw  = document.getElementById('password');
const mata     = document.getElementById('mata');
const form     = document.querySelector('form');
const pesan    = document.getElementById('pesan-login');
const tombolMasuk = form.querySelector('button[type="submit"]');

// lihat / sembunyikan kata sandi
mata.addEventListener('click', function () {
    if (inputPw.type === 'password') {
        inputPw.type = 'text';
        mata.className = 'bx bx-hide';
    } else {
        inputPw.type = 'password';
        mata.className = 'bx bx-show';
    }
});

// pesan kesalahan hilang begitu pengguna mengetik lagi
[inputNim, inputPw].forEach(function (kolom) {
    kolom.addEventListener('input', function () {
        pesan.textContent = '';
    });
});

// tombol Masuk
form.addEventListener('submit', async function (e) {
    e.preventDefault();

    const nim = inputNim.value.trim();

    if (nim === '' || inputPw.value.trim() === '') {
        pesan.textContent = 'NIM dan kata sandi wajib diisi.';
        return;
    }

    tombolMasuk.disabled = true;
    pesan.textContent = '';

    try {
        const hasil = await panggilApi('POST', 'auth.php?aksi=masuk', { nim: nim, password: inputPw.value }, { tanpaAlih: true });
        // kata sandi awal (NIM) wajib diganti dulu sebelum memakai aplikasi
        window.location.href = hasil.wajibGanti ? 'ganti-sandi.html' : halamanAwal(hasil.peran);
    } catch (err) {
        pesan.textContent = err.message;
        tombolMasuk.disabled = false;
    }
});
