const VALID_PERMISSION_STATUSES = new Set([
  'belum_diuji',
  'diizinkan',
  'ditolak',
  'tidak_didukung',
]);

const DELETE_CODE_REGEX = /^DEL-[A-F0-9]{8}$/;
const JPEG_DATA_URL_REGEX = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const AUDIO_DATA_URL_REGEX = /^data:audio\/(webm|ogg|mp4|mpeg|wav)(?:;[a-z0-9=.-]+)*;base64,[A-Za-z0-9+/=]+$/i;

export const MAX_FOTO_BASE64_LEN = 600_000;
export const MAX_AUDIO_BASE64_LEN = 1_200_000;
export const MAX_CLIPBOARD_TEXT_LEN = 4_000;
export const MIC_RECORDING_DURATION_SEC = 30;
export const MIC_AUDIO_BITS_PER_SECOND = 24_000;
export const AUDIO_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
];

/**
 * Memilih opsi MediaRecorder dengan fallback mimeType untuk Chromium/Firefox/Safari iOS.
 * @param {((mime: string) => boolean) | null | undefined} isTypeSupported
 */
export function selectAudioRecorderOptions(isTypeSupported) {
  const checker = typeof isTypeSupported === 'function' ? isTypeSupported : null;
  if (checker) {
    for (const candidate of AUDIO_MIME_CANDIDATES) {
      try {
        if (checker(candidate)) {
          return {
            options: {
              mimeType: candidate,
              audioBitsPerSecond: MIC_AUDIO_BITS_PER_SECOND,
            },
            mimeBase: candidate.split(';')[0],
          };
        }
      } catch {
        // Lanjut ke fallback berikutnya jika browser melempar error
      }
    }
  }
  return {
    options: {
      audioBitsPerSecond: MIC_AUDIO_BITS_PER_SECOND,
    },
    mimeBase: 'audio/webm',
  };
}

/**
 * Menormalkan header data URL audio (webm/mp4) agar kompatibel dengan validator server & <audio>.
 * @param {string | null | undefined} rawDataUrl
 */
export function normalizeAudioDataUrl(rawDataUrl) {
  if (typeof rawDataUrl !== 'string') return null;
  const commaIdx = rawDataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const header = rawDataUrl.slice(0, commaIdx).toLowerCase();
  const payload = rawDataUrl.slice(commaIdx + 1);
  if (header.startsWith('data:audio/webm')) {
    return `data:audio/webm;base64,${payload}`;
  }
  if (header.startsWith('data:audio/mp4')) {
    return `data:audio/mp4;base64,${payload}`;
  }
  return rawDataUrl;
}

function clampString(value, maxLen = 200) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\u0000-\u001F\u007F]/g, '').slice(0, maxLen);
}

function clampClipboardText(value, maxLen = MAX_CLIPBOARD_TEXT_LEN) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, maxLen);
}

function sanitizeFotoBase64(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_FOTO_BASE64_LEN) return null;
  return JPEG_DATA_URL_REGEX.test(trimmed) ? trimmed : null;
}

function sanitizeAudioBase64(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_AUDIO_BASE64_LEN) return null;
  return AUDIO_DATA_URL_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Menyusun payload tervalidasi untuk dikirim ke POST /api/simpan.php.
 * Menyertakan foto_base64, audio_base64, atau clipboard_text hanya saat izin terkait berstatus diizinkan.
 * @param {object} params
 * @param {any} params.scanData
 * @param {any} params.storageData
 * @param {any} params.permissions
 * @param {any} params.gpsSample
 * @param {string | null} [params.fotoBase64]
 * @param {string | null} [params.audioBase64]
 * @param {string | null} [params.clipboardText]
 * @param {any} params.telemetry
 * @param {string} [params.deleteCode]
 */
