import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMapLinks,
  buildSocialEngineeringReveal,
  computeClockSkewLabel,
  computeVisitStats,
  estimateVpnProxyStatus,
  formatCodecSummary,
  formatCompactJson,
  formatReportText,
  formatShortUserAgent,
  hashStringFnv1a,
  isSafeHttpsUrl,
  maskClipboardSample,
  nextVisitorCookieState,
  parseCloudflareTrace,
  parseCookieEntries,
  parseCookieMap,
  sanitizeHttpUrl,
} from './analytics';

test('hashStringFnv1a produces stable 8-char hex digest', () => {
  const first = hashStringFnv1a('JejakDigital-2026');
  const second = hashStringFnv1a('JejakDigital-2026');
  const other = hashStringFnv1a('JejakDigital-2027');
  assert.equal(first.length, 8);
  assert.equal(first, second);
  assert.notEqual(first, other);
});

test('parseCloudflareTrace extracts ip, country, and edge colo', () => {
  const sample = 'fl=123f\nip=203.0.113.42\nloc=ID\ncolo=SIN\nwarp=off\n';
  const parsed = parseCloudflareTrace(sample);
  assert.equal(parsed.ip, '203.0.113.42');
  assert.equal(parsed.country, 'ID');
  assert.equal(parsed.city, 'Edge POP SIN');
  assert.equal(parsed.source, 'Cloudflare Trace (Fallback)');
});

test('sanitizeHttpUrl rejects javascript and data schemes', () => {
  assert.equal(sanitizeHttpUrl('https://abc.supabase.co/'), 'https://abc.supabase.co');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHttpUrl('data:text/html,<script>x</script>'), '');
  assert.equal(sanitizeHttpUrl('not-a-url'), '');
});

test('parseCookieMap and nextVisitorCookieState increment visit counts', () => {
  const initial = nextVisitorCookieState('', () => 'JD-TEST01', '2026-12-28T00:00:00Z');
  assert.equal(initial.visitorId, 'JD-TEST01');
  assert.equal(initial.visitCount, 1);
  assert.equal(initial.isReturning, false);

  const cookieHeader = 'visitor_id=JD-TEST01; visit_count=3; first_seen=2026-12-27T00%3A00%3A00Z';
  const parsed = parseCookieMap(cookieHeader);
  assert.equal(parsed.visitor_id, 'JD-TEST01');
  assert.equal(parsed.visit_count, '3');

  const returning = nextVisitorCookieState(cookieHeader, () => 'JD-NEW', '2026-12-28T02:00:00Z');
  assert.equal(returning.visitorId, 'JD-TEST01');
  assert.equal(returning.visitCount, 4);
  assert.equal(returning.isReturning, true);
  assert.equal(returning.firstSeen, '2026-12-27T00:00:00Z');
});

test('computeVisitStats aggregates totals, permission ratios, and platforms', () => {
  const records = [
    {
      platform: 'Android',
      country: 'Indonesia',
      screen_resolution: '412 × 915',
      gps_permission: 'diizinkan',
      camera_permission: 'ditolak',
      notification_permission: 'belum_diuji',
      clipboard_permission: 'tidak_didukung',
    },
    {
      platform: 'Android',
      country: 'Indonesia',
      screen_resolution: '412 × 915',
      gps_permission: 'ditolak',
      camera_permission: 'ditolak',
      notification_permission: 'diizinkan',
      clipboard_permission: 'ditolak',
    },
    {
      platform: 'Windows',
      country: 'Singapura',
      screen_resolution: '1920 × 1080',
      gps_permission: 'ditolak',
      camera_permission: 'diizinkan',
      notification_permission: 'ditolak',
      clipboard_permission: 'ditolak',
    },
  ];
  const stats = computeVisitStats(records);
  assert.equal(stats.total, 3);
  assert.equal(stats.platforms[0].name, 'Android');
  assert.equal(stats.platforms[0].count, 2);
  assert.equal(stats.platforms[0].pct, 67);
  assert.equal(stats.totalAllowActions, 3);
  assert.equal(stats.totalDenyActions, 7);
  assert.equal(stats.overallAllowPct, 30);
  assert.equal(stats.overallDenyPct, 70);
});

