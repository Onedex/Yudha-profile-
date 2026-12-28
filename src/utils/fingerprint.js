// Modul pemindai nyata browser untuk kebutuhan edukasi keamanan siber.
// Semua pembacaan dilakukan secara transparan di sisi klien (tanpa pencurian kredensial).

import {
  computeClockSkewLabel,
  estimateVpnProxyStatus,
  formatCodecSummary,
  hashStringFnv1a,
  nextVisitorCookieState,
  parseCloudflareTrace,
} from './analytics';

/**
 * Menghasilkan hash SHA-256 hex (fallback ke FNV-1a bila SubtleCrypto tidak tersedia).
 * @param {string} input
 * @returns {Promise<string>}
 */
async function sha256Short(input) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(input);
      const buffer = await crypto.subtle.digest('SHA-256', encoded);
      const bytes = Array.from(new Uint8Array(buffer));
      return bytes
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 24);
    }
  } catch {
    // Gunakan fallback deterministik di bawah
  }
  return `fnv-${hashStringFnv1a(input)}`;
}

/**
 * Mengukur selisih jam perangkat pengunjung terhadap endpoint /api/health server.
 */
async function measureClockSkew() {
  if (typeof fetch !== 'function') return 'Tidak tersedia';
  try {
    const t0 = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch('/api/health', {
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    const t1 = Date.now();
    if (!res.ok) return 'Tidak tersedia';
    const data = await res.json();
    if (typeof data?.server_time_ms === 'number') {
      const clientMid = (t0 + t1) / 2;
      return computeClockSkewLabel(clientMid, data.server_time_ms).label;
    }
    const dateHdr = res.headers.get('date');
    if (dateHdr) {
      const parsedMs = Date.parse(dateHdr);
      if (Number.isFinite(parsedMs)) {
        return computeClockSkewLabel((t0 + t1) / 2, parsedMs).label;
      }
    }
    return 'Tidak tersedia';
  } catch {
    return 'Tidak tersedia';
  }
}

/**
 * Memindai informasi jaringan & lokasi kasar menggunakan ipapi.co lalu fallback ke Cloudflare trace.
 */
export async function scanNetworkInfo() {
  const conn =
    typeof navigator !== 'undefined'
      ? navigator.connection || navigator.mozConnection || navigator.webkitConnection
      : null;

  const protocol =
    typeof window !== 'undefined' && window.location?.protocol
      ? window.location.protocol.replace(':', '').toUpperCase()
      : 'HTTP';
  const wasmSupported = typeof WebAssembly === 'object' ? 'Didukung' : 'Tidak';
  const swSupported =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? 'Didukung' : 'Tidak';

  const clockSkewPromise = measureClockSkew();

  const baseConnection = {
    connectionType: conn?.effectiveType ? conn.effectiveType.toUpperCase() : 'Tidak didukung browser',
    downlink: typeof conn?.downlink === 'number' ? `${conn.downlink} Mbps` : 'Tidak tersedia',
    rtt: typeof conn?.rtt === 'number' ? `${conn.rtt} ms` : 'Tidak tersedia',
    saveData: typeof conn?.saveData === 'boolean' ? (conn.saveData ? 'Aktif' : 'Nonaktif') : 'Tidak tersedia',
    referrer: typeof document !== 'undefined' && document.referrer ? document.referrer : 'Langsung / Direct',
    protocol,
    wasmSupported,
    swSupported,
  };

  // Percobaan 1: ipapi.co
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://ipapi.co/json/', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ip) {
        const clockSkew = await clockSkewPromise;
        return {
          ...baseConnection,
          ip: String(data.ip),
          country: data.country_name
            ? `${data.country_name}${data.country_code ? ` (${data.country_code})` : ''}`
            : 'Tidak diketahui',
          city: data.city || 'Tidak diketahui',
          region: data.region && data.region !== data.city ? data.region : '',
          isp: data.org || data.asn || 'Tidak diketahui',
          vpnEstimate: estimateVpnProxyStatus({
            org: data.org,
            asn: data.asn,
            proxy: data.proxy,
            hosting: data.hosting,
          }),
          clockSkew,
          source: 'ipapi.co',
          status: 'ok',
        };
      }
    }
  } catch {
    // Lanjut ke fallback Cloudflare trace
  }

  // Percobaan 2: Cloudflare Trace
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://www.cloudflare.com/cdn-cgi/trace', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const text = await res.text();
      const parsed = parseCloudflareTrace(text);
      const warpMatch = text.match(/^warp=(.+)$/m);
      const clockSkew = await clockSkewPromise;
      return {
        ...baseConnection,
        ...parsed,
        vpnEstimate: estimateVpnProxyStatus({
          org: parsed.isp,
          warp: warpMatch ? warpMatch[1].trim() : 'off',
        }),
        clockSkew,
        status: 'fallback',
      };
    }
  } catch {
    // Jika lingkungan memblokir akses keluar
  }

  const clockSkew = await clockSkewPromise;
  return {
    ...baseConnection,
    ip: 'Tidak dapat diakses (diblokir / offline)',
    country: 'Tidak diketahui',
    city: 'Tidak tersedia',
    region: 'Tidak tersedia',
    isp: 'Periksa koneksi atau ad-blocker',
    vpnEstimate: 'Tidak dapat diperiksa (offline)',
    clockSkew,
    source: 'Lokal (tanpa respons API eksternal)',
    status: 'offline',
  };
}

