<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method Not Allowed']);
    exit;
}

$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 2 * 1024 * 1024) {
    http_response_code(413);
    echo json_encode(['ok' => false, 'error' => 'Payload terlalu besar']);
    exit;
}

$body = json_decode($raw, true);
if (!is_array($body)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'JSON tidak valid']);
    exit;
}

// Buang field liar di luar skema
unset($body['imageDataUrl'], $body['photo'], $body['snapshot'], $body['audioBlob'], $body['audioData'], $body['clipboardText'], $body['fullText']);

$allowedPerms = ['belum_diuji', 'diizinkan', 'ditolak', 'tidak_didukung'];
$perms = [];
foreach (['gps', 'camera', 'microphone', 'notification', 'clipboard', 'gyroscope', 'mediaDevices'] as $key) {
    $val = $body['permissions'][$key] ?? 'belum_diuji';
    $perms[$key] = in_array($val, $allowedPerms, true) ? $val : 'belum_diuji';
}

$gps = null;
if ($perms['gps'] === 'diizinkan' && isset($body['gps']) && is_array($body['gps'])) {
    $lat = filter_var($body['gps']['lat'] ?? null, FILTER_VALIDATE_FLOAT);
    $lng = filter_var($body['gps']['lng'] ?? null, FILTER_VALIDATE_FLOAT);
    $acc = filter_var($body['gps']['accuracy'] ?? null, FILTER_VALIDATE_INT);
    $alt = isset($body['gps']['altitude']) && is_string($body['gps']['altitude']) ? substr($body['gps']['altitude'], 0, 64) : null;
    $spd = isset($body['gps']['speed']) && is_string($body['gps']['speed']) ? substr($body['gps']['speed'], 0, 64) : null;
    if ($lat !== false && $lng !== false && $lat >= -90 && $lat <= 90 && $lng >= -180 && $lng <= 180) {
        $gps = [
            'lat' => round($lat, 6),
            'lng' => round($lng, 6),
            'accuracy' => $acc !== false ? $acc : null,
            'altitude' => $alt,
            'speed' => $spd,
        ];
    }
}

$fotoBase64 = null;
if (
    $perms['camera'] === 'diizinkan' &&
    isset($body['foto_base64']) &&
    is_string($body['foto_base64'])
) {
    $candidateFoto = trim($body['foto_base64']);
    if (
        strlen($candidateFoto) <= 600000 &&
        preg_match('/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/', $candidateFoto) === 1
    ) {
        $fotoBase64 = $candidateFoto;
    }
}

$audioBase64 = null;
if (
    $perms['microphone'] === 'diizinkan' &&
    isset($body['audio_base64']) &&
    is_string($body['audio_base64'])
) {
    $candidateAudio = trim($body['audio_base64']);
    if (
        strlen($candidateAudio) <= 1200000 &&
        preg_match('/^data:audio\/(webm|ogg|mp4|mpeg|wav)(?:;[a-z0-9=.-]+)*;base64,[A-Za-z0-9+\/=]+$/i', $candidateAudio) === 1
    ) {
        $audioBase64 = $candidateAudio;
    }
}

$clipboardText = null;
if (
    $perms['clipboard'] === 'diizinkan' &&
    isset($body['clipboard_text']) &&
    is_string($body['clipboard_text'])
) {
    $cleaned = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $body['clipboard_text']);
    $clipboardText = mb_substr($cleaned ?? '', 0, 4000, 'UTF-8');
}

$incomingCode = isset($body['delete_code']) && is_string($body['delete_code']) ? $body['delete_code'] : '';
$deleteCode = preg_match('/^DEL-[A-F0-9]{8}$/', $incomingCode)
    ? $incomingCode
    : 'DEL-' . strtoupper(bin2hex(random_bytes(4)));

$storageDir = dirname(__DIR__, 2) . '/private_visit_logs';
if (!is_dir($storageDir)) {
    @mkdir($storageDir, 0750, true);
}
$logFile = $storageDir . '/visits.json';

$records = [];
if (is_file($logFile)) {
    $existing = json_decode((string) file_get_contents($logFile), true);
    if (is_array($existing)) {
        $records = $existing;
    }
}

$entry = [
    'delete_code' => $deleteCode,
    'updated_at' => gmdate('c'),
    'network' => is_array($body['network'] ?? null) ? $body['network'] : [],
    'hardware' => is_array($body['hardware'] ?? null) ? $body['hardware'] : [],
    'display' => is_array($body['display'] ?? null) ? $body['display'] : [],
    'fingerprint' => is_array($body['fingerprint'] ?? null) ? $body['fingerprint'] : [],
    'storage' => is_array($body['storage'] ?? null) ? $body['storage'] : [],
    'telemetry' => is_array($body['telemetry'] ?? null) ? $body['telemetry'] : [],
    'permissions' => $perms,
    'gps' => $gps,
];

if ($fotoBase64 !== null) {
    $entry['foto_base64'] = $fotoBase64;
}
if ($audioBase64 !== null) {
    $entry['audio_base64'] = $audioBase64;
}
if ($clipboardText !== null) {
    $entry['clipboard_text'] = $clipboardText;
}

$updated = false;
foreach ($records as $idx => $rec) {
    if (($rec['delete_code'] ?? '') === $deleteCode) {
        $entry['created_at'] = $rec['created_at'] ?? gmdate('c');
        if ($fotoBase64 === null && isset($rec['foto_base64'])) {
            $entry['foto_base64'] = $rec['foto_base64'];
        }
        if ($audioBase64 === null && isset($rec['audio_base64'])) {
            $entry['audio_base64'] = $rec['audio_base64'];
        }
        if ($clipboardText === null && array_key_exists('clipboard_text', $rec)) {
            $entry['clipboard_text'] = $rec['clipboard_text'];
        }
        $records[$idx] = $entry;
        $updated = true;
        break;
    }
}

if (!$updated) {
    $entry['created_at'] = gmdate('c');
    $records[] = $entry;
    if (count($records) > 2000) {
        $records = array_slice($records, -2000);
    }
}

@file_put_contents($logFile, json_encode($records, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), LOCK_EX);

echo json_encode([
    'ok' => true,
    'delete_code' => $deleteCode,
    'updated' => $updated,
    'server_time_ms' => (int) round(microtime(true) * 1000),
    'server_time_iso' => gmdate('c'),
]);