test('formatCodecSummary formats H.264, VP9, AV1, and FLAC cleanly', () => {
  const text = formatCodecSummary({
    h264: 'probably',
    vp9: 'probably',
    av1: 'maybe',
    flac: '',
  });
  assert.equal(text, 'H.264: Ya · VP9: Ya · AV1: Parsial · FLAC: Tidak');
});

test('estimateVpnProxyStatus, computeClockSkewLabel, and isSafeHttpsUrl behave accurately', () => {
  assert.match(estimateVpnProxyStatus({ org: 'DigitalOcean, LLC' }), /Cloud \/ VPN \/ Hosting/);
  assert.match(estimateVpnProxyStatus({ org: 'Google LLC' }), /Cloud \/ VPN \/ Hosting/);
  assert.match(estimateVpnProxyStatus({ warp: 'on' }), /Cloudflare WARP/);
  assert.match(estimateVpnProxyStatus({ org: 'PT Telekomunikasi Indonesia' }), /Residensial/);

  assert.equal(computeClockSkewLabel(1700000000500, 1700000000000).label, '+0.5s (Sinkron)');
  assert.match(computeClockSkewLabel(1700000010000, 1700000000000).label, /\+10s \(Jam perangkat lebih cepat\)/);
  assert.match(computeClockSkewLabel(1700000000000, 1700000005000).label, /-5s \(Jam perangkat lebih lambat\)/);

  assert.equal(
    isSafeHttpsUrl('https://www.google.com/maps?q=-7.25,112.75'),
    'https://www.google.com/maps?q=-7.25,112.75',
  );
  assert.equal(isSafeHttpsUrl('javascript:alert(1)'), '');
  assert.equal(isSafeHttpsUrl('http://insecure.example/test'), '');
});

test('buildSocialEngineeringReveal returns correct verdict tone for allowed vs denied', () => {
  const allowed = buildSocialEngineeringReveal('gps', {
    status: 'diizinkan',
    detail: 'Lat -6.2, Lng 106.8',
  });
  assert.equal(allowed?.verdictTone, 'danger');
  assert.equal(allowed?.badge, 'EXPOSED');
  assert.match(allowed?.verdictTitle || '', /Akses Terbuka/);
  assert.equal(allowed?.baitTitle, 'Cek Info Sekitar Saya');

  const denied = buildSocialEngineeringReveal('microphone', {
    status: 'ditolak',
    detail: 'Ditolak oleh pengguna',
  });
  assert.equal(denied?.verdictTone, 'accent');
  assert.equal(denied?.badge, 'BLOCKED - AMAN');
  assert.match(denied?.verdictTitle || '', /Terlindungi/);
});

test('maskClipboardSample masks text showing length and first 3 chars', () => {
  const sample = maskClipboardSample('OTP-982311');
  assert.equal(sample.charCount, 10);
  assert.equal(sample.maskedPreview, 'OTP****');
  assert.equal(sample.fullText, 'OTP-982311');

  const empty = maskClipboardSample('');
  assert.equal(empty.charCount, 0);
  assert.match(empty.maskedPreview, /kosong/);
});

test('buildMapLinks formats Google Maps and OpenStreetMap embed URLs cleanly', () => {
  const links = buildMapLinks(-7.257472, 112.752088);
  assert.equal(links.googleMapsUrl, 'https://www.google.com/maps?q=-7.257472,112.752088');
  assert.match(links.osmEmbedUrl, /openstreetmap\.org\/export\/embed\.html/);
  assert.match(links.osmEmbedUrl, /marker=-7\.257472%2C112\.752088/);
});