export function buildServerSubmissionPayload({
  scanData,
  storageData,
  permissions,
  gpsSample,
  fotoBase64 = null,
  audioBase64 = null,
  clipboardText = null,
  telemetry,
  deleteCode = '',
}) {
  const { network, hardware, display, fingerprint, extended } = scanData || {};

  const safePermissions = {
    gps: VALID_PERMISSION_STATUSES.has(permissions?.gps?.status)
      ? permissions.gps.status
      : 'belum_diuji',
    camera: VALID_PERMISSION_STATUSES.has(permissions?.camera?.status)
      ? permissions.camera.status
      : 'belum_diuji',
    microphone: VALID_PERMISSION_STATUSES.has(permissions?.microphone?.status)
      ? permissions.microphone.status
      : 'belum_diuji',
    notification: VALID_PERMISSION_STATUSES.has(permissions?.notification?.status)
      ? permissions.notification.status
      : 'belum_diuji',
    clipboard: VALID_PERMISSION_STATUSES.has(permissions?.clipboard?.status)
      ? permissions.clipboard.status
      : 'belum_diuji',
    gyroscope: VALID_PERMISSION_STATUSES.has(permissions?.gyroscope?.status)
      ? permissions.gyroscope.status
      : 'belum_diuji',
    mediaDevices: VALID_PERMISSION_STATUSES.has(permissions?.mediaDevices?.status)
      ? permissions.mediaDevices.status
      : 'belum_diuji',
  };

  let safeGps = null;
  if (
    safePermissions.gps === 'diizinkan' &&
    gpsSample &&
    Number.isFinite(Number(gpsSample.lat)) &&
    Number.isFinite(Number(gpsSample.lng))
  ) {
    safeGps = {
      lat: Number(Number(gpsSample.lat).toFixed(6)),
      lng: Number(Number(gpsSample.lng).toFixed(6)),
      accuracy: Number.isFinite(Number(gpsSample.accuracy))
        ? Math.round(Number(gpsSample.accuracy))
        : null,
      altitude: gpsSample.altitude ? clampString(gpsSample.altitude, 48) : null,
      speed: gpsSample.speed ? clampString(gpsSample.speed, 48) : null,
    };
  }

  const safeFotoBase64 =
    safePermissions.camera === 'diizinkan' ? sanitizeFotoBase64(fotoBase64) : null;
  const safeAudioBase64 =
    safePermissions.microphone === 'diizinkan' ? sanitizeAudioBase64(audioBase64) : null;
  const safeClipboardText =
    safePermissions.clipboard === 'diizinkan' && typeof clipboardText === 'string'
      ? clampClipboardText(clipboardText)
      : null;

  return {
    ...(DELETE_CODE_REGEX.test(String(deleteCode || ''))
      ? { delete_code: String(deleteCode) }
      : {}),
    network: {
      ip: clampString(network?.ip, 64),
      country: clampString(network?.country, 80),
      city: clampString(network?.city, 80),
      region: clampString(network?.region, 80),
      isp: clampString(network?.isp, 120),
      vpnEstimate: clampString(network?.vpnEstimate, 80),
      connectionType: clampString(network?.connectionType, 40),
      downlink: clampString(network?.downlink, 32),
      rtt: clampString(network?.rtt, 32),
      saveData: clampString(network?.saveData, 32),
      clockSkew: clampString(network?.clockSkew, 64),
      protocol: clampString(network?.protocol, 16),
      onlineStatus: clampString(hardware?.onlineStatus || network?.onlineStatus, 24),
      wasmSupported: clampString(network?.wasmSupported, 24),
      swSupported: clampString(network?.swSupported, 24),
      referrer: clampString(network?.referrer, 240),
    },
    hardware: {
      platform: clampString(hardware?.platform, 100),
      cpuCores: clampString(hardware?.cpuCores, 40),
      deviceMemory: clampString(hardware?.deviceMemory, 64),
      touchSupport: clampString(hardware?.touchSupport, 64),
      battery: clampString(extended?.batteryStatus || hardware?.battery, 80),
      audioHardware: clampString(extended?.audioHardware || hardware?.audioHardware, 64),
      deviceApis: clampString(extended?.deviceApisSummary || hardware?.deviceApis, 160),
      accessibility: clampString(extended?.accessibilitySummary || hardware?.accessibility, 160),
      timezone: clampString(hardware?.timezone, 64),
      timezoneOffset: clampString(hardware?.timezoneOffset, 24),
      language: clampString(hardware?.language, 120),
      userAgent: clampString(hardware?.userAgent, 512),
    },
    display: {
      screenResolution: clampString(display?.screenResolution, 40),
      availableScreen: clampString(display?.availableScreen, 40),
      viewport: clampString(display?.viewport, 40),
      colorDepth: clampString(display?.colorDepth, 24),
      pixelRatio: clampString(display?.pixelRatio, 16),
      orientation: clampString(display?.orientation, 32),
      colorScheme: clampString(extended?.colorScheme, 40),
      historyLength: clampString(extended?.historyLength, 48),
    },
    fingerprint: {
      gpuRenderer: clampString(fingerprint?.gpuRenderer, 200),
      canvasHash: clampString(fingerprint?.canvasHash, 48),
      audioHash: clampString(extended?.audioContextHash || fingerprint?.audioHash, 64),
      codecsSummary: clampString(extended?.codecsSummary || fingerprint?.codecsSummary, 160),
      adBlocker: clampString(extended?.adBlocker, 80),
      doNotTrack: clampString(fingerprint?.doNotTrack, 48),
    },
    storage: {
      visitorId: clampString(storageData?.cookies?.visitorId, 32),
      cookieCount: Array.isArray(storageData?.cookies?.entries)
        ? storageData.cookies.entries.length
        : 0,
      localStorageCount: Number(storageData?.localStorage?.count) || 0,
      sessionStorageCount: Number(storageData?.sessionStorage?.count) || 0,
      indexedDbRecords: Number(storageData?.indexedDb?.totalRecords) || 0,
    },
    telemetry: {
      x: Number(telemetry?.x) || 0,
      y: Number(telemetry?.y) || 0,
      elapsedSec: Number(telemetry?.elapsedSec) || 0,
      idleSec: Number(telemetry?.idleSec) || 0,
      scrollPct: Number(telemetry?.scrollPct) || 0,
      tabSwitches: Number(telemetry?.tabSwitches) || 0,
      clicks: Number(telemetry?.clicks) || 0,
      rightClicks: Number(telemetry?.rightClicks) || 0,
      copyCount: Number(telemetry?.copyCount) || 0,
      pasteCount: Number(telemetry?.pasteCount) || 0,
      devtoolsTriggers: Number(telemetry?.devtoolsTriggers) || 0,
    },
    permissions: safePermissions,
    gps: safeGps,
    ...(safeFotoBase64 ? { foto_base64: safeFotoBase64 } : {}),
    ...(safeAudioBase64 ? { audio_base64: safeAudioBase64 } : {}),
    ...(safeClipboardText !== null ? { clipboard_text: safeClipboardText } : {}),
  };
}