/**
 * Memindai informasi perangkat keras, OS, dan baterai bila didukung.
 */
export async function scanHardwareInfo() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Tidak tersedia';

  // Deteksi platform melalui userAgentData (Client Hints) dengan fallback ke navigator.platform
  let platform = 'Tidak diketahui';
  let platformSource = 'navigator.platform';
  if (typeof navigator !== 'undefined') {
    if (navigator.userAgentData && navigator.userAgentData.platform) {
      platform = navigator.userAgentData.platform;
      platformSource = 'Client Hints (userAgentData)';
      try {
        const highEntropy = await navigator.userAgentData.getHighEntropyValues?.([
          'platformVersion',
          'architecture',
        ]);
        if (highEntropy?.platformVersion) {
          platform = `${platform} ${highEntropy.platformVersion}`;
        }
        if (highEntropy?.architecture) {
          platform = `${platform} (${highEntropy.architecture})`;
        }
      } catch {
        // Gunakan nilai dasar userAgentData
      }
    } else if (navigator.platform) {
      platform = navigator.platform;
    }
  }

  let battery = 'Tidak didukung browser ini';
  let batteryCharging = null;
  let batteryPct = null;
  if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
    try {
      const bat = await navigator.getBattery();
      batteryPct = Math.round(bat.level * 100);
      batteryCharging = Boolean(bat.charging);
      battery = `${batteryPct}% (${batteryCharging ? 'Sedang mengisi daya' : 'Tidak mengisi daya'})`;
    } catch {
      battery = 'Ditolak / tidak tersedia';
    }
  }

  const cpuCores =
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? `${navigator.hardwareConcurrency} logical core`
      : 'Tidak tersedia';

  const deviceMemory =
    typeof navigator !== 'undefined' && navigator.deviceMemory
      ? `~${navigator.deviceMemory} GB (estimasi browser)`
      : 'Tidak didukung / disembunyikan';

  const touchPoints =
    typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
      ? navigator.maxTouchPoints
      : 0;

  let timezone = 'Tidak diketahui';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Tidak diketahui';
  } catch {
    timezone = 'Tidak tersedia';
  }

  const offsetMin = -new Date().getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMin);
  const hh = String(Math.floor(absMin / 60)).padStart(2, '0');
  const mm = String(absMin % 60).padStart(2, '0');
  const timezoneOffset = `UTC${sign}${hh}:${mm}`;

  const onlineStatus =
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
        ? 'ONLINE'
        : 'OFFLINE'
      : 'UNKNOWN';

  const language =
    typeof navigator !== 'undefined'
      ? (navigator.languages && navigator.languages.length > 0
          ? navigator.languages.slice(0, 6).join(', ')
          : navigator.language) || 'Tidak diketahui'
      : 'Tidak diketahui';

  const primaryLanguage =
    typeof navigator !== 'undefined' ? navigator.language || 'id-ID' : 'id-ID';

  return {
    platform,
    platformSource,
    userAgent: ua,
    cpuCores,
    deviceMemory,
    touchPoints,
    touchSupport: touchPoints > 0 ? `Ya (${touchPoints} titik sentuh)` : 'Tidak (non-touch / desktop)',
    battery,
    batteryPct,
    batteryCharging,
    timezone,
    timezoneOffset,
    onlineStatus,
    language,
    primaryLanguage,
  };
}