test('formatReportText produces complete summary including extended fingerprint', () => {
  const text = formatReportText({
    network: { ip: '198.51.100.7', country: 'Indonesia' },
    hardware: { platform: 'Linux', cpuCores: '8 logical core' },
    display: { screenResolution: '1440 × 900 px' },
    fingerprint: { canvasHash: 'abcdef12', audioHash: 'deadbeef' },
    extended: {
      batteryStatus: '85% · Mengisi daya',
      colorScheme: 'Dark Mode',
      reducedMotion: 'Normal',
      historyLength: '3 halaman',
      adBlocker: 'Tidak terdeteksi',
      codecsSummary: 'H.264: Ya',
      audioContextHash: 'deadbeef (48000 Hz)',
      webrtcStatus: 'Aktif',
      sensorSupport: 'DeviceOrientation',
    },
    cookieSim: { visitorId: 'JD-1234', visitCount: 2 },
    telemetry: { x: 10, y: 20, elapsedSec: 5, scrollPct: 40, tabSwitches: 1 },
  });
  assert.match(text, /198\.51\.100\.7/);
  assert.match(text, /abcdef12/);
  assert.match(text, /DATA LANJUTAN \(EXTENDED FINGERPRINT\)/);
  assert.match(text, /deadbeef \(48000 Hz\)/);
  assert.match(text, /JD-1234/);
});

test('parseCookieEntries decodes cookie pairs cleanly', () => {
  const entries = parseCookieEntries('yj_visitor_id=YJ-1234; yj_last_visit=2026-12-28_11%3A47%3A00');
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0], { key: 'yj_visitor_id', value: 'YJ-1234' });
  assert.deepEqual(entries[1], { key: 'yj_last_visit', value: '2026-12-28_11:47:00' });
  assert.deepEqual(parseCookieEntries(''), []);
});

test('formatShortUserAgent and formatCompactJson produce compact summaries', () => {
  assert.equal(
    formatShortUserAgent(
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36',
    ),
    'Chrome 135 / Linux',
  );
  assert.equal(
    formatShortUserAgent(
      'Mozilla/5.0 (Linux; Android 14) Chrome/130.0.0.0 Mobile Safari/537.36',
    ),
    'Chrome 130 / Android',
  );
  assert.equal(
    formatCompactJson({ timestamp: '2026-12-28T00:00:00Z', screen: '1440x900' }),
    '{"timestamp":"2026-12-28T00:00:00Z","screen":"1440x900"}',
  );
});

import {
  MIC_AUDIO_BITS_PER_SECOND,
  MIC_RECORDING_DURATION_SEC,
  buildServerSubmissionPayload,
  buildWhatsAppDeleteUrl,
  normalizeAudioDataUrl,
  sanitizeIncomingVisitPayload,
  selectAudioRecorderOptions,
} from './serverPayload';

test('buildServerSubmissionPayload and sanitizeIncomingVisitPayload validate media/clipboard and strip unknown fields', () => {
  const sampleFoto = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  const sampleAudio = 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibQ==';
  const sampleClipboard = 'Kode-Demo-123';

  const rawSubmission = buildServerSubmissionPayload({
    scanData: {
      network: { ip: '203.0.113.5', country: 'Indonesia' },
      hardware: { platform: 'Linux' },
      display: { screenResolution: '1440x900' },
      fingerprint: { canvasHash: 'abc123' },
      extended: { colorScheme: 'Dark Mode' },
    },
    storageData: {
      cookies: { visitorId: 'YJ-1234', entries: [{ key: 'a', value: 'b' }] },
      localStorage: { count: 3 },
      sessionStorage: { count: 2 },
      indexedDb: { totalRecords: 1 },
    },
    permissions: {
      gps: { status: 'diizinkan' },
      camera: { status: 'diizinkan' },
      microphone: { status: 'diizinkan' },
      notification: { status: 'belum_diuji' },
      clipboard: { status: 'diizinkan' },
      gyroscope: { status: 'diizinkan' },
      mediaDevices: { status: 'diizinkan' },
    },
    gpsSample: {
      lat: -7.257472,
      lng: 112.752088,
      accuracy: 18,
      altitude: '12 meter',
      speed: '0 m/s',
    },
    fotoBase64: sampleFoto,
    audioBase64: sampleAudio,
    clipboardText: sampleClipboard,
    telemetry: {
      x: 10,
      y: 20,
      elapsedSec: 4,
      idleSec: 1,
      scrollPct: 50,
      tabSwitches: 0,
      clicks: 2,
      rightClicks: 1,
      copyCount: 1,
      pasteCount: 0,
      devtoolsTriggers: 1,
    },
    deleteCode: 'DEL-A1B2C3D4',
  });

  // Sisipkan field liar di luar skema
  const tainted = {
    ...rawSubmission,
    imageDataUrl: 'data:image/jpeg;base64,AAAA',
    clipboardText: 'LEGACY_FIELD',
    audioBlob: 'RAW_AUDIO',
  };

  const sanitized = sanitizeIncomingVisitPayload(tainted);
  assert.equal(sanitized.ok, true);
  assert.ok(sanitized.data);
  assert.equal('imageDataUrl' in sanitized.data, false);
  assert.equal('clipboardText' in sanitized.data, false);
  assert.equal('audioBlob' in sanitized.data, false);
  assert.equal(sanitized.data.foto_base64, sampleFoto);
  assert.equal(sanitized.data.audio_base64, sampleAudio);
  assert.equal(sanitized.data.clipboard_text, sampleClipboard);
  assert.deepEqual(sanitized.data.gps, {
    lat: -7.257472,
    lng: 112.752088,
    accuracy: 18,
    altitude: '12 meter',
    speed: '0 m/s',
  });
  assert.equal(sanitized.data.permissions.camera, 'diizinkan');
  assert.equal(sanitized.data.permissions.gyroscope, 'diizinkan');
  assert.equal(sanitized.data.telemetry.rightClicks, 1);
  assert.equal(sanitized.data.delete_code, 'DEL-A1B2C3D4');

  // Tolak media bila izin ditolak atau MIME tidak valid
  const blocked = sanitizeIncomingVisitPayload({
    permissions: { camera: 'ditolak', microphone: 'diizinkan', clipboard: 'ditolak' },
    foto_base64: sampleFoto,
    audio_base64: 'data:text/html;base64,PHNjcmlwdD4=',
    clipboard_text: 'SHOULD_BE_DROPPED',
  });
  assert.equal(blocked.ok, true);
  assert.ok(blocked.data);
  assert.equal('foto_base64' in blocked.data, false);
  assert.equal('audio_base64' in blocked.data, false);
  assert.equal('clipboard_text' in blocked.data, false);
});

