// ===== navigasi.js =====
// Dipakai di halaman depan (index, profil, kontak, 404) dan login.
// Isinya: 1) menu hamburger di layar kecil, 2) penanda menu aktif,
//         3) penjaga tautan tidak valid, 4) notifikasi peringatan.
// Untuk menambah halaman baru, cukup tambahkan nama berkasnya di daftarHalaman.

(function () {

    // 1. Daftar halaman yang boleh dituju lewat tautan di halaman depan
    const daftarHalaman = [
        'index.html', 'profil.html', 'kontak.html', 'login.html', '404.html',
        'dashboard.html', 'dashboard-anggota.html', 'ganti-sandi.html'
    ];

    // Urutan halaman: perkenalan -> profil -> kontak -> login
    const urutanHalaman = ['index.html', 'profil.html', 'kontak.html', 'login.html'];

    // 2. Notifikasi peringatan di bagian bawah layar
    let wadahToast = null;
    let waktuToast = null;

    function tampilPeringatan(teks) {
        if (wadahToast === null) {
            wadahToast = document.createElement('div');
            wadahToast.className = 'toast-depan';
            wadahToast.setAttribute('role', 'alert');
            document.body.appendChild(wadahToast);
        }
        wadahToast.textContent = teks;
        wadahToast.classList.add('tampil');
        clearTimeout(waktuToast);
        waktuToast = setTimeout(function () {
            wadahToast.classList.remove('tampil');
        }, 3500);
    }
    window.tampilPeringatan = tampilPeringatan;

    // Nama berkas dari sebuah alamat, contoh: "profil.html#foo" -> "profil.html"
    function namaBerkas(alamat) {
        const tanpaHash = alamat.split('#')[0].split('?')[0];
        const bagian = tanpaHash.split('/');
        return bagian[bagian.length - 1];
    }

    // Tautan dianggap tidak valid kalau kosong, hanya "#", atau tujuannya tidak terdaftar
    function tautanValid(alamat) {
        if (alamat === null || alamat.trim() === '' || alamat.trim() === '#') {
            return false;
        }
        if (/^(https?:|mailto:|tel:)/i.test(alamat)) {
            return true;
        }
        if (alamat.charAt(0) === '#') {
            return document.getElementById(alamat.slice(1)) !== null;
        }
        return daftarHalaman.indexOf(namaBerkas(alamat)) !== -1;
    }

    document.addEventListener('click', function (e) {
        const tautan = e.target.closest('a');
        if (tautan === null) {
            return;
        }
        if (!tautanValid(tautan.getAttribute('href'))) {
            e.preventDefault();
            tampilPeringatan('Tautan tidak valid atau halaman belum tersedia.');
        }
    });

    // 3. Menu hamburger
    const tombolMenu = document.getElementById('menu-toggle');
    const menu = document.getElementById('menu-utama');

    if (tombolMenu !== null && menu !== null) {
        tombolMenu.addEventListener('click', function () {
            const terbuka = menu.classList.toggle('buka');
            tombolMenu.setAttribute('aria-expanded', terbuka ? 'true' : 'false');
        });
    }

    // 4. Tandai menu yang sedang aktif
    const halamanIni = namaBerkas(window.location.pathname) || 'index.html';
    document.querySelectorAll('.navbar-menu a').forEach(function (a) {
        if (namaBerkas(a.getAttribute('href') || '') === halamanIni && !a.classList.contains('navbar-masuk')) {
            a.classList.add('aktif');
        }
    });

    // 5. Nomor langkah ("Langkah 2 dari 4") diisi dari urutan halaman
    const penandaLangkah = document.getElementById('penanda-langkah');
    const nomor = urutanHalaman.indexOf(halamanIni);
    if (penandaLangkah !== null && nomor !== -1) {
        penandaLangkah.textContent = 'Langkah ' + (nomor + 1) + ' dari ' + urutanHalaman.length;
    }

})();
