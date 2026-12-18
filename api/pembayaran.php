<?php
// ===== api/pembayaran.php =====  (FR-03: pembayaran iuran per anggota, hanya Bendahara)
//   POST   body: { tanggal, nim, idJenis, bulanIuran, keterangan, nominal }        -> catat
//          bulanIuran boleh berupa DAFTAR bulan (contoh ["2026-12","2027-01"]) untuk iuran
//          "Per Bulan" yang dibayar sekaligus lebih dari satu bulan. Tiap bulan disimpan sebagai
//          satu baris pembayaran dengan nominal per bulan (nominal = nominal PER BULAN).
//   PUT    body: { id, tanggal, nim, idJenis, bulanIuran, keterangan, nominal }    -> ubah
//   DELETE ?id=12                                                                  -> hapus
//
// Aturan: anggota yang sama tidak boleh membayar iuran yang sama dua kali.
//   - iuran "Per Semester": cukup sekali dalam satu semester
//   - iuran lainnya (Per Bulan): sekali untuk setiap bulan

require_once __DIR__ . '/../config/helper.php';
mulaiApi();

$metode = wajibMetode(['POST', 'PUT', 'DELETE']);
wajibBendahara();
$pdo = ambilKoneksi();

// Memeriksa isian. Mengembalikan data bersih beserta id_anggota dan data jenis iuran.
function periksaPembayaran($pdo, $data, $bolehBanyakBulan = false)
{
    $galat = [];

    $tanggal    = bersihkanTeks($data['tanggal'] ?? '');
    $nim        = bersihkanTeks($data['nim'] ?? '');
    $idJenis    = bacaId($data['idJenis'] ?? null);
    $bulanMentah = $data['bulanIuran'] ?? '';
    $daftarBulan = [];
    $bulan = '';
    if (is_array($bulanMentah)) {
        foreach ($bulanMentah as $b) {
            $daftarBulan[] = bersihkanTeks($b);
        }
        $daftarBulan = array_values(array_unique($daftarBulan));
        sort($daftarBulan);
        $bulan = $daftarBulan[0] ?? '';
    } else {
        $bulan = bersihkanTeks($bulanMentah);
        $daftarBulan = $bulan === '' ? [] : [$bulan];
    }
    $keterangan = bersihkanTeks($data['keterangan'] ?? '');
    $nominal    = bacaNominal($data['nominal'] ?? null);

    $anggota = false;
    if ($nim === '') {
        $galat['nim'] = 'Kolom ini wajib diisi';
    } else {
        $stmt = $pdo->prepare('SELECT id_anggota FROM anggota WHERE nim = ?');
        $stmt->execute([$nim]);
        $anggota = $stmt->fetch();
        if ($anggota === false) {
            $galat['nim'] = 'Anggota tidak ditemukan';
        }
    }

    $jenis = false;
    if ($idJenis === 0) {
        $galat['idJenis'] = 'Kolom ini wajib diisi';
    } else {
        $stmt = $pdo->prepare('SELECT id_iuran, periode FROM jenis_iuran WHERE id_iuran = ?');
        $stmt->execute([$idJenis]);
        $jenis = $stmt->fetch();
        if ($jenis === false) {
            $galat['idJenis'] = 'Jenis iuran tidak ditemukan';
        }
    }

    if ($tanggal === '') {
        $galat['tanggal'] = 'Kolom ini wajib diisi';
    } elseif (!tanggalValid($tanggal)) {
        $galat['tanggal'] = 'Tanggal tidak valid';
    }

    if ($nominal === null) {
        $galat['nominal'] = 'Nominal harus lebih dari 0';
    }

    if (count($daftarBulan) === 0) {
        $galat['bulanIuran'] = 'Pilih minimal satu bulan';
    } else {
        foreach ($daftarBulan as $b) {
            if (!bulanValid($b)) {
                $galat['bulanIuran'] = 'Bulan iuran tidak valid';
                break;
            }
        }
        if (!isset($galat['bulanIuran'])) {
            if (is_array($bulanMentah) && !$bolehBanyakBulan) {
                $galat['bulanIuran'] = 'Bulan iuran tidak valid';
            } elseif (count($daftarBulan) > 1) {
                if ($jenis !== false && $jenis['periode'] === 'Per Semester') {
                    $galat['bulanIuran'] = 'Iuran per semester cukup dibayar sekali';
                } elseif (count($daftarBulan) > 12) {
                    $galat['bulanIuran'] = 'Maksimal 12 bulan sekali bayar';
                }
            }
        }
    }

    if (panjangTeks($keterangan) > 150) {
        $galat['keterangan'] = 'Keterangan maksimal 150 huruf';
    }

    tolakJikaAdaGalat($galat);

    return [
        'id_anggota' => (int) $anggota['id_anggota'],
        'id_iuran'   => (int) $jenis['id_iuran'],
        'periode'    => $jenis['periode'],
        'tanggal'    => $tanggal,
        'bulan'      => $bulan,
        'daftarBulan' => $daftarBulan,
        'keterangan' => $keterangan === '' ? null : $keterangan,
        'nominal'    => $nominal,
    ];
}