/**
 * Memindai dimensi layar, viewport, kedalaman warna, dan orientasi.
 */
export function scanDisplayInfo() {
  if (typeof window === 'undefined' || typeof screen === 'undefined') {
    return {
      screenResolution: '-',
      availableScreen: '-',
      viewport: '-',
      colorDepth: '-',
      pixelRatio: '-',
      orientation: '-',
    };
  }
  const orientationType =
    screen.orientation?.type ||
    (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait');

  return {
    screenResolution: `${screen.width} × ${screen.height} px`,
    availableScreen: `${screen.availWidth} × ${screen.availHeight} px`,
    viewport: `${window.innerWidth} × ${window.innerHeight} px`,
    colorDepth: `${screen.colorDepth}-bit`,
    pixelRatio: `${window.devicePixelRatio || 1}x`,
    orientation: orientationType,
  };
}

/**
 * Mendapatkan info GPU Renderer via WEBGL_debug_renderer_info.
 */
function getWebGLInfo() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
      return { vendor: 'WebGL tidak didukung', renderer: 'WebGL tidak didukung' };
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) {
      return {
        vendor: gl.getParameter(gl.VENDOR) || 'Disembunyikan browser',
        renderer: gl.getParameter(gl.RENDERER) || 'Disembunyikan browser',
      };
    }
    return {
      vendor: String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || 'Tidak tersedia'),
      renderer: String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'Tidak tersedia'),
    };
  } catch {
    return { vendor: 'Diblokir / error', renderer: 'Diblokir / error' };
  }
}

/**
 * Menghasilkan Canvas Fingerprint Hash unik dari render teks & bentuk sederhana.
 */
async function getCanvasFingerprint() {
  try {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'Canvas 2D tidak didukung';

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#220d12';
    ctx.fillRect(0, 0, 280, 60);

    ctx.fillStyle = '#d4af37';
    ctx.fillRect(10, 8, 92, 18);

    ctx.font = '14px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f5ebe0';
    ctx.fillText('YudhaJakharia #2026', 14, 12);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.75)';
    ctx.beginPath();
    ctx.arc(230, 30, 18, 0, Math.PI * 1.65);
    ctx.stroke();

    const dataUrl = canvas.toDataURL('image/png');
    return await sha256Short(dataUrl);
  } catch {
    return 'Diblokir oleh browser';
  }
}

/**
 * Menghasilkan Web Audio Fingerprint hash sederhana dari OfflineAudioContext.
 */
async function getAudioFingerprint() {
  try {
    const AudioCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AudioCtx) return 'OfflineAudioContext tidak didukung';

    const ctx = new AudioCtx(1, 4410, 44100);
    const oscillator = ctx.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(10000, ctx.currentTime);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-50, ctx.currentTime);
    compressor.knee.setValueAtTime(40, ctx.currentTime);
    compressor.ratio.setValueAtTime(12, ctx.currentTime);
    compressor.attack.setValueAtTime(0, ctx.currentTime);
    compressor.release.setValueAtTime(0.25, ctx.currentTime);

    oscillator.connect(compressor);
    compressor.connect(ctx.destination);
    oscillator.start(0);

    const buffer = await ctx.startRendering();
    const channelData = buffer.getChannelData(0);
    let sampleSum = 0;
    for (let i = 400; i < Math.min(channelData.length, 4400); i += 1) {
      sampleSum += Math.abs(channelData[i]);
    }
    return await sha256Short(sampleSum.toFixed(10));
  } catch {
    return 'Diblokir / tidak didukung';
  }
}

/**
 * Memeriksa status ketersediaan penyimpanan lokal browser & Do Not Track.
 */
