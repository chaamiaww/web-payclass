// ===== tema.js =====
// Pelengkap tampilan untuk halaman dalam (setelah login).
// Di layar kecil, sidebar dibuka dalam keadaan diciutkan supaya isi halaman punya ruang.
// Tombol panah di sidebar (dashboard.js) tetap bisa dipakai untuk membukanya.

(function () {
    const sidebar = document.querySelector('.sidebar');

    if (sidebar !== null && window.matchMedia('(max-width: 768px)').matches) {
        sidebar.classList.add('close');
    }
})();


// ===== Dropdown akun di bilah atas (nama pengguna -> Profil dan Keluar) =====
(function () {
    const kotak  = document.getElementById('menu-pengguna');
    if (kotak === null) {
        return;
    }

    const tombol = kotak.querySelector('.pill-tombol');
    const menu   = kotak.querySelector('.pill-menu');

    function tutup() {
        menu.hidden = true;
        tombol.setAttribute('aria-expanded', 'false');
    }

    function bukaTutup() {
        const akanBuka = menu.hidden;
        menu.hidden = !akanBuka;
        tombol.setAttribute('aria-expanded', akanBuka ? 'true' : 'false');
    }

    tombol.addEventListener('click', bukaTutup);

    // klik di luar dropdown, atau tekan Esc, menutupnya
    document.addEventListener('click', function (e) {
        if (!kotak.contains(e.target)) { tutup(); }
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { tutup(); tombol.focus(); }
    });

    // di halaman Profil, kotak nama diberi tanda aktif
    if (window.location.pathname.split('/').pop() === 'profil-saya.html') {
        kotak.classList.add('aktif');
    }
})();
