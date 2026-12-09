// ===== kontak.js =====
// Formulir kontak: nama, email, pesan wajib diisi, email dicek formatnya.
// Pesan dikirim ke PHP (api/kontak.php) dan disimpan di tabel pesan_kontak.
// Membutuhkan api.js (dimuat lebih dulu di kontak.html).

const formKontak   = document.getElementById('form-kontak');
const bannerKontak = document.getElementById('banner-kontak');

const kolomKontak = [
    { id: 'nama',  kosong: 'Nama wajib diisi.' },
    { id: 'email', kosong: 'Email wajib diisi.' },
    { id: 'pesan', kosong: 'Pesan wajib diisi.' }
];

// Memeriksa bentuk email sederhana: teks@teks.teks
function emailValid(teks) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(teks);
}

function tampilBanner(jenis, teks) {
    bannerKontak.className = 'banner banner-' + jenis + ' tampil';
    bannerKontak.textContent = teks;
}

function sembunyiBanner() {
    bannerKontak.className = 'banner';
    bannerKontak.textContent = '';
}

function setGalat(id, teks) {
    const kolom = document.getElementById(id).closest('.isian');
    kolom.classList.toggle('salah', teks !== '');
    document.getElementById('galat-' + id).textContent = teks;
}

// Mengisi pesan galat per kolom. Mengembalikan jumlah kolom yang bermasalah.
function periksaForm() {
    let jumlahSalah = 0;

    kolomKontak.forEach(function (k) {
        const nilai = document.getElementById(k.id).value.trim();
        let galat = '';

        if (nilai === '') {
            galat = k.kosong;
        } else if (k.id === 'email' && !emailValid(nilai)) {
            galat = 'Format email belum benar, contoh: nama@email.com';
        }

        setGalat(k.id, galat);
        if (galat !== '') { jumlahSalah++; }
    });

    return jumlahSalah;
}

// pesan galat hilang begitu pengguna mengetik lagi
kolomKontak.forEach(function (k) {
    document.getElementById(k.id).addEventListener('input', function () {
        setGalat(k.id, '');
        sembunyiBanner();
    });
});

formKontak.addEventListener('submit', async function (e) {
    e.preventDefault();
    sembunyiBanner();

    const semuaKosong = kolomKontak.every(function (k) {
        return document.getElementById(k.id).value.trim() === '';
    });

    if (periksaForm() > 0) {
        tampilBanner('peringatan', semuaKosong
            ? 'Formulir masih kosong. Isi nama, email, dan pesan terlebih dahulu.'
            : 'Data belum lengkap. Periksa kolom yang ditandai merah.');
        return;
    }

    const data = {
        nama: document.getElementById('nama').value.trim(),
        email: document.getElementById('email').value.trim(),
        pesan: document.getElementById('pesan').value.trim()
    };

    const tombol = formKontak.querySelector('button[type="submit"]');
    tombol.disabled = true;

    try {
        await panggilApi('POST', 'kontak.php', data, { tanpaAlih: true });
    } catch (err) {
        tombol.disabled = false;
        terapkanGalatServer(err, setGalat);            // pesan per kolom dari server (kalau ada)
        tampilBanner('peringatan', err.message);
        return;
    }

    tombol.disabled = false;
    tampilBanner('sukses', 'Terima kasih, ' + data.nama + '. Pesanmu sudah terkirim.');
    formKontak.reset();
});