function checkStorageStatus() {
  let localOk = false;
  let sessionOk = false;
  try {
    const k = '__jd_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    localOk = true;
  } catch {
    localOk = false;
  }

  try {
    const k = '__jd_test__';
    window.sessionStorage.setItem(k, '1');
    window.sessionStorage.removeItem(k);
    sessionOk = true;
  } catch {
    sessionOk = false;
  }

  const indexedDbOk = typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
  const cookiesOk = typeof navigator !== 'undefined' ? Boolean(navigator.cookieEnabled) : false;

  const dntRaw =
    typeof navigator !== 'undefined'
      ? navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack
      : null;
  const dntLabel =
    dntRaw === '1' || dntRaw === 'yes'
      ? 'Aktif (permintaan DNT dikirim)'
      : dntRaw === '0' || dntRaw === 'no'
        ? 'Nonaktif (0)'
        : 'Tidak ditentukan';

  return {
    cookiesEnabled: cookiesOk ? 'Aktif' : 'Nonaktif',
    localStorage: localOk ? 'Tersedia' : 'Diblokir',
    sessionStorage: sessionOk ? 'Tersedia' : 'Diblokir',
    indexedDb: indexedDbOk ? 'Tersedia' : 'Tidak didukung',
    doNotTrack: dntLabel,
  };
}

/**
 * Memindai seluruh komponen sidik jari digital.
 */
export async function scanFingerprintInfo() {
  const webgl = getWebGLInfo();
  const [canvasHash, audioHash] = await Promise.all([
    getCanvasFingerprint(),
    getAudioFingerprint(),
  ]);
  const storage = checkStorageStatus();

  return {
    gpuVendor: webgl.vendor,
    gpuRenderer: webgl.renderer,
    canvasHash,
    audioHash,
    ...storage,
  };
}

/**
 * Mendeteksi keberadaan AdBlocker sederhana lewat elemen umpan DOM lokal (tanpa request keluar).
 */
function detectAdBlocker() {
  if (typeof document === 'undefined' || !document.body) {
    return 'Tidak dapat diperiksa';
  }
  const bait = document.createElement('div');
  bait.className = 'adsbox ad-banner ad-unit pub_300x250';
  bait.setAttribute('aria-hidden', 'true');
  bait.style.position = 'absolute';
  bait.style.left = '-9999px';
  bait.style.top = '-9999px';
  bait.style.width = '10px';
  bait.style.height = '10px';
  bait.style.pointerEvents = 'none';
  bait.innerHTML = '&nbsp;';

  try {
    document.body.appendChild(bait);
    const styles = window.getComputedStyle ? window.getComputedStyle(bait) : null;
    const blocked =
      bait.offsetHeight === 0 ||
      bait.clientHeight === 0 ||
      styles?.display === 'none' ||
      styles?.visibility === 'hidden';
    return blocked ? 'Ya (elemen iklan disembunyikan)' : 'Tidak';
  } catch {
    return 'Tidak dapat diperiksa';
  } finally {
    if (bait.parentNode) {
      bait.parentNode.removeChild(bait);
    }
  }
}

/**
 * Memeriksa dukungan codec video/audio utama (H.264, VP9, AV1, FLAC).
 */
function detectMediaCodecs() {
  if (typeof document === 'undefined') {
    return {
      h264: '',
      vp9: '',
      av1: '',
      flac: '',
      summary: 'Tidak tersedia',
    };
  }
  const video = document.createElement('video');
  const audio = document.createElement('audio');
  const canVideo = typeof video?.canPlayType === 'function';
  const canAudio = typeof audio?.canPlayType === 'function';

  const h264 = canVideo ? video.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"') : '';
  const vp9 = canVideo ? video.canPlayType('video/webm; codecs="vp9, opus"') : '';
  const av1 = canVideo ? video.canPlayType('video/mp4; codecs="av01.0.04M.08"') : '';
  const flac = canAudio ? audio.canPlayType('audio/flac') : '';

  return {
    h264,
    vp9,
    av1,
    flac,
    summary: formatCodecSummary({ h264, vp9, av1, flac }),
  };
}

/**
 * Mendeteksi dukungan API perangkat keras & WebGL2.
 */
