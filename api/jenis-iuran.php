<?php
// ===== api/jenis-iuran.php =====  (FR-02: CRUD jenis iuran, hanya Bendahara)
//   POST   body: { nama, nominal, periode }        -> tambah
//   PUT    body: { id, nama, nominal, periode }    -> ubah
//   DELETE ?id=3                                   -> hapus (ditolak kalau sudah dipakai pembayaran)

require_once __DIR__ . '/../config/helper.php';
mulaiApi();

$metode = wajibMetode(['POST', 'PUT', 'DELETE']);
wajibBendahara();
$pdo = ambilKoneksi();

function ambilJenisDb($pdo, $id)
{
    $stmt = $pdo->prepare('SELECT id_iuran, nama_iuran, nominal, periode FROM jenis_iuran WHERE id_iuran = ?');
    $stmt->execute([$id]);
    return $stmt->fetch();
}

function periksaJenis($pdo, $data, $idDiubah)
{
    $galat = [];

    $nama    = bersihkanTeks($data['nama'] ?? '');
    $periode = bersihkanTeks($data['periode'] ?? '');
    $nominal = bacaNominal($data['nominal'] ?? null);

    if ($nama === '') {
        $galat['nama'] = 'Kolom ini wajib diisi';
    } elseif (panjangTeks($nama) > 100) {
        $galat['nama'] = 'Nama maksimal 100 huruf';
    } else {
        // nama tidak boleh kembar (huruf besar/kecil dianggap sama)
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM jenis_iuran WHERE nama_iuran = ? AND id_iuran <> ?');
        $stmt->execute([$nama, $idDiubah]);
        if ((int) $stmt->fetchColumn() > 0) {
            $galat['nama'] = 'Jenis iuran ini sudah ada';
        }
    }

    if ($nominal === null) {
        $galat['nominal'] = 'Nominal harus lebih dari 0';
    }

    if (!in_array($periode, daftarPeriode(), true)) {
        $galat['periode'] = 'Periode tidak valid';
    }

    tolakJikaAdaGalat($galat);
    return ['nama' => $nama, 'nominal' => $nominal, 'periode' => $periode];
}


if ($metode === 'POST') {
    $d = periksaJenis($pdo, bacaJson(), 0);

    try {
        $stmt = $pdo->prepare('INSERT INTO jenis_iuran (nama_iuran, nominal, periode) VALUES (?, ?, ?)');
        $stmt->execute([$d['nama'], $d['nominal'], $d['periode']]);
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) === 1062) {
            gagal(409, 'Jenis iuran ini sudah ada.', ['nama' => 'Jenis iuran ini sudah ada']);
        }
        throw $e;
    }

    $id = (int) $pdo->lastInsertId();
    sukses(bentukJenisIuran(ambilJenisDb($pdo, $id)), 'Data berhasil disimpan', 201);
}


if ($metode === 'PUT') {
    $data = bacaJson();
    $id = bacaId($data['id'] ?? null);

    if ($id === 0 || ambilJenisDb($pdo, $id) === false) {
        gagal(404, 'Jenis iuran tidak ditemukan.');
    }

    $d = periksaJenis($pdo, $data, $id);

    try {
        $stmt = $pdo->prepare('UPDATE jenis_iuran SET nama_iuran = ?, nominal = ?, periode = ? WHERE id_iuran = ?');
        $stmt->execute([$d['nama'], $d['nominal'], $d['periode'], $id]);
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) === 1062) {
            gagal(409, 'Jenis iuran ini sudah ada.', ['nama' => 'Jenis iuran ini sudah ada']);
        }
        throw $e;
    }

    sukses(bentukJenisIuran(ambilJenisDb($pdo, $id)), 'Data berhasil diubah');
}


// DELETE
$id = bacaId($_GET['id'] ?? null);
if ($id === 0) {
    gagal(400, 'ID tidak valid.');
}
if (ambilJenisDb($pdo, $id) === false) {
    gagal(404, 'Jenis iuran tidak ditemukan.');
}

// aturan: data master yang masih dipakai transaksi tidak boleh dihapus
$stmt = $pdo->prepare('SELECT COUNT(*) FROM pembayaran WHERE id_iuran = ?');
$stmt->execute([$id]);
if ((int) $stmt->fetchColumn() > 0) {
    gagal(409, 'Tidak dapat dihapus karena masih digunakan oleh transaksi.');
}

try {
    $stmt = $pdo->prepare('DELETE FROM jenis_iuran WHERE id_iuran = ?');
    $stmt->execute([$id]);
} catch (PDOException $e) {
    if (($e->errorInfo[1] ?? 0) === 1451) {
        gagal(409, 'Tidak dapat dihapus karena masih digunakan oleh transaksi.');
    }
    throw $e;
}

sukses(['id' => $id], 'Data berhasil dihapus');
