<?php
// ===== api/pengeluaran.php =====  (FR-04: pengeluaran kas, hanya Bendahara)
//   POST   body: { tanggal, keperluan, keterangan, nominal }        -> catat
//   PUT    body: { id, tanggal, keperluan, keterangan, nominal }    -> ubah
//   DELETE ?id=5                                                    -> hapus

require_once __DIR__ . '/../config/helper.php';
mulaiApi();

$metode = wajibMetode(['POST', 'PUT', 'DELETE']);
wajibBendahara();
$pdo = ambilKoneksi();

function ambilPengeluaranDb($pdo, $id)
{
    $stmt = $pdo->prepare('SELECT id_keluar, tanggal, keperluan, keterangan, nominal FROM pengeluaran WHERE id_keluar = ?');
    $stmt->execute([$id]);
    $b = $stmt->fetch();
    return $b === false ? null : bentukPengeluaran($b);
}

function periksaPengeluaran($data)
{
    $galat = [];

    $tanggal    = bersihkanTeks($data['tanggal'] ?? '');
    $keperluan  = bersihkanTeks($data['keperluan'] ?? '');
    $keterangan = bersihkanTeks($data['keterangan'] ?? '');
    $nominal    = bacaNominal($data['nominal'] ?? null);

    if ($keperluan === '') {
        $galat['keperluan'] = 'Kolom ini wajib diisi';
    } elseif (panjangTeks($keperluan) > 150) {
        $galat['keperluan'] = 'Keperluan maksimal 150 huruf';
    }

    if ($tanggal === '') {
        $galat['tanggal'] = 'Kolom ini wajib diisi';
    } elseif (!tanggalValid($tanggal)) {
        $galat['tanggal'] = 'Tanggal tidak valid';
    }

    if ($nominal === null) {
        $galat['nominal'] = 'Nominal harus lebih dari 0';
    }

    if (panjangTeks($keterangan) > 150) {
        $galat['keterangan'] = 'Keterangan maksimal 150 huruf';
    }

    tolakJikaAdaGalat($galat);

    return [
        'tanggal'    => $tanggal,
        'keperluan'  => $keperluan,
        'keterangan' => $keterangan === '' ? null : $keterangan,
        'nominal'    => $nominal,
    ];
}


if ($metode === 'POST') {
    $d = periksaPengeluaran(bacaJson());

    $stmt = $pdo->prepare('INSERT INTO pengeluaran (tanggal, keperluan, nominal, keterangan) VALUES (?, ?, ?, ?)');
    $stmt->execute([$d['tanggal'], $d['keperluan'], $d['nominal'], $d['keterangan']]);

    sukses(ambilPengeluaranDb($pdo, (int) $pdo->lastInsertId()), 'Data berhasil disimpan', 201);
}


if ($metode === 'PUT') {
    $data = bacaJson();
    $id = bacaId($data['id'] ?? null);

    if ($id === 0 || ambilPengeluaranDb($pdo, $id) === null) {
        gagal(404, 'Data pengeluaran tidak ditemukan.');
    }

    $d = periksaPengeluaran($data);

    $stmt = $pdo->prepare('UPDATE pengeluaran SET tanggal = ?, keperluan = ?, nominal = ?, keterangan = ? WHERE id_keluar = ?');
    $stmt->execute([$d['tanggal'], $d['keperluan'], $d['nominal'], $d['keterangan'], $id]);

    sukses(ambilPengeluaranDb($pdo, $id), 'Data berhasil diubah');
}


// DELETE
$id = bacaId($_GET['id'] ?? null);
if ($id === 0) {
    gagal(400, 'ID tidak valid.');
}

$stmt = $pdo->prepare('DELETE FROM pengeluaran WHERE id_keluar = ?');
$stmt->execute([$id]);

if ($stmt->rowCount() === 0) {
    gagal(404, 'Data pengeluaran tidak ditemukan.');
}

sukses(['id' => $id], 'Data berhasil dihapus');
