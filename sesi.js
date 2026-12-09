// ===== sesi.js =====
// Mengetahui siapa yang sedang masuk dan menjaga halaman sesuai peran:
//   - Bendahara  -> halaman pengelola (dashboard.html, data-anggota.html, dst.)
//   - Anggota    -> halaman lihat saja (dashboard-anggota.html, riwayat-iuran.html)
// Sesi login disimpan di SERVER (sesi PHP + cookie), bukan di browser.
// Data pengguna yang sedang masuk dikirim server lewat api/data.php dan ditaruh di penggunaSaatIni.
// Membutuhkan api.js dan data-kas.js (dimuat lebih dulu).

(function () {

    // Anggota yang sedang masuk (null kalau belum masuk)
    window.penggunaLogin = function () {
        return penggunaSaatIni;
    };

    // Peran: jabatan Bendahara -> 'bendahara', selain itu -> 'anggota' (hanya lihat)
    window.peranDari = function (anggota) {
        return anggota.jabatan === 'Bendahara' ? 'bendahara' : 'anggota';
    };

    window.halamanAwal = function (peran) {
        return peran === 'bendahara' ? 'dashboard.html' : 'dashboard-anggota.html';
    };

    // Keluar: hapus sesi di server, lalu kembali ke halaman login
    async function keluar(e) {
        e.preventDefault();

        try {
            await panggilApi('POST', 'auth.php?aksi=keluar', null, { tanpaAlih: true });
        } catch (err) {
            // sesi di server gagal dihapus: tetap kembali ke login, tapi beri tahu penyebabnya
            window.alert('Keluar belum tercatat di server: ' + err.message);
        }

        window.location.replace('login.html');
    }

    // Dipanggil di awal setiap halaman. peranHalaman: 'bendahara', 'anggota',
    // atau 'semua' (boleh dibuka peran apa pun asal sudah masuk, contoh: halaman Profil).
    // Mengembalikan data pengguna kalau boleh masuk, atau null kalau dialihkan.
    window.jagaHalaman = function (peranHalaman) {
        const pengguna = window.penggunaLogin();

        if (pengguna === null) {
            window.location.replace('login.html');
            return null;
        }

        const peran = window.peranDari(pengguna);
        if (peranHalaman !== 'semua' && peran !== peranHalaman) {
            window.location.replace(window.halamanAwal(peran));
            return null;
        }

        // isi nama dan peran di sidebar dan bilah atas
        const nama   = document.querySelector('.user-name');
        const jabatan = document.querySelector('.user-role');
        const avatar = document.querySelector('.avatar');
        const pil    = document.querySelector('.pill-nama');
        const pilAvatar = document.querySelector('.pill-avatar');

        if (nama !== null)    { nama.textContent = pengguna.nama; }
        if (jabatan !== null) { jabatan.textContent = pengguna.jabatan; }
        if (avatar !== null)  { avatar.textContent = inisialNama(pengguna.nama).slice(0, 1); }
        if (pil !== null)     { pil.textContent = pengguna.nama.split(' ')[0]; }
        if (pilAvatar !== null) { pilAvatar.textContent = inisialNama(pengguna.nama).slice(0, 1); }

        // tombol Keluar (dipasang sekali saja walau jagaHalaman dipanggil lebih dari sekali)
        document.querySelectorAll('.logout a, .pill-keluar').forEach(function (tombol) {
            if (tombol.dataset.terpasang !== '1') {
                tombol.dataset.terpasang = '1';
                tombol.addEventListener('click', keluar);
            }
        });

        return pengguna;
    };

})();
