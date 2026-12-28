// Fungsi murni untuk pengolahan data pemindai, cookie, laporan teks, dan statistik.
// Dipisahkan dari DOM agar mudah diuji dan digunakan ulang.

export const ALLOWED_PERMISSION_STATES = new Set([
  'diizinkan',
  'ditolak',
  'tidak_didukung',
  'belum_diuji',
]);

/**
 * Hash FNV-1a 32-bit deterministik (fallback cepat bila Web Crypto tidak tersedia).
 * @param {string} input
 * @returns {string}
 */
export function hashStringFnv1a(input) {
  const str = String(input ?? '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Mengurai respons teks polos dari https://www.cloudflare.com/cdn-cgi/trace
 * @param {string} text
 * @returns {{ ip: string, country: string, city: string, region: string, isp: string, source: string }}
 */
export function parseCloudflareTrace(text) {
  const map = {};
  const lines = String(text || '').split(/\r?\n/);
  for (const line of lines) {
    const idx = line.indexOf('=');
    if (idx > 0) {
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim();
      map[key] = val;
    }
  }
  return {
    ip: map.ip || 'Tidak terbaca',
    country: map.loc || 'Tidak diketahui',
    city: map.colo ? `Edge POP ${map.colo}` : 'Tidak tersedia via trace',
    region: map.warp && map.warp !== 'off' ? 'Cloudflare WARP aktif' : 'Tidak tersedia via trace',
    isp: 'Tidak tersedia via fallback trace',
    source: 'Cloudflare Trace (Fallback)',
  };
}

/**
 * Memvalidasi URL agar hanya mengizinkan skema http/https yang aman.
 * @param {string} value
 * @returns {string}
 */
export function sanitizeHttpUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Memvalidasi URL eksternal (Google Maps / OSM embed) sambil mempertahankan query string.
 * Menolak skema berbahaya seperti javascript: atau data:.
 * @param {string} value
 * @returns {string}
 */
export function isSafeHttpsUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const HOSTING_OR_VPN_REGEX =
  /\b(cloudflare|digitalocean|amazon|aws|google\s*cloud|google\s*llc|azure|microsoft|oracle|ovh|hetzner|linode|akamai|vultr|contabo|scaleway|choopa|m247|mullvad|nordvpn|proton|surfshark|expressvpn|private\s*internet|vpn|proxy|hosting|datacenter|data\s*center|vps|colo)\b/i;

/**
 * Memperkirakan indikasi VPN/Proxy/Hosting dari metadata ISP/ASN atau Cloudflare trace.
 * @param {{ org?: string, asn?: string, warp?: string, proxy?: boolean, hosting?: boolean }} meta
 * @returns {string}
 */
export function estimateVpnProxyStatus(meta = {}) {
  const warp = String(meta?.warp || '').toLowerCase();
  if (warp === 'on' || warp === 'plus') {
    return 'Terindikasi VPN (Cloudflare WARP aktif)';
  }
  if (meta?.proxy === true || meta?.hosting === true) {
    return 'Terindikasi Proxy / Hosting';
  }
  const combined = `${meta?.org || ''} ${meta?.asn || ''}`.trim();
  if (!combined) {
    return 'Tidak dapat dipastikan';
  }
  if (HOSTING_OR_VPN_REGEX.test(combined)) {
    return 'Terindikasi Cloud / VPN / Hosting';
  }
  return 'ISP Residensial / Seluler (Non-Hosting)';
}

/**
 * Menghitung selisih jam perangkat pengunjung terhadap waktu server dalam detik.
 * @param {number} clientMidMs
 * @param {number} serverTimeMs
 * @returns {{ skewSec: number, label: string }}
 */
export function computeClockSkewLabel(clientMidMs, serverTimeMs) {
  if (!Number.isFinite(clientMidMs) || !Number.isFinite(serverTimeMs)) {
    return { skewSec: 0, label: 'Tidak tersedia' };
  }
  const skewSec = Math.round(((clientMidMs - serverTimeMs) / 1000) * 10) / 10;
  const signed = `${skewSec > 0 ? '+' : ''}${skewSec}s`;
  if (Math.abs(skewSec) <= 1.5) {
    return { skewSec, label: `${signed} (Sinkron)` };
  }
  return {
    skewSec,
    label:
      skewSec > 0
        ? `${signed} (Jam perangkat lebih cepat)`
        : `${signed} (Jam perangkat lebih lambat)`,
  };
}

/**
 * Mengurai string document.cookie menjadi objek key-value yang aman.
 * @param {string} cookieStr
 * @returns {Record<string, string>}
 */
export function parseCookieMap(cookieStr) {
  const result = {};
  const raw = String(cookieStr || '').trim();
  if (!raw) return result;
  const parts = raw.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

/**
 * Menghasilkan state cookie simulasi kunjungan berikutnya.
 * @param {string} cookieStr
 * @param {() => string} generateIdFn
 * @param {string} [nowIso]
 */
export function nextVisitorCookieState(cookieStr, generateIdFn, nowIso = new Date().toISOString()) {
  const cookies = parseCookieMap(cookieStr);
  const existingId = cookies.visitor_id;
  const existingCount = Number.parseInt(cookies.visit_count || '0', 10);
  const isReturning = Boolean(existingId) && Number.isFinite(existingCount) && existingCount > 0;
  const visitorId = isReturning ? existingId : generateIdFn();
  const visitCount = isReturning ? existingCount + 1 : 1;
  return {
    visitorId,
    visitCount,
    firstSeen: isReturning ? cookies.first_seen || nowIso : nowIso,
    lastSeen: nowIso,
    isReturning,
  };
}

/**
 * Menormalkan label status izin ke enum yang dikenali Supabase schema.
 * @param {string} value
 * @returns {'diizinkan'|'ditolak'|'tidak_didukung'|'belum_diuji'}
 */
export function normalizePermissionState(value) {
  if (ALLOWED_PERMISSION_STATES.has(value)) return value;
  return 'belum_diuji';
}

/**
 * Menghitung statistik agregat dari array kunjungan anonim.
 * @param {Array<Record<string, any>>} records
 */
export function computeVisitStats(records) {
  const safeRecords = Array.isArray(records) ? records : [];
  const total = safeRecords.length;

  const permKeys = [
    { key: 'gps_permission', label: 'Lokasi Presisi (GPS)' },
    { key: 'camera_permission', label: 'Kamera & Mikrofon' },
    { key: 'notification_permission', label: 'Notifikasi Browser' },
    { key: 'clipboard_permission', label: 'Baca Clipboard' },
  ];

  const permissionBreakdown = permKeys.map(({ key, label }) => {
    let diizinkan = 0;
    let ditolak = 0;
    let tidak_didukung = 0;
    let belum_diuji = 0;

    for (const row of safeRecords) {
      const status = normalizePermissionState(row?.[key]);
      if (status === 'diizinkan') diizinkan += 1;
      else if (status === 'ditolak') ditolak += 1;
      else if (status === 'tidak_didukung') tidak_didukung += 1;
      else belum_diuji += 1;
    }

    const testedTotal = diizinkan + ditolak;
    return {
      key,
      label,
      diizinkan,
      ditolak,
      tidak_didukung,
      belum_diuji,
      testedTotal,
      allowPct: testedTotal > 0 ? Math.round((diizinkan / testedTotal) * 100) : 0,
      denyPct: testedTotal > 0 ? Math.round((ditolak / testedTotal) * 100) : 0,
    };
  });

  let totalAllowActions = 0;
  let totalDenyActions = 0;
  for (const item of permissionBreakdown) {
    totalAllowActions += item.diizinkan;
    totalDenyActions += item.ditolak;
  }
  const totalDecided = totalAllowActions + totalDenyActions;

  const groupCount = (field) => {
    const map = new Map();
    for (const row of safeRecords) {
      const label = String(row?.[field] || 'Tidak diketahui').trim() || 'Tidak diketahui';
      map.set(label, (map.get(label) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({
        name,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  };

  return {
    total,
    totalAllowActions,
    totalDenyActions,
    totalDecided,
    overallAllowPct: totalDecided > 0 ? Math.round((totalAllowActions / totalDecided) * 100) : 0,
    overallDenyPct: totalDecided > 0 ? Math.round((totalDenyActions / totalDecided) * 100) : 0,
    permissionBreakdown,
    platforms: groupCount('platform'),
    countries: groupCount('country').slice(0, 6),
    resolutions: groupCount('screen_resolution').slice(0, 6),
  };
}

/**
 * Mengubah hasil canPlayType codec video/audio menjadi label ringkas bahasa Indonesia.
 * @param {{ h264?: string, vp9?: string, av1?: string, flac?: string, opus?: string, aac?: string }} codecs
 */
export function formatCodecSummary(codecs) {
  if (!codecs) return '-';
  const label = (val) => (val === 'probably' ? 'Ya' : val === 'maybe' ? 'Parsial' : 'Tidak');
  return `H.264: ${label(codecs.h264)} · VP9: ${label(codecs.vp9)} · AV1: ${label(codecs.av1)} · FLAC: ${label(codecs.flac)}`;
}

/**
 * Menyensor isi teks clipboard menjadi jumlah karakter + maksimal 3 huruf awal diikuti "****".
 * @param {string} rawText
 */
export function maskClipboardSample(rawText) {
  const text = String(rawText ?? '');
  const charCount = text.length;
  if (charCount === 0) {
    return {
      charCount: 0,
      maskedPreview: '(kosong / 0 karakter)',
      fullText: '',
    };
  }
  const prefix = text.slice(0, 3);
  return {
    charCount,
    maskedPreview: `${prefix}****`,
    fullText: text,
  };
}

/**
 * Menyusun tautan Google Maps dan OpenStreetMap mini-iframe dari koordinat GPS.
 * @param {number} lat
 * @param {number} lng
 */
export function buildMapLinks(lat, lng) {
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  if (!Number.isFinite(safeLat) || !Number.isFinite(safeLng)) {
    return { googleMapsUrl: '', osmEmbedUrl: '' };
  }
  const delta = 0.006;
  const minLon = (safeLng - delta).toFixed(6);
  const minLat = (safeLat - delta).toFixed(6);
  const maxLon = (safeLng + delta).toFixed(6);
  const maxLat = (safeLat + delta).toFixed(6);
  const latFixed = safeLat.toFixed(6);
  const lngFixed = safeLng.toFixed(6);
  return {
    googleMapsUrl: `https://www.google.com/maps?q=${latFixed},${lngFixed}`,
    osmEmbedUrl: `https://www.openstreetmap.org/export/embed.html?bbox=${minLon}%2C${minLat}%2C${maxLon}%2C${maxLat}&layer=mapnik&marker=${latFixed}%2C${lngFixed}`,
  };
}

/**
 * Konten edukasi Social Engineering yang ditampilkan saat umpan diklik.
 */
export const SOCIAL_ENGINEERING_SCENARIOS = {
  gps: {
    baitTitle: 'Cek Info Sekitar Saya',
    permissionName: 'Lokasi Presisi (GPS)',
    tacticTitle: 'Umpan Informasi Lokal & Layanan Terdekat',
    tacticDetail:
      'Situs sering menyamarkan permintaan GPS di balik tombol "cek info sekitar saya" agar pengunjung menekan Izinkan tanpa berpikir panjang.',
    riskIfAllowed:
      'Izin GPS langsung memberikan koordinat lintang & bujur hingga radius beberapa meter dari lokasi fisik Anda saat ini.',
    protectionTip:
      'Pilih "Tolak / Block" pada pop-up lokasi dan masukkan nama kota secara manual bila hanya butuh info umum.',
  },
  camera: {
    baitTitle: 'Verifikasi Cepat (Anti-Bot)',
    permissionName: 'Kamera',
    tacticTitle: 'Verifikasi Keamanan / Anti-Bot Palsu',
    tacticDetail:
      'Teknik manipulasi ini membingkai akses kamera sebagai "verifikasi anti-bot", padahal sistem keamanan standar tidak memerlukan kamera.',
    riskIfAllowed:
      'Saat disetujui, situs dapat mengambil gambar/video seketika dari kamera perangkat Anda. Pada simulasi ini track langsung dimatikan setelah 1 snapshot lokal.',
    protectionTip:
      'Tolak permintaan kamera pada situs yang tidak sedang Anda gunakan untuk panggilan video resmi.',
  },
  microphone: {
    baitTitle: 'Tes Audio / Perangkat',
    permissionName: 'Mikrofon',
    tacticTitle: 'Dalih Uji Perangkat Audio',
    tacticDetail:
      'Halaman web memancing izin mikrofon dengan dalih pengecekan kualitas audio atau fitur suara cepat.',
    riskIfAllowed:
      'Saat diizinkan, situs dapat mendengarkan dan menganalisis audio sekitar Anda secara real-time melalui AudioContext.',
    protectionTip:
      'Pastikan hanya mengizinkan mikrofon pada aplikasi rapat atau panggilan suara tepercaya, lalu cabut izin setelah selesai.',
  },
  notification: {
    baitTitle: 'Aktifkan Peringatan',
    permissionName: 'Notifikasi Browser',
    tacticTitle: 'Umpan Peringatan Penting / Pembaruan',
    tacticDetail:
      'Situs memancing pengunjung menyetujui notifikasi dengan alasan "peringatan penting" untuk mengirim pesan dorong di luar tab.',
    riskIfAllowed:
      'Izin notifikasi memungkinkan situs mengirimkan pemberitahuan ke layar HP/PC Anda bahkan setelah tab ditutup.',
    protectionTip:
      'Pilih "Tolak" jika Anda tidak mengharapkan pemberitahuan rutin dari situs tersebut.',
  },
  clipboard: {
    baitTitle: 'Tempel Kode Akses',
    permissionName: 'Baca Clipboard',
    tacticTitle: 'Kemudahan Tempel Otomatis untuk Mengintip Clipboard',
    tacticDetail:
      'Dengan dalih "tempel otomatis kode akses", situs meminta izin membaca teks terakhir di papan klip perangkat Anda.',
    riskIfAllowed:
      'Clipboard sering menyimpan kata sandi sementara, kode OTP, atau tautan privat yang baru Anda salin.',
    protectionTip:
      'Tolak izin baca clipboard otomatis dari situs asing dan gunakan Ctrl+V / Tempel manual.',
  },
};

/**
 * Menyusun data panel status edukasi izin.
 * @param {'gps'|'camera'|'microphone'|'notification'|'clipboard'} key
 * @param {{ status: string, detail: string }} result
 */
export function buildSocialEngineeringReveal(key, result) {
  const scenario = SOCIAL_ENGINEERING_SCENARIOS[key];
  if (!scenario) return null;

  const status = result?.status || 'belum_diuji';
  let verdictTitle = 'TIDAK DIDUKUNG PERANGKAT';
  let verdictTone = 'warn';
  let badge = 'BLOCKED';
  let verdictMessage =
    'Browser atau konteks saat ini membatasi/tidak mendukung API tersebut.';

  if (status === 'diizinkan') {
    verdictTitle = 'Akses Terbuka: Data Sampel Berhasil Dibaca Lokal';
    verdictTone = 'danger';
    badge = 'EXPOSED';
    verdictMessage = `Anda mengizinkan akses ${scenario.permissionName}. Situs langsung memperoleh data tersebut (diproses 100% lokal di perangkat Anda).`;
  } else if (status === 'ditolak') {
    verdictTitle = 'Terlindungi: Permintaan Izin Ditolak';
    verdictTone = 'accent';
    badge = 'BLOCKED - AMAN';
    verdictMessage = `Anda menolak permintaan akses ${scenario.permissionName}. Browser berhasil memblokir akses tersebut.`;
  } else if (status === 'belum_diuji') {
    verdictTitle = 'Ditunda: Dialog Ditutup Tanpa Persetujuan';
    verdictTone = 'warn';
    badge = 'BLOCKED - AMAN';
    verdictMessage =
      'Dialog ditutup sebelum disetujui sehingga situs tidak memperoleh akses.';
  } else {
    badge = 'BLOCKED - AMAN';
  }

  return {
    key,
    ...scenario,
    status,
    badge,
    technicalDetail: result?.detail || '',
    verdictTitle,
    verdictTone,
    verdictMessage,
  };
}

/**
 * Menyusun teks ringkasan rapi untuk tombol "Salin Ringkasan".
 */
export function formatReportText({
  network,
  hardware,
  display,
  fingerprint,
  extended,
  cookieSim,
  telemetry,
}) {
  const lines = [
    '=== RINGKASAN INFORMASI TENTANG ANDA (yudhajakharia.my.id) ===',
    `Waktu Pindai     : ${new Date().toLocaleString('id-ID')}`,
    '',
    '[1. JARINGAN & LOKASI KASAR]',
    `IP Publik        : ${network?.ip || '-'}`,
    `Negara           : ${network?.country || '-'}`,
    `Kota / Region    : ${
      network?.city
        ? network.region
          ? `${network.city} / ${network.region}`
          : network.city
        : '-'
    }`,
    `ISP / Organisasi : ${network?.isp || '-'}`,
    `Sumber Data IP   : ${network?.source || '-'}`,
    `Jenis Koneksi    : ${network?.connectionType || '-'}`,
    `Downlink / RTT   : ${network?.downlink || '-'} / ${network?.rtt || '-'}`,
    `Save Data Mode   : ${network?.saveData || '-'}`,
    `Estimasi VPN/Host: ${network?.vpnEstimate || '-'}`,
    `Clock Skew       : ${network?.clockSkew || '-'}`,
    `Online / Protokol: ${hardware?.onlineStatus || '-'} / ${network?.protocol || '-'}`,
    `WASM / SW        : ${network?.wasmSupported || '-'} / ${network?.swSupported || '-'}`,
    `Referrer         : ${network?.referrer || 'Langsung (Direct)'}`,
    '',
    '[2. PERANGKAT & HARDWARE]',
    `Platform / OS    : ${hardware?.platform || '-'}`,
    `User-Agent       : ${hardware?.userAgent || '-'}`,
    `Core CPU         : ${hardware?.cpuCores || '-'}`,
    `Estimasi RAM     : ${hardware?.deviceMemory || '-'}`,
    `Touch Points     : ${hardware?.touchPoints ?? '-'}`,
    `Status Baterai   : ${hardware?.battery || '-'}`,
    `Audio Hardware   : ${extended?.audioHardware || '-'}`,
    `API Perangkat    : ${extended?.deviceApisSummary || '-'}`,
    `Bahasa / Zona    : ${hardware?.language || '-'} / ${hardware?.timezone || '-'}`,
    '',
    '[3. LAYAR & TAMPILAN]',
    `Resolusi Layar   : ${display?.screenResolution || '-'}`,
    `Layar Tersedia   : ${display?.availableScreen || '-'}`,
    `Ukuran Viewport  : ${display?.viewport || '-'}`,
    `Color Depth      : ${display?.colorDepth || '-'}`,
    `Pixel Ratio      : ${display?.pixelRatio || '-'}`,
    `Orientasi        : ${display?.orientation || '-'}`,
    '',
    '[4. SIDIK JARI DIGITAL]',
    `GPU Renderer     : ${fingerprint?.gpuRenderer || '-'}`,
    `Canvas Hash      : ${fingerprint?.canvasHash || '-'}`,
    `Web Audio Hash   : ${fingerprint?.audioHash || '-'}`,
    `Do Not Track     : ${fingerprint?.doNotTrack || '-'}`,
    `Cookies / Local  : ${fingerprint?.cookiesEnabled || '-'} / ${fingerprint?.localStorage || '-'}`,
    `Session / IDB    : ${fingerprint?.sessionStorage || '-'} / ${fingerprint?.indexedDb || '-'}`,
    '',
    '[5. DATA LANJUTAN (EXTENDED FINGERPRINT)]',
    `Baterai & Charge : ${extended?.batteryStatus || hardware?.battery || '-'}`,
    `Aksesibilitas    : ${extended?.accessibilitySummary || `${extended?.colorScheme || '-'} / ${extended?.reducedMotion || '-'}`}`,
    `Riwayat Tab      : ${extended?.historyLength ?? '-'}`,
    `AdBlocker        : ${extended?.adBlocker || '-'}`,
    `Codec Video/Audio: ${extended?.codecsSummary || '-'}`,
    `AudioContext Hash: ${extended?.audioContextHash || fingerprint?.audioHash || '-'}`,
    `Status WebRTC    : ${extended?.webrtcStatus || '-'}`,
    `Sensor Perangkat : ${extended?.sensorSupport || '-'}`,
    '',
    '[6. SIMULASI COOKIE LOKAL]',
    `Visitor ID       : ${cookieSim?.visitorId || '-'}`,
    `Hitungan Kunjung : ${cookieSim?.visitCount ?? '-'}`,
    '',
    '[7. TELEMETRI SESI]',
    `Posisi Kursor    : X=${telemetry?.x ?? 0}, Y=${telemetry?.y ?? 0}`,
    `Durasi Halaman   : ${telemetry?.elapsedSec ?? 0} detik (Idle: ${telemetry?.idleSec ?? 0}s)`,
    `Persentase Scroll: ${telemetry?.scrollPct ?? 0}%`,
    `Pindah Tab       : ${telemetry?.tabSwitches ?? 0} kali`,
    `Aksi Terdeteksi  : Klik=${telemetry?.clicks ?? 0}, KlikKanan=${telemetry?.rightClicks ?? 0}, Copy=${telemetry?.copyCount ?? 0}, Paste=${telemetry?.pasteCount ?? 0}, F12=${telemetry?.devtoolsTriggers ?? 0}`,
    '',
    'Catatan: Seluruh data di atas terbaca langsung di browser Anda untuk tujuan edukasi.',
  ];
  return lines.join('\n');
}

/**
 * Memecah string mentah document.cookie menjadi daftar pasangan key/value yang aman dibaca.
 * @param {string} rawCookie
 * @returns {Array<{ key: string, value: string }>}
 */
export function parseCookieEntries(rawCookie) {
  if (!rawCookie || typeof rawCookie !== 'string') return [];
  return rawCookie
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const idx = part.indexOf('=');
      if (idx === -1) return { key: part, value: '' };
      const key = part.slice(0, idx).trim();
      const rawVal = part.slice(idx + 1).trim();
      let value = rawVal;
      try {
        value = decodeURIComponent(rawVal);
      } catch {
        // Pertahankan nilai mentah bila encoding tidak valid
      }
      return { key, value };
    });
}

/**
 * Meringkas User-Agent menjadi label singkat browser + OS untuk record IndexedDB.
 * @param {string} ua
 * @returns {string}
 */
export function formatShortUserAgent(ua) {
  const raw = String(ua || '').trim();
  if (!raw) return 'Unknown';

  let browser = 'Browser';
  const edge = raw.match(/Edg\/(\d+)/);
  const chrome = raw.match(/(?:Chrome|HeadlessChrome)\/(\d+)/);
  const firefox = raw.match(/Firefox\/(\d+)/);
  const safari = raw.match(/Version\/(\d+).*Safari/);

  if (edge) browser = `Edge ${edge[1]}`;
  else if (chrome) browser = `${raw.includes('HeadlessChrome') ? 'HeadlessChrome' : 'Chrome'} ${chrome[1]}`;
  else if (firefox) browser = `Firefox ${firefox[1]}`;
  else if (safari) browser = `Safari ${safari[1]}`;

  let os = 'OS';
  if (/Android/i.test(raw)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(raw)) os = 'iOS';
  else if (/Windows/i.test(raw)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(raw)) os = 'macOS';
  else if (/Linux/i.test(raw)) os = 'Linux';

  return `${browser} / ${os}`;
}

/**
 * Memformat objek JSON secara ringkas satu baris.
 * @param {unknown} value
 * @returns {string}
 */
export function formatCompactJson(value) {
  if (value === null || value === undefined) return '-';
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