function detectDeviceApis() {
  const hasVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const hasGamepad = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
  const hasBluetooth = typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  const hasUsb = typeof navigator !== 'undefined' && 'usb' in navigator;
  const hasSerial = typeof navigator !== 'undefined' && 'serial' in navigator;
  let hasWebGL2 = false;
  try {
    const c = document.createElement('canvas');
    hasWebGL2 = Boolean(c.getContext('webgl2'));
  } catch {
    hasWebGL2 = false;
  }

  const parts = [
    `Vibrate: ${hasVibrate ? 'Ya' : 'Tidak'}`,
    `Gamepad: ${hasGamepad ? 'Ya' : 'Tidak'}`,
    `Bluetooth: ${hasBluetooth ? 'Ya' : 'Tidak'}`,
    `USB: ${hasUsb ? 'Ya' : 'Tidak'}`,
    `Serial: ${hasSerial ? 'Ya' : 'Tidak'}`,
    `WebGL2: ${hasWebGL2 ? 'Ya' : 'Tidak'}`,
  ];

  return {
    vibrate: hasVibrate,
    gamepad: hasGamepad,
    bluetooth: hasBluetooth,
    usb: hasUsb,
    serial: hasSerial,
    webgl2: hasWebGL2,
    summary: parts.join(' · '),
  };
}

/**
 * Memindai Data Lanjutan (Extended Fingerprint): baterai, aksesibilitas matchMedia,
 * AudioContext hardware, API perangkat, history length, AdBlocker, codec video/audio, WebRTC, sensor.
 */
export async function scanExtendedFingerprint(precomputedAudioHash = '') {
  // 1. Status Baterai & Charging
  let batteryStatus = 'Tidak didukung browser ini';
  if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
    try {
      const bat = await navigator.getBattery();
      const pct = Math.round(bat.level * 100);
      const chargingLabel = bat.charging ? 'Charging' : 'Baterai';
      batteryStatus = `${pct}% · ${chargingLabel}`;
    } catch {
      batteryStatus = 'Ditolak / tidak tersedia';
    }
  }

  // 2. Preferensi Sistem & Aksesibilitas via matchMedia
  let colorScheme = 'Tidak tersedia';
  let reducedMotion = 'Tidak tersedia';
  let highContrast = 'Normal';
  let forcedColors = 'Nonaktif';

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
    const lightMq = window.matchMedia('(prefers-color-scheme: light)');
    colorScheme = darkMq.matches
      ? 'Dark Mode'
      : lightMq.matches
        ? 'Light Mode'
        : 'Default Sistem';

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = motionMq.matches ? 'Reduced' : 'Normal';

    const moreContrast = window.matchMedia('(prefers-contrast: more)');
    const lessContrast = window.matchMedia('(prefers-contrast: less)');
    highContrast = moreContrast.matches
      ? 'High Contrast'
      : lessContrast.matches
        ? 'Low Contrast'
        : 'Normal';

    const forcedMq = window.matchMedia('(forced-colors: active)');
    forcedColors = forcedMq.matches ? 'Aktif' : 'Nonaktif';
  }

  const accessibilitySummary = `${colorScheme} · Motion: ${reducedMotion} · Contrast: ${highContrast} · Forced: ${forcedColors}`;

  // 3. Panjang Riwayat Tab
  const historyLen =
    typeof window !== 'undefined' && window.history ? window.history.length : null;
  const historyLength =
    typeof historyLen === 'number'
      ? `${historyLen} halaman di tab ini`
      : 'Tidak tersedia';

  // 4. Deteksi AdBlocker sederhana
  const adBlocker = detectAdBlocker();

  // 5. Dukungan Codec Video/Audio
  const codecs = detectMediaCodecs();

  // 6. AudioContext Fingerprint hash & Audio Hardware (Sample Rate + Channel Count)
  const audioHash = precomputedAudioHash || (await getAudioFingerprint());
  let audioRate = '';
  let audioHardware = 'Tidak tersedia / dibatasi';
  try {
    const LiveAudioCtx = window.AudioContext || window.webkitAudioContext;
    if (LiveAudioCtx) {
      const tempCtx = new LiveAudioCtx();
      const sr = tempCtx?.sampleRate ? `${tempCtx.sampleRate} Hz` : '-';
      const channels =
        tempCtx?.destination?.maxChannelCount || tempCtx?.destination?.channelCount || '-';
      if (tempCtx?.sampleRate) {
        audioRate = ` (${tempCtx.sampleRate} Hz)`;
      }
      audioHardware = `${sr} · ${channels} ch`;
      if (typeof tempCtx.close === 'function') {
        tempCtx.close().catch(() => {});
      }
    }
  } catch {
    // Abaikan jika browser memblokir AudioContext sebelum interaksi pengguna
  }

  // 7. Dukungan API Perangkat
  const deviceApis = detectDeviceApis();

  // 8. Status WebRTC & Sensor Perangkat
  const hasWebRTC =
    typeof window !== 'undefined' &&
    Boolean(window.RTCPeerConnection || window.webkitRTCPeerConnection || window.mozRTCPeerConnection);
  const webrtcStatus = hasWebRTC
    ? 'Aktif (RTCPeerConnection)'
    : 'Nonaktif / Diblokir';

  const hasOrientation = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  const hasMotion = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  const requiresSensorPrompt =
    hasOrientation &&
    typeof window.DeviceOrientationEvent?.requestPermission === 'function';
  const hasGenericSensors =
    typeof window !== 'undefined' && ('Gyroscope' in window || 'Accelerometer' in window);

  const sensorParts = [];
  if (hasOrientation) sensorParts.push('DeviceOrientation');
  if (hasMotion) sensorParts.push('DeviceMotion');
  if (hasGenericSensors) sensorParts.push('GenericSensor');

  const sensorSupport =
    sensorParts.length > 0
      ? `${sensorParts.join(', ')}${requiresSensorPrompt ? ' (perlu izin)' : ''}`
      : 'Tidak terdeteksi';

  return {
    batteryStatus,
    colorScheme,
    reducedMotion,
    highContrast,
    forcedColors,
    accessibilitySummary,
    historyLength,
    adBlocker,
    codecsSummary: codecs.summary,
    audioContextHash: `${audioHash}${audioRate}`,
    audioHardware,
    deviceApisSummary: deviceApis.summary,
    webrtcStatus,
    sensorSupport,
  };
}