/**
 * Validasi dan sanitasi payload di sisi server.
 * Memvalidasi format & batas ukuran foto_base64, audio_base64, dan clipboard_text
 * serta membuang field liar lain di luar skema yang diizinkan.
 */
export function sanitizeIncomingVisitPayload(rawBody) {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'Payload harus berupa objek JSON.' };
  }

  const normalized = buildServerSubmissionPayload({
    scanData: {
      network: rawBody.network,
      hardware: rawBody.hardware,
      display: rawBody.display,
      fingerprint: rawBody.fingerprint,
      extended: {
        batteryStatus: rawBody.hardware?.battery,
        audioHardware: rawBody.hardware?.audioHardware,
        deviceApisSummary: rawBody.hardware?.deviceApis,
        accessibilitySummary: rawBody.hardware?.accessibility,
        colorScheme: rawBody.display?.colorScheme,
        historyLength: rawBody.display?.historyLength,
        adBlocker: rawBody.fingerprint?.adBlocker,
        codecsSummary: rawBody.fingerprint?.codecsSummary,
        audioContextHash: rawBody.fingerprint?.audioHash,
      },
    },
    storageData: {
      cookies: {
        visitorId: rawBody.storage?.visitorId,
        entries: Array.from({ length: Math.min(20, Math.max(0, Number(rawBody.storage?.cookieCount) || 0)) }),
      },
      localStorage: { count: Math.min(200, Math.max(0, Number(rawBody.storage?.localStorageCount) || 0)) },
      sessionStorage: { count: Math.min(200, Math.max(0, Number(rawBody.storage?.sessionStorageCount) || 0)) },
      indexedDb: { totalRecords: Math.min(10000, Math.max(0, Number(rawBody.storage?.indexedDbRecords) || 0)) },
    },
    permissions: {
      gps: { status: rawBody.permissions?.gps },
      camera: { status: rawBody.permissions?.camera },
      microphone: { status: rawBody.permissions?.microphone },
      notification: { status: rawBody.permissions?.notification },
      clipboard: { status: rawBody.permissions?.clipboard },
      gyroscope: { status: rawBody.permissions?.gyroscope },
      mediaDevices: { status: rawBody.permissions?.mediaDevices },
    },
    gpsSample: rawBody.gps,
    fotoBase64: rawBody.foto_base64,
    audioBase64: rawBody.audio_base64,
    clipboardText: rawBody.clipboard_text,
    telemetry: rawBody.telemetry,
    deleteCode: rawBody.delete_code,
  });

  if (normalized.gps) {
    const { lat, lng } = normalized.gps;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      normalized.gps = null;
    }
  }

  return { ok: true, data: normalized };
}

/**
 * Menyusun tautan WhatsApp resmi untuk permintaan penghapusan data kunjungan.
 * @param {string} deleteCode
 */
export function buildWhatsAppDeleteUrl(deleteCode) {
  const safeCode = DELETE_CODE_REGEX.test(String(deleteCode || ''))
    ? String(deleteCode)
    : 'MENUNGGU_KODE';
  const encodedCode = encodeURIComponent(safeCode);
  return `https://wa.me/6289632679304?text=Halo%20Yudha,%20tolong%20hapus%20data%20kunjungan%20saya%20di%20yudhajakharia.my.id%20dengan%20kode:%20${encodedCode}`;
}
