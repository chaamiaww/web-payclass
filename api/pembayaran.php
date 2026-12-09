<?php
// ===== api/pembayaran.php =====  (FR-03: pembayaran iuran per anggota, hanya Bendahara)
//   POST   body: { tanggal, nim, idJenis, bulanIuran, keterangan, nominal }        -> catat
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
function periksaPembayaran($pdo, $data)
{
    $galat = [];

    $tanggal    = bersihkanTeks($data['tanggal'] ?? '');
    $nim        = bersihkanTeks($data['nim'] ?? '');
    $idJenis    = bacaId($data['idJenis'] ?? null);
    $bulan      = bersihkanTeks($data['bulanIuran'] ?? '');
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

    if ($bulan === '') {
        $galat['bulanIuran'] = 'Kolom ini wajib diisi';
    } elseif (!bulanValid($bulan)) {
        $galat['bulanIuran'] = 'Bulan iuran tidak valid';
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
            $rentang = rentangSemester($d['bulan']);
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


if ($metode === 'POST') {
    $d = periksaPembayaran($pdo, bacaJson());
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