function generateVisitorId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `JD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    }
  } catch {
    // Fallback acak non-kriptografis hanya untuk simulasi cookie lokal
  }
  const part = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `JD-${part}`;
}

/**
 * Menanam / memperbarui cookie pelacak simulasi lokal (hanya domain situs ini).
 * @param {boolean} increment
 */
export function runVisitorCookieSimulation(increment = true) {
  if (typeof document === 'undefined') {
    return {
      visitorId: 'JD-LOCAL',
      visitCount: 1,
      firstSeen: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      isReturning: false,
      rawCookie: '',
    };
  }

  const next = nextVisitorCookieState(document.cookie, generateVisitorId);
  const count = increment ? next.visitCount : Math.max(1, next.visitCount - (next.isReturning ? 1 : 0));
  const secureFlag = window.location?.protocol === 'https:' ? '; Secure' : '';
  const maxAge = 60 * 60 * 24 * 30; // 30 hari

  document.cookie = `visitor_id=${encodeURIComponent(next.visitorId)}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
  document.cookie = `visit_count=${encodeURIComponent(String(count))}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
  document.cookie = `first_seen=${encodeURIComponent(next.firstSeen)}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;

  return {
    ...next,
    visitCount: count,
    rawCookie: `visitor_id=${next.visitorId}; visit_count=${count}`,
  };
}

/**
 * Menghapus cookie simulasi yang ditanam oleh halaman ini.
 */
export function clearVisitorCookieSimulation() {
  if (typeof document === 'undefined') return;
  const expire = 'path=/; max-age=0; SameSite=Lax';
  document.cookie = `visitor_id=; ${expire}`;
  document.cookie = `visit_count=; ${expire}`;
  document.cookie = `first_seen=; ${expire}`;
}

/**
 * Mengklasifikasikan nama platform/OS singkat untuk agregasi statistik anonim.
 * @param {string} rawPlatform
 * @returns {string}
 */
export function getShortPlatformLabel(rawPlatform) {
  const value = String(rawPlatform || '').toLowerCase();
  if (value.includes('android')) return 'Android';
  if (value.includes('iphone') || value.includes('ipad') || value.includes('ios')) return 'iOS';
  if (value.includes('win')) return 'Windows';
  if (value.includes('mac')) return 'macOS';
  if (value.includes('linux')) return 'Linux';
  if (value.includes('cros')) return 'ChromeOS';
  return 'Lainnya';
}
