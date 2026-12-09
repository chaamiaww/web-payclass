// ===== profil.js =====
// Data tim pengembang. Untuk menambah anggota, tambahkan satu objek di daftarTim.
//   kelompok : judul kelompok jabatan (anggota dengan kelompok sama tampil bersama)
//   foto     : lokasi berkas foto (kosong = tampil inisial)
//   peran    : judul peran/modul
//   tugas    : daftar tugas

const daftarTim = [
    {
        kelompok: 'Ketua',
        nama: 'Benediktus Aprilian Lado',
        jabatan: 'Ketua',
        foto: 'foto/benediktus.png',
        peran: 'Peran 1: Modul Pembayaran dan Pengeluaran Kas',
        tugas: [
            'CRUD pembayaran iuran',
            'CRUD pengeluaran kas',
            'Pencarian dan filter transaksi',
            'Rekapitulasi pemasukan, pengeluaran, saldo kas, dan dasbor'
        ]
    },
    {
        kelompok: 'Anggota',
        nama: 'Charisa Dwi Putri',
        jabatan: 'Anggota',
        foto: 'foto/charisa.png',
        peran: 'Peran 2: Modul Anggota dan Iuran',
        tugas: [
            'CRUD anggota',
            'CRUD jenis iuran',
            'Pencarian dan filter anggota dan iuran',
            'Rekapitulasi pembayaran iuran yang relevan'
        ]
    }
];


// Membuat elemen dengan kelas dan teks (memakai textContent supaya aman)
function buatElemen(tag, kelas, teks) {
    const el = document.createElement(tag);
    if (kelas) { el.className = kelas; }
    if (teks !== undefined) { el.textContent = teks; }
    return el;
}

// Inisial untuk foto yang tidak ada: "Charisa Dwi Putri" -> "CP"
function inisial(nama) {
    const kata = nama.trim().split(/\s+/);
    let hasil = kata[0].charAt(0);
    if (kata.length > 1) { hasil += kata[kata.length - 1].charAt(0); }
    return hasil.toUpperCase();
}

function buatFoto(anggota) {
    const pengganti = buatElemen('div', 'foto-tim foto-inisial', inisial(anggota.nama));

    if (!anggota.foto) {
        return pengganti;
    }

    const gambar = buatElemen('img', 'foto-tim');
    gambar.src = anggota.foto;
    gambar.alt = 'Foto ' + anggota.nama;
    // kalau berkas foto gagal dimuat, ganti dengan inisial
    gambar.addEventListener('error', function () {
        gambar.replaceWith(pengganti);
    });
    return gambar;
}

function buatKartu(anggota) {
    const kartu = buatElemen('article', 'kartu-tim');
    const isi = buatElemen('div');
    const daftar = buatElemen('ul', 'tim-tugas');

    anggota.tugas.forEach(function (t) {
        daftar.appendChild(buatElemen('li', '', t));
    });

    isi.appendChild(buatElemen('h3', 'tim-nama', anggota.nama));
    isi.appendChild(buatElemen('span', 'tim-jabatan', anggota.jabatan));
    isi.appendChild(buatElemen('p', 'tim-peran', anggota.peran));
    isi.appendChild(daftar);

    kartu.appendChild(buatFoto(anggota));
    kartu.appendChild(isi);
    return kartu;
}

function tampilkanTim() {
    const wadah = document.getElementById('daftar-tim');

    if (daftarTim.length === 0) {
        wadah.appendChild(buatElemen('p', 'pesan-kosong-depan', 'Data pengembang belum tersedia.'));
        return;
    }

    // kelompokkan menurut jabatan, urutan kemunculan dipertahankan
    const urutanKelompok = [];
    const isiKelompok = {};

    daftarTim.forEach(function (anggota) {
        if (!isiKelompok[anggota.kelompok]) {
            isiKelompok[anggota.kelompok] = [];
            urutanKelompok.push(anggota.kelompok);
        }
        isiKelompok[anggota.kelompok].push(anggota);
    });

    urutanKelompok.forEach(function (nama) {
        const bagian = buatElemen('section', 'kelompok');
        const grid = buatElemen('div', isiKelompok[nama].length > 1 ? 'grid-kartu grid-dua' : 'grid-kartu grid-satu');

        bagian.appendChild(buatElemen('h2', '', nama));
        isiKelompok[nama].forEach(function (anggota) {
            grid.appendChild(buatKartu(anggota));
        });
        bagian.appendChild(grid);
        wadah.appendChild(bagian);
    });
}

tampilkanTim();