// Menyimpan (tambah/ubah) di dalam transaksi database. Baris anggota dikunci selama pengecekan
// pembayaran ganda, jadi dua permintaan bersamaan tidak bisa sama-sama lolos.
function simpanPembayaran($pdo, $d, $idDiubah)
{
    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare('SELECT id_anggota FROM anggota WHERE id_anggota = ? FOR UPDATE');
        $stmt->execute([$d['id_anggota']]);

        if ($d['periode'] === 'Per Semester') {
            $rentang = rentangSemester($pdo, $d['bulan']);
            if ($rentang === null) {
                $pdo->rollBack();
                gagal(422, 'Semester untuk bulan itu belum ada. Tambahkan semesternya dulu.', ['bulanIuran' => 'Semester untuk bulan itu belum ada']);
            }
            $pesan = 'Anggota ini sudah membayar iuran tersebut untuk semester ini';
        } else {
            $rentang = [$d['bulan'], $d['bulan']];
            $pesan = 'Anggota ini sudah membayar iuran tersebut untuk bulan ini';
        }

        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM pembayaran
              WHERE id_anggota = ? AND id_iuran = ? AND bulan_iuran BETWEEN ? AND ? AND id_bayar <> ?'
        );
        $stmt->execute([$d['id_anggota'], $d['id_iuran'], $rentang[0], $rentang[1], $idDiubah]);

        if ((int) $stmt->fetchColumn() > 0) {
            $pdo->rollBack();
            gagal(409, $pesan . '.', ['bulanIuran' => $pesan]);
        }

        if ($idDiubah === 0) {
            $stmt = $pdo->prepare(
                'INSERT INTO pembayaran (id_anggota, id_iuran, tanggal, nominal, keterangan, bulan_iuran)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([$d['id_anggota'], $d['id_iuran'], $d['tanggal'], $d['nominal'], $d['keterangan'], $d['bulan']]);
            $id = (int) $pdo->lastInsertId();
        } else {
            $stmt = $pdo->prepare(
                'UPDATE pembayaran
                    SET id_anggota = ?, id_iuran = ?, tanggal = ?, nominal = ?, keterangan = ?, bulan_iuran = ?
                  WHERE id_bayar = ?'
            );
            $stmt->execute([$d['id_anggota'], $d['id_iuran'], $d['tanggal'], $d['nominal'], $d['keterangan'], $d['bulan'], $idDiubah]);
            $id = $idDiubah;
        }

        $pdo->commit();
        return $id;
    } catch (Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

// Menyimpan pembayaran untuk beberapa bulan sekaligus: satu baris per bulan, semuanya dalam
// satu transaksi database (kalau ada satu bulan yang sudah dibayar, tidak ada yang tersimpan).
function simpanPembayaranBanyak($pdo, $d)
{
    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare('SELECT id_anggota FROM anggota WHERE id_anggota = ? FOR UPDATE');
        $stmt->execute([$d['id_anggota']]);

        $cek = $pdo->prepare(
            'SELECT COUNT(*) FROM pembayaran
              WHERE id_anggota = ? AND id_iuran = ? AND bulan_iuran = ?'
        );
        $sudah = [];
        foreach ($d['daftarBulan'] as $b) {
            $cek->execute([$d['id_anggota'], $d['id_iuran'], $b]);
            if ((int) $cek->fetchColumn() > 0) {
                $sudah[] = $b;
            }
        }

        if (count($sudah) > 0) {
            $pdo->rollBack();
            $pesan = 'Bulan ini sudah dibayar: ' . implode(', ', $sudah);
            gagal(409, $pesan . '.', ['bulanIuran' => $pesan]);
        }

        $ins = $pdo->prepare(
            'INSERT INTO pembayaran (id_anggota, id_iuran, tanggal, nominal, keterangan, bulan_iuran)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $daftarId = [];
        foreach ($d['daftarBulan'] as $b) {
            $ins->execute([$d['id_anggota'], $d['id_iuran'], $d['tanggal'], $d['nominal'], $d['keterangan'], $b]);
            $daftarId[] = (int) $pdo->lastInsertId();
        }

        $pdo->commit();
        return $daftarId;
    } catch (Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}


if ($metode === 'POST') {
    $d = periksaPembayaran($pdo, bacaJson(), true);

    if (count($d['daftarBulan']) > 1) {
        $daftarId = simpanPembayaranBanyak($pdo, $d);
        $hasil = [];
        foreach ($daftarId as $idBaru) {
            $hasil[] = ambilPembayaran($idBaru);
        }
        sukses($hasil, count($daftarId) . ' bulan iuran berhasil disimpan', 201);
    }

    $id = simpanPembayaran($pdo, $d, 0);
    sukses(ambilPembayaran($id), 'Data berhasil disimpan', 201);
}


if ($metode === 'PUT') {
    $data = bacaJson();
    $id = bacaId($data['id'] ?? null);

    if ($id === 0 || ambilPembayaran($id) === null) {
        gagal(404, 'Data pembayaran tidak ditemukan.');
    }

    $d = periksaPembayaran($pdo, $data);
    simpanPembayaran($pdo, $d, $id);
    sukses(ambilPembayaran($id), 'Data berhasil diubah');
}


// DELETE
$id = bacaId($_GET['id'] ?? null);
if ($id === 0) {
    gagal(400, 'ID tidak valid.');
}

$stmt = $pdo->prepare('DELETE FROM pembayaran WHERE id_bayar = ?');
$stmt->execute([$id]);

if ($stmt->rowCount() === 0) {
    gagal(404, 'Data pembayaran tidak ditemukan.');
}

sukses(['id' => $id], 'Data berhasil dihapus');
