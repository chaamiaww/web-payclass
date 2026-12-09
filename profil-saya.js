// ===== profil-saya.js =====
// Halaman Profil: menampilkan data diri pengguna yang sedang masuk (hanya lihat).
// Boleh dibuka Bendahara dan Anggota. Kalau belum masuk, jagaHalaman() mengalihkan ke login.
// Membutuhkan data-kas.js dan sesi.js (dimuat lebih dulu di profil-saya.html)

const saya = jagaHalaman('semua');

if (saya !== null) {
    const peran = peranDari(saya);

    // 1. Menu sidebar: tampilkan hanya yang sesuai peran, buang yang satunya
    document.querySelectorAll('.menu[data-peran]').forEach(function (menu) {
        if (menu.getAttribute('data-peran') !== peran) {
            menu.remove();
        }
    });

    // 2. Isi data profil (memakai textContent supaya aman)
    function isi(id, teks) {
        ambil(id).textContent = teks;
    }

    isi('profil-avatar', inisialNama(saya.nama));
    isi('profil-nama', saya.nama);
    isi('profil-jabatan', saya.jabatan);
    isi('profil-nama-lengkap', saya.nama);
    isi('profil-nim', saya.nim);
    isi('profil-kelas', saya.kelas);
    isi('profil-jabatan-detail', saya.jabatan);
    isi('profil-peran', peran === 'bendahara' ? 'Bendahara (mengelola data kas)' : 'Anggota (hanya lihat)');
}