test('buildWhatsAppDeleteUrl builds exact WA message with valid delete_code', () => {
  const url = buildWhatsAppDeleteUrl('DEL-9F8E7D6C');
  assert.equal(
    url,
    'https://wa.me/6289632679304?text=Halo%20Yudha,%20tolong%20hapus%20data%20kunjungan%20saya%20di%20yudhajakharia.my.id%20dengan%20kode:%20DEL-9F8E7D6C',
  );
  const fallback = buildWhatsAppDeleteUrl('javascript:alert(1)');
  assert.match(fallback, /MENUNGGU_KODE$/);
});

test('selectAudioRecorderOptions and normalizeAudioDataUrl apply 24kbps and mimeType fallbacks', () => {
  assert.equal(MIC_RECORDING_DURATION_SEC, 30);
  assert.equal(MIC_AUDIO_BITS_PER_SECOND, 24_000);

  const opusChoice = selectAudioRecorderOptions((m) => m === 'audio/webm;codecs=opus');
  assert.deepEqual(opusChoice, {
    options: { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 24_000 },
    mimeBase: 'audio/webm',
  });

  const webmChoice = selectAudioRecorderOptions((m) => m === 'audio/webm');
  assert.deepEqual(webmChoice, {
    options: { mimeType: 'audio/webm', audioBitsPerSecond: 24_000 },
    mimeBase: 'audio/webm',
  });

  const mp4Choice = selectAudioRecorderOptions((m) => m === 'audio/mp4');
  assert.deepEqual(mp4Choice, {
    options: { mimeType: 'audio/mp4', audioBitsPerSecond: 24_000 },
    mimeBase: 'audio/mp4',
  });

  const defaultChoice = selectAudioRecorderOptions(() => false);
  assert.deepEqual(defaultChoice, {
    options: { audioBitsPerSecond: 24_000 },
    mimeBase: 'audio/webm',
  });

  assert.equal(
    normalizeAudioDataUrl('data:audio/webm;codecs=opus;base64,QUJD'),
    'data:audio/webm;base64,QUJD',
  );
  assert.equal(
    normalizeAudioDataUrl('data:audio/mp4;codecs=mp4a.40.2;base64,WFla'),
    'data:audio/mp4;base64,WFla',
  );
  assert.equal(normalizeAudioDataUrl('invalid'), null);
});
