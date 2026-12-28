import React, { useCallback, useEffect, useRef, useState } from 'react';
import HomePage from './pages/HomePage';
import VisitorInfoPage from './pages/VisitorInfoPage';
import ConsentModal from './components/ConsentModal';
import {
  getShortPlatformLabel,
  scanDisplayInfo,
  scanExtendedFingerprint,
  scanFingerprintInfo,
  scanHardwareInfo,
  scanNetworkInfo,
} from './utils/fingerprint';
import {
  clearAllOriginStorage,
  seedAndInspectOriginStorage,
} from './utils/storageInspector';
import {
  buildMapLinks,
  formatReportText,
  maskClipboardSample,
} from './utils/analytics';
import {
  MIC_RECORDING_DURATION_SEC,
  buildServerSubmissionPayload,
  normalizeAudioDataUrl,
  selectAudioRecorderOptions,
} from './utils/serverPayload';
import { IS_SUPABASE_CONFIGURED, submitKunjunganSummary } from './lib/supabase';

function parseRouteFromHash() {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'visitor-info';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (raw === 'info-tentang-saya' || raw === 'informasi-tentang-anda') {
    return 'visitor-info';
  }
  return 'home';
}

function formatTimeClock() {
  try {
    return new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return '--:--:--';
  }
}

export default function App() {
  const [route, setRoute] = useState(parseRouteFromHash);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [liveClock, setLiveClock] = useState(formatTimeClock);
  const [isClearingStorage, setIsClearingStorage] = useState(false);
  const [isInitialScanReady, setIsInitialScanReady] = useState(false);
  const [deleteCode, setDeleteCode] = useState('');
  const [serverSyncStatus, setServerSyncStatus] = useState('LOKAL');
  const [storageData, setStorageData] = useState({
    cookies: { raw: 'Memindai...', visitorId: '-', lastVisit: '-', entries: [] },
    localStorage: { available: true, count: 0, entries: [] },
    sessionStorage: { available: true, count: 0, entries: [] },
    indexedDb: {
      supported: true,
      dbName: 'yj_privacy_demo',
      storeName: 'visit_logs',
      totalRecords: 0,
      lastRecord: null,
      databasesSupported: false,
      databases: [],
    },
    cleared: false,
  });

  const [scanData, setScanData] = useState({
    network: {
      ip: 'Memindai...',
      country: 'Memindai...',
      city: 'Memindai...',
      region: '',
      isp: 'Memindai...',
      vpnEstimate: 'Memindai...',
      source: 'Menunggu respons',
      connectionType: '-',
      downlink: '-',
      rtt: '-',
      saveData: '-',
      clockSkew: 'Memindai...',
      protocol: '-',
      wasmSupported: '-',
      swSupported: '-',
      referrer: '-',
      status: 'loading',
    },
    hardware: {
      platform: 'Memindai...',
      platformSource: '-',
      userAgent: 'Memindai...',
      cpuCores: '-',
      deviceMemory: '-',
      touchPoints: 0,
      touchSupport: '-',
      battery: '-',
      timezone: '-',
      timezoneOffset: '-',
      onlineStatus: 'ONLINE',
      language: '-',
      primaryLanguage: 'id-ID',
    },
    display: scanDisplayInfo(),
    fingerprint: {
      gpuVendor: 'Memindai...',
      gpuRenderer: 'Memindai...',
      canvasHash: 'Memindai...',
      audioHash: 'Memindai...',
      cookiesEnabled: '-',
      localStorage: '-',
      sessionStorage: '-',
      indexedDb: '-',
      doNotTrack: '-',
    },
    extended: {
      batteryStatus: 'Memindai...',
      colorScheme: 'Memindai...',
      reducedMotion: 'Memindai...',
      highContrast: 'Memindai...',
      forcedColors: 'Memindai...',
      accessibilitySummary: 'Memindai...',
      historyLength: 'Memindai...',
      adBlocker: 'Memindai...',
      codecsSummary: 'Memindai...',
      audioContextHash: 'Memindai...',
      audioHardware: 'Memindai...',
      deviceApisSummary: 'Memindai...',
      webrtcStatus: 'Memindai...',
      sensorSupport: 'Memindai...',
    },
    cookieSim: {
      visitorId: '-',
      visitCount: 1,
      firstSeen: '-',
      lastSeen: '-',
      isReturning: false,
      rawCookie: '',
    },
  });

  const [permissions, setPermissions] = useState({
    gps: { status: 'belum_diuji', detail: '' },
    camera: { status: 'belum_diuji', detail: '' },
    microphone: { status: 'belum_diuji', detail: '' },
    mediaDevices: { status: 'belum_diuji', detail: '' },
    notification: { status: 'belum_diuji', detail: '' },
    clipboard: { status: 'belum_diuji', detail: '' },
    gyroscope: { status: 'belum_diuji', detail: '' },
  });

  const [samples, setSamples] = useState({
    gps: null,
    camera: null,
    microphone: null,
    mediaDevices: null,
    notification: null,
    clipboard: null,
    gyroscope: null,
  });

  const startTimeRef = useRef(Date.now());
  const lastActivityAtRef = useRef(Date.now());
  const micCleanupRef = useRef(null);
  const gyroCleanupRef = useRef(null);
  const transitionTimerRef = useRef(null);
  const initialStoragePromiseRef = useRef(null);
  const deleteCodeRef = useRef('');
  const syncQueueRef = useRef(Promise.resolve());
  const hasInitialServerSyncedRef = useRef(false);
  const hasCheckedGrantedRef = useRef(false);
  const scanDataRef = useRef(scanData);
  const storageDataRef = useRef(storageData);
  const permissionsRef = useRef(permissions);
  const samplesRef = useRef(samples);
  const telemetryRef = useRef({
    x: 0,
    y: 0,
    elapsedSec: 0,
    idleSec: 0,
    scrollPct: 0,
    tabSwitches: 0,
    clicks: 0,
    rightClicks: 0,
    copyCount: 0,
    pasteCount: 0,
    devtoolsTriggers: 0,
    isTabVisible: true,
  });

  const [telemetry, setTelemetry] = useState({
    x: 0,
    y: 0,
    elapsedSec: 0,
    idleSec: 0,
    scrollPct: 0,
    tabSwitches: 0,
    clicks: 0,
    rightClicks: 0,
    copyCount: 0,
    pasteCount: 0,
    devtoolsTriggers: 0,
    isTabVisible: true,
  });

  const stopActiveMicSession = useCallback(() => {
    if (typeof micCleanupRef.current === 'function') {
      micCleanupRef.current();
      micCleanupRef.current = null;
    }
  }, []);

  const stopActiveGyroSession = useCallback(() => {
    if (typeof gyroCleanupRef.current === 'function') {
      gyroCleanupRef.current();
      gyroCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      stopActiveMicSession();
      stopActiveGyroSession();
    };
  }, [stopActiveMicSession, stopActiveGyroSession]);

  const runFullScan = useCallback(async () => {
    const display = scanDisplayInfo();

    const [network, hardware, fingerprint] = await Promise.all([
      scanNetworkInfo(),
      scanHardwareInfo(),
      scanFingerprintInfo(),
    ]);
    const extended = await scanExtendedFingerprint(fingerprint.audioHash);

    setScanData((prev) => ({
      ...prev,
      network,
      hardware,
      display,
      fingerprint,
      extended,
    }));
    return { network, hardware, display, fingerprint, extended };
  }, []);

  // Mode 100% lokal: tidak ada data pengunjung, foto, audio, lokasi, atau clipboard yang dikirim ke server
  const syncVisitToServer = useCallback(() => {
    setServerSyncStatus('LOKAL');
    return Promise.resolve();
  }, []);

  // Scan otomatis saat mount + tanam & baca penyimpanan nyata browser (sekali per load)
  useEffect(() => {
    let active = true;
    if (!initialStoragePromiseRef.current) {
      initialStoragePromiseRef.current = seedAndInspectOriginStorage();
    }

    const storageDone = initialStoragePromiseRef.current.then((storageSnapshot) => {
      storageDataRef.current = storageSnapshot;
      if (!active) return storageSnapshot;
      setStorageData(storageSnapshot);
      setScanData((prev) => {
        const next = {
          ...prev,
          cookieSim: {
            visitorId: storageSnapshot.cookies.visitorId,
            visitCount:
              Number.parseInt(
                storageSnapshot.localStorage.entries.find((e) => e.key === 'yj_visit_count')
                  ?.value || '1',
                10,
              ) || 1,
            firstSeen:
              storageSnapshot.localStorage.entries.find((e) => e.key === 'yj_first_visit')
                ?.value || '-',
            lastSeen: storageSnapshot.cookies.lastVisit,
            isReturning: false,
            rawCookie: storageSnapshot.cookies.raw,
          },
        };
        scanDataRef.current = next;
        return next;
      });
      return storageSnapshot;
    });

    const scanDone = runFullScan().then((result) => {
      scanDataRef.current = {
        ...scanDataRef.current,
        ...result,
      };
      return result;
    });

    Promise.all([storageDone, scanDone]).then(() => {
      if (!active) return;
      setIsInitialScanReady(true);
      setServerSyncStatus('LOKAL');
    });

    return () => {
      active = false;
    };
  }, [runFullScan]);

  // Sinkronkan ukuran viewport & status online/offline secara live
  useEffect(() => {
    const onResize = () => {
      setScanData((prev) => ({
        ...prev,
        display: scanDisplayInfo(),
      }));
    };
    const updateOnline = () => {
      setScanData((prev) => ({
        ...prev,
        hardware: {
          ...prev.hardware,
          onlineStatus: navigator.onLine ? 'ONLINE' : 'OFFLINE',
        },
      }));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  // Telemetri real-time + jam live + jumlah klik + idle + deteksi klik kanan / copy / paste / DevTools
  useEffect(() => {
    const markActivity = () => {
      lastActivityAtRef.current = Date.now();
    };
    const onMouseMove = (e) => {
      markActivity();
      setTelemetry((prev) => ({
        ...prev,
        x: Math.round(e.clientX),
        y: Math.round(e.clientY),
        idleSec: 0,
      }));
    };
    const onTouchMove = (e) => {
      markActivity();
      const t = e.touches?.[0];
      if (t) {
        setTelemetry((prev) => ({
          ...prev,
          x: Math.round(t.clientX),
          y: Math.round(t.clientY),
          idleSec: 0,
        }));
      }
    };
    const onClickCount = () => {
      markActivity();
      setTelemetry((prev) => ({ ...prev, clicks: prev.clicks + 1, idleSec: 0 }));
    };
    const onContextMenu = () => {
      markActivity();
      setTelemetry((prev) => ({ ...prev, rightClicks: prev.rightClicks + 1, idleSec: 0 }));
    };
    const onCopy = () => {
      markActivity();
      setTelemetry((prev) => ({ ...prev, copyCount: prev.copyCount + 1, idleSec: 0 }));
    };
    const onPaste = () => {
      markActivity();
      setTelemetry((prev) => ({ ...prev, pasteCount: prev.pasteCount + 1, idleSec: 0 }));
    };
    const onKeyDown = (e) => {
      markActivity();
      const keyUpper = String(e.key || '').toUpperCase();
      const isDevToolsShortcut =
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (keyUpper === 'I' || keyUpper === 'J' || keyUpper === 'C')) ||
        ((e.ctrlKey || e.metaKey) && keyUpper === 'U');
      if (isDevToolsShortcut) {
        setTelemetry((prev) => ({
          ...prev,
          devtoolsTriggers: prev.devtoolsTriggers + 1,
          idleSec: 0,
        }));
      }
    };
    const updateScroll = () => {
      markActivity();
      const doc = document.documentElement;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      const pct = maxScroll > 0 ? Math.round((window.scrollY / maxScroll) * 100) : 0;
      setTelemetry((prev) => ({ ...prev, scrollPct: Math.min(100, Math.max(0, pct)), idleSec: 0 }));
    };
    const onVisibilityChange = () => {
      const visible = document.visibilityState === 'visible';
      setTelemetry((prev) => ({
        ...prev,
        isTabVisible: visible,
        tabSwitches: !visible ? prev.tabSwitches + 1 : prev.tabSwitches,
      }));
    };

    const interval = setInterval(() => {
      setLiveClock(formatTimeClock());
      const now = Date.now();
      setTelemetry((prev) => ({
        ...prev,
        elapsedSec: Math.floor((now - startTimeRef.current) / 1000),
        idleSec: Math.floor((now - lastActivityAtRef.current) / 1000),
      }));
    }, 1000);

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('click', onClickCount, { passive: true });
    window.addEventListener('contextmenu', onContextMenu, { passive: true });
    window.addEventListener('copy', onCopy, { passive: true });
    window.addEventListener('paste', onPaste, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('scroll', updateScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('click', onClickCount);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('copy', onCopy);
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', updateScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const handleClearOriginStorage = useCallback(async () => {
    setIsClearingStorage(true);
    try {
      const emptySnapshot = await clearAllOriginStorage();
      setStorageData(emptySnapshot);
      setScanData((prev) => ({
        ...prev,
        cookieSim: {
          visitorId: 'DIHAPUS',
          visitCount: 0,
          firstSeen: '-',
          lastSeen: '-',
          isReturning: false,
          rawCookie: '',
        },
      }));
    } finally {
      setIsClearingStorage(false);
    }
  }, []);

  const handleCopyReport = async () => {
    const text = formatReportText({ ...scanData, telemetry });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleClearSamples = useCallback(() => {
    stopActiveMicSession();
    stopActiveGyroSession();
    setSamples({
      gps: null,
      camera: null,
      microphone: null,
      mediaDevices: null,
      notification: null,
      clipboard: null,
      gyroscope: null,
    });
    setPermissions({
      gps: { status: 'belum_diuji', detail: '' },
      camera: { status: 'belum_diuji', detail: '' },
      microphone: { status: 'belum_diuji', detail: '' },
      mediaDevices: { status: 'belum_diuji', detail: '' },
      notification: { status: 'belum_diuji', detail: '' },
      clipboard: { status: 'belum_diuji', detail: '' },
      gyroscope: { status: 'belum_diuji', detail: '' },
    });
  }, [stopActiveMicSession, stopActiveGyroSession]);

  const inspectMediaDevicesList = useCallback(async () => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
      return null;
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = list.filter((d) => d.kind === 'videoinput');
      const audioInputs = list.filter((d) => d.kind === 'audioinput');
      const audioOutputs = list.filter((d) => d.kind === 'audiooutput');
      const formatLabels = (items, fallbackPrefix) =>
        items.map((item, idx) => item.label?.trim() || `${fallbackPrefix} #${idx + 1} (label tersembunyi)`);

      const summary = {
        total: list.length,
        cameras: formatLabels(videoInputs, 'Kamera'),
        mics: formatLabels(audioInputs, 'Mikrofon'),
        speakers: formatLabels(audioOutputs, 'Speaker'),
        hasLabels: list.some((d) => Boolean(d.label && d.label.trim().length > 0)),
      };
      setSamples((prev) => ({
        ...prev,
        mediaDevices: summary,
      }));
      return summary;
    } catch {
      return null;
    }
  }, []);

  /**
   * Meminta satu izin browser tertentu dan langsung mengambil sampel lokalnya.
   * Mengembalikan Promise yang selesai setelah proses izin (+ 30s rekaman mikrofon) tuntas.
   */
  const handleRunPermissionTest = useCallback(
    async (type) => {
      let outcome = { status: 'belum_diuji', detail: '' };
      let capturedGpsSample = samplesRef.current?.gps || null;
      let capturedFotoBase64 = samplesRef.current?.camera?.imageDataUrl || null;
      let capturedAudioBase64 = samplesRef.current?.microphone?.audioBase64 || null;
      let capturedClipboardText = samplesRef.current?.clipboard?.fullText ?? null;
      let didSyncBeforeStop = false;

      if (type === 'gps') {
        if (!navigator.geolocation) {
          outcome = { status: 'tidak_didukung', detail: 'Geolocation API tidak didukung browser.' };
        } else {
          outcome = await new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const lat = pos.coords.latitude;
                const lng = pos.coords.longitude;
                const accuracy = Math.round(pos.coords.accuracy);
                const altitude =
                  typeof pos.coords.altitude === 'number'
                    ? `${Math.round(pos.coords.altitude)} meter`
                    : 'Tidak tersedia';
                const speed =
                  typeof pos.coords.speed === 'number'
                    ? `${pos.coords.speed.toFixed(1)} m/s`
                    : 'Tidak tersedia';
                const links = buildMapLinks(lat, lng);
                const nextGps = {
                  lat,
                  lng,
                  accuracy,
                  altitude,
                  speed,
                  ...links,
                };
                capturedGpsSample = nextGps;
                samplesRef.current = { ...samplesRef.current, gps: nextGps };
                setSamples((prev) => ({
                  ...prev,
                  gps: nextGps,
                }));
                resolve({
                  status: 'diizinkan',
                  detail: `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)} (±${accuracy} m)`,
                });
              },
              (err) => {
                capturedGpsSample = null;
                samplesRef.current = { ...samplesRef.current, gps: null };
                setSamples((prev) => ({ ...prev, gps: null }));
                resolve({
                  status: 'ditolak',
                  detail:
                    err?.code === 1
                      ? 'Izin lokasi ditolak pengguna.'
                      : `Lokasi tidak tersedia (${err?.message || 'timeout/error'}).`,
                });
              },
              { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 },
            );
          });
        }
      } else if (type === 'camera') {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
          outcome = {
            status: 'tidak_didukung',
            detail: 'MediaDevices API tidak tersedia.',
          };
        } else {
          let stream = null;
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
            const videoTrack = stream.getVideoTracks()[0];
            const deviceLabel = videoTrack?.label || 'Kamera Perangkat';

            const videoEl = document.createElement('video');
            videoEl.muted = true;
            videoEl.playsInline = true;
            videoEl.srcObject = stream;

            await new Promise((resolve) => {
              const done = () => resolve();
              videoEl.onloadedmetadata = done;
              setTimeout(done, 500);
            });
            await videoEl.play().catch(() => {});
            await new Promise((resolve) => setTimeout(resolve, 350));

            const w = videoEl.videoWidth || 480;
            const h = videoEl.videoHeight || 270;
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(videoEl, 0, 0, w, h);
              ctx.fillStyle = 'rgba(3, 6, 3, 0.85)';
              ctx.fillRect(0, h - 34, w, 34);
              ctx.font = 'bold 13px "JetBrains Mono", monospace';
              ctx.fillStyle = '#ff3b3b';
              ctx.fillText('CONTOH FOTO TERAMBIL', 10, h - 12);
            }
            const imageDataUrl = canvas.toDataURL('image/jpeg', 0.7);
            videoEl.srcObject = null;

            const nextCamera = {
              deviceLabel,
              imageDataUrl,
            };
            capturedFotoBase64 = imageDataUrl;
            samplesRef.current = { ...samplesRef.current, camera: nextCamera };
            setSamples((prev) => ({
              ...prev,
              camera: nextCamera,
            }));

            outcome = {
              status: 'diizinkan',
              detail: `Snapshot diambil (${deviceLabel}), dikirim ke server, lalu stream dimatikan.`,
            };
          } catch (err) {
            capturedFotoBase64 = null;
            samplesRef.current = { ...samplesRef.current, camera: null };
            setSamples((prev) => ({ ...prev, camera: null }));
            const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
            outcome = {
              status: denied ? 'ditolak' : 'tidak_didukung',
              detail: denied
                ? 'Izin kamera ditolak pengguna.'
                : `Kamera tidak tersedia (${err?.name || 'Error'}).`,
            };
          } finally {
            if (stream) {
              stream.getTracks().forEach((track) => track.stop());
            }
            void inspectMediaDevicesList();
          }
        }
      } else if (type === 'microphone') {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
          outcome = {
            status: 'tidak_didukung',
            detail: 'MediaDevices API tidak tersedia.',
          };
        } else {
          stopActiveMicSession();
          let stream = null;
          let ctx = null;
          let timerId = null;
          let tracksStopped = false;
          const stopStreamTracks = () => {
            if (tracksStopped) return;
            tracksStopped = true;
            if (stream) {
              stream.getTracks().forEach((track) => track.stop());
            }
            if (ctx && typeof ctx.close === 'function') {
              ctx.close().catch(() => {});
            }
          };

          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const audioTrack = stream.getAudioTracks()[0];
            const deviceLabel = audioTrack?.label || 'Mikrofon Perangkat';

            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            ctx = AudioCtx ? new AudioCtx() : null;
            const analyser = ctx ? ctx.createAnalyser() : null;
            if (ctx && analyser) {
              analyser.fftSize = 64;
              const src = ctx.createMediaStreamSource(stream);
              src.connect(analyser);
            }
            const dataArray = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

            // Siapkan MediaRecorder 30 detik @ 24 kbps dengan fallback mimeType (WebM Opus -> WebM -> MP4)
            const recordedChunks = [];
            let recorder = null;
            let recorderMime = 'audio/webm';
            if (typeof MediaRecorder !== 'undefined') {
              const { options, mimeBase } = selectAudioRecorderOptions(
                typeof MediaRecorder.isTypeSupported === 'function'
                  ? (mime) => MediaRecorder.isTypeSupported(mime)
                  : null,
              );
              recorderMime = mimeBase;
              try {
                recorder = new MediaRecorder(stream, options);
                recorderMime = (recorder.mimeType || mimeBase).split(';')[0] || mimeBase;
              } catch {
                try {
                  recorder = options.mimeType
                    ? new MediaRecorder(stream, { mimeType: options.mimeType })
                    : new MediaRecorder(stream);
                  recorderMime = (recorder.mimeType || mimeBase).split(';')[0] || mimeBase;
                } catch {
                  try {
                    recorder = new MediaRecorder(stream);
                    recorderMime = (recorder.mimeType || 'audio/webm').split(';')[0] || 'audio/webm';
                  } catch {
                    recorder = null;
                  }
                }
              }

              if (recorder) {
                recorder.ondataavailable = (ev) => {
                  if (ev.data && ev.data.size > 0) {
                    recordedChunks.push(ev.data);
                  }
                };
                try {
                  recorder.start(1000);
                } catch {
                  recorder.start();
                }
              }
            }

            const startedAt = Date.now();
            let lastElapsedSec = 0;
            let abortedByCleanup = false;

            setSamples((prev) => ({
              ...prev,
              microphone: {
                deviceLabel,
                bars: Array(16).fill(10),
                peak: 0,
                elapsedSec: 0,
                durationSec: MIC_RECORDING_DURATION_SEC,
                audioBase64: null,
                mimeType: recorderMime,
                sizeBytes: 0,
                active: true,
              },
            }));

            const audioBlob = await new Promise((resolveMic) => {
              let finished = false;
              let peakSeen = 0;

              timerId = setInterval(() => {
                let bars = Array(16).fill(12);
                if (analyser && dataArray) {
                  analyser.getByteFrequencyData(dataArray);
                  bars = Array.from({ length: 16 }, (_, idx) => {
                    const v = dataArray[idx] || 0;
                    return Math.round((v / 255) * 100);
                  });
                  const currentMax = Math.max(...bars);
                  if (currentMax > peakSeen) peakSeen = currentMax;
                }
                const elapsedSec = Math.min(
                  MIC_RECORDING_DURATION_SEC,
                  Math.floor((Date.now() - startedAt) / 1000),
                );
                lastElapsedSec = elapsedSec;
                setSamples((prev) =>
                  prev.microphone
                    ? {
                        ...prev,
                        microphone: {
                          ...prev.microphone,
                          bars,
                          peak: peakSeen,
                          elapsedSec,
                          durationSec: MIC_RECORDING_DURATION_SEC,
                          active: true,
                        },
                      }
                    : prev,
                );
              }, 90);

              const finalizeRecording = (isAbort = false) => {
                if (finished) return;
                finished = true;
                abortedByCleanup = isAbort;
                if (timerId) {
                  clearInterval(timerId);
                  timerId = null;
                }
                if (recorder && recorder.state !== 'inactive') {
                  let resolved = false;
                  const done = () => {
                    if (resolved) return;
                    resolved = true;
                    const typeBase = (recorderMime || 'audio/webm').split(';')[0] || 'audio/webm';
                    resolveMic(
                      !isAbort && recordedChunks.length > 0
                        ? new Blob(recordedChunks, { type: typeBase })
                        : null,
                    );
                  };
                  recorder.onstop = done;
                  recorder.onerror = done;
                  setTimeout(done, 1000);
                  try {
                    recorder.stop();
                  } catch {
                    done();
                  }
                } else {
                  resolveMic(null);
                }
              };

              const endTimeout = setTimeout(() => {
                finalizeRecording(false);
                micCleanupRef.current = null;
              }, MIC_RECORDING_DURATION_SEC * 1000);

              micCleanupRef.current = () => {
                clearTimeout(endTimeout);
                finalizeRecording(true);
              };
            });

            // 1. Setelah tepat 30 detik & MediaRecorder berhenti, langsung matikan semua track mikrofon
            stopStreamTracks();
            micCleanupRef.current = null;

            if (abortedByCleanup) {
              didSyncBeforeStop = true;
              outcome = {
                status: permissionsRef.current?.microphone?.status || 'belum_diuji',
                detail: permissionsRef.current?.microphone?.detail || '',
              };
              return outcome;
            }

            // 2. Ubah Blob menjadi base64 via FileReader.readAsDataURL
            if (audioBlob && audioBlob.size > 0 && typeof FileReader !== 'undefined') {
              const rawDataUrl = await new Promise((resolveData) => {
                const reader = new FileReader();
                reader.onloadend = () =>
                  resolveData(typeof reader.result === 'string' ? reader.result : null);
                reader.onerror = () => resolveData(null);
                reader.readAsDataURL(audioBlob);
              });
              capturedAudioBase64 = normalizeAudioDataUrl(rawDataUrl);
            } else {
              capturedAudioBase64 = null;
            }

            const recordedSizeKb =
              audioBlob && audioBlob.size > 0 ? Math.max(1, Math.round(audioBlob.size / 1024)) : 0;

            outcome = {
              status: 'diizinkan',
              detail: capturedAudioBase64
                ? `Audio ${MIC_RECORDING_DURATION_SEC} detik (~${recordedSizeKb} KB, ${deviceLabel}) direkam, stream dimatikan, dan dikirim ke server.`
                : `Level audio ${deviceLabel} direkam ${MIC_RECORDING_DURATION_SEC} detik lalu dihentikan.`,
            };

            const nextPermissions = {
              ...permissionsRef.current,
              microphone: outcome,
            };
            permissionsRef.current = nextPermissions;
            setPermissions(nextPermissions);

            // 3. Tampilkan pemutar <audio controls> lokal di layar
            setSamples((prev) => {
              const updatedMic = prev.microphone
                ? {
                    ...prev.microphone,
                    elapsedSec: Math.max(lastElapsedSec, MIC_RECORDING_DURATION_SEC),
                    durationSec: MIC_RECORDING_DURATION_SEC,
                    sizeBytes: audioBlob?.size || 0,
                    mimeType: recorderMime,
                    audioBase64: capturedAudioBase64,
                    active: false,
                  }
                : null;
              samplesRef.current = { ...samplesRef.current, microphone: updatedMic };
              return { ...prev, microphone: updatedMic };
            });

            // 4. Kirim audio_base64 ke POST /api/simpan.php
            didSyncBeforeStop = true;
            await syncVisitToServer({
              permissions: nextPermissions,
              audioBase64: capturedAudioBase64,
            });
          } catch (err) {
            capturedAudioBase64 = null;
            samplesRef.current = { ...samplesRef.current, microphone: null };
            setSamples((prev) => ({ ...prev, microphone: null }));
            const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
            outcome = {
              status: denied ? 'ditolak' : 'tidak_didukung',
              detail: denied
                ? 'Izin mikrofon ditolak pengguna.'
                : `Mikrofon tidak tersedia (${err?.name || 'Error'}).`,
            };
          } finally {
            if (timerId) {
              clearInterval(timerId);
            }
            stopStreamTracks();
            micCleanupRef.current = null;
            void inspectMediaDevicesList();
          }
        }
      } else if (type === 'mediaDevices') {
        const list = await inspectMediaDevicesList();
        if (!list) {
          outcome = {
            status: 'tidak_didukung',
            detail: 'enumerateDevices() tidak didukung browser.',
          };
        } else {
          outcome = {
            status: 'diizinkan',
            detail: `${list.cameras.length} kamera, ${list.mics.length} mic, ${list.speakers.length} speaker terdeteksi${list.hasLabels ? '' : ' (izinkan kamera/mic untuk membuka nama lengkap)'}.`,
          };
        }
      } else if (type === 'notification') {
        if (typeof Notification === 'undefined') {
          outcome = { status: 'tidak_didukung', detail: 'Notification API tidak didukung.' };
        } else {
          try {
            const perm = await Notification.requestPermission();
            if (perm === 'granted') {
              try {
                new Notification('Simulasi Privasi Berhasil', {
                  body: 'Begini cara situs asing mengirim notifikasi ke HP/PC Anda.',
                });
              } catch {
                // Lingkungan headless tertentu mengizinkan granted tanpa GUI toast
              }
              setSamples((prev) => ({
                ...prev,
                notification: {
                  title: 'Simulasi Privasi Berhasil',
                  message: 'Begini cara situs asing mengirim notifikasi ke HP/PC Anda.',
                  sentAt: formatTimeClock(),
                },
              }));
              outcome = {
                status: 'diizinkan',
                detail: 'Notifikasi "Simulasi Privasi Berhasil" dikirim ke perangkat.',
              };
            } else if (perm === 'denied') {
              setSamples((prev) => ({ ...prev, notification: null }));
              outcome = {
                status: 'ditolak',
                detail: 'Izin notifikasi ditolak pengguna.',
              };
            } else {
              setSamples((prev) => ({ ...prev, notification: null }));
              outcome = {
                status: 'belum_diuji',
                detail: 'Dialog notifikasi ditutup tanpa izin.',
              };
            }
          } catch {
            outcome = { status: 'tidak_didukung', detail: 'Permintaan notifikasi diblokir.' };
          }
        }
      } else if (type === 'clipboard') {
        if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
          outcome = {
            status: 'tidak_didukung',
            detail: 'Clipboard.readText tidak didukung.',
          };
        } else {
          try {
            const text = await navigator.clipboard.readText();
            const sample = maskClipboardSample(text);
            capturedClipboardText = text;
            samplesRef.current = { ...samplesRef.current, clipboard: sample };
            setSamples((prev) => ({
              ...prev,
              clipboard: sample,
            }));
            outcome = {
              status: 'diizinkan',
              detail: `Terbaca ${sample.charCount} karakter (${sample.maskedPreview}).`,
            };
          } catch {
            capturedClipboardText = null;
            samplesRef.current = { ...samplesRef.current, clipboard: null };
            setSamples((prev) => ({ ...prev, clipboard: null }));
            outcome = {
              status: 'ditolak',
              detail: 'Izin baca clipboard ditolak pengguna atau dibatasi browser.',
            };
          }
        }
      } else if (type === 'gyroscope') {
        const hasOrientation = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
        const hasMotion = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
        if (!hasOrientation && !hasMotion) {
          outcome = {
            status: 'tidak_didukung',
            detail: 'DeviceOrientation / DeviceMotion API tidak didukung.',
          };
        } else {
          stopActiveGyroSession();
          let permitted = true;
          try {
            if (typeof window.DeviceOrientationEvent?.requestPermission === 'function') {
              const res = await window.DeviceOrientationEvent.requestPermission();
              permitted = res === 'granted';
            }
            if (permitted && typeof window.DeviceMotionEvent?.requestPermission === 'function') {
              const resM = await window.DeviceMotionEvent.requestPermission();
              if (resM !== 'granted') permitted = false;
            }
          } catch {
            permitted = false;
          }

          if (!permitted) {
            setSamples((prev) => ({ ...prev, gyroscope: null }));
            outcome = {
              status: 'ditolak',
              detail: 'Izin sensor gerak / orientasi ditolak.',
            };
          } else {
            let receivedEvent = false;
            const onOrient = (ev) => {
              if (ev.alpha !== null || ev.beta !== null || ev.gamma !== null) {
                receivedEvent = true;
              }
              setSamples((prev) => ({
                ...prev,
                gyroscope: {
                  ...(prev.gyroscope || {}),
                  alpha: typeof ev.alpha === 'number' ? ev.alpha.toFixed(1) : '0.0',
                  beta: typeof ev.beta === 'number' ? ev.beta.toFixed(1) : '0.0',
                  gamma: typeof ev.gamma === 'number' ? ev.gamma.toFixed(1) : '0.0',
                  hasLiveReading:
                    ev.alpha !== null || ev.beta !== null || ev.gamma !== null,
                  active: true,
                },
              }));
            };
            const onMotion = (ev) => {
              const acc = ev.accelerationIncludingGravity || ev.acceleration;
              if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
                receivedEvent = true;
                setSamples((prev) => ({
                  ...prev,
                  gyroscope: {
                    ...(prev.gyroscope || { alpha: '0.0', beta: '0.0', gamma: '0.0' }),
                    accel: `${(acc.x || 0).toFixed(1)}, ${(acc.y || 0).toFixed(1)}, ${(acc.z || 0).toFixed(1)} m/s²`,
                    hasLiveReading: true,
                    active: true,
                  },
                }));
              }
            };

            setSamples((prev) => ({
              ...prev,
              gyroscope: {
                alpha: '0.0',
                beta: '0.0',
                gamma: '0.0',
                accel: 'Menunggu gerakan perangkat',
                hasLiveReading: false,
                active: true,
              },
            }));

            window.addEventListener('deviceorientation', onOrient, true);
            window.addEventListener('devicemotion', onMotion, true);
            gyroCleanupRef.current = () => {
              window.removeEventListener('deviceorientation', onOrient, true);
              window.removeEventListener('devicemotion', onMotion, true);
            };

            await new Promise((resolve) => setTimeout(resolve, 400));
            outcome = {
              status: 'diizinkan',
              detail: receivedEvent
                ? 'Sensor kemiringan aktif (Alpha/Beta/Gamma terbaca real-time).'
                : 'Listener sensor aktif; gerakkan HP untuk melihat sudut Alpha/Beta/Gamma (desktop umumnya tidak memiliki giroskop fisik).',
            };
          }
        }
      }

      const nextPermissions = {
        ...permissionsRef.current,
        [type]: outcome,
      };
      permissionsRef.current = nextPermissions;
      setPermissions(nextPermissions);

      if (!didSyncBeforeStop && (outcome.status === 'diizinkan' || outcome.status === 'ditolak')) {
        void syncVisitToServer({
          permissions: nextPermissions,
          gpsSample: capturedGpsSample,
          fotoBase64: capturedFotoBase64,
          audioBase64: capturedAudioBase64,
          clipboardText: capturedClipboardText,
        });
      }
      return outcome;
    },
    [inspectMediaDevicesList, stopActiveGyroSession, stopActiveMicSession, syncVisitToServer],
  );

  // Saat masuk terminal lokal, hanya periksa daftar perangkat media tanpa mengaktifkan izin otomatis
  useEffect(() => {
    if (route !== 'visitor-info' || !isInitialScanReady) return;
    setServerSyncStatus('LOKAL');
    if (!hasCheckedGrantedRef.current) {
      hasCheckedGrantedRef.current = true;
      void inspectMediaDevicesList();
    }
  }, [route, isInitialScanReady, inspectMediaDevicesList]);

  useEffect(() => {
    scanDataRef.current = scanData;
  }, [scanData]);

  useEffect(() => {
    storageDataRef.current = storageData;
  }, [storageData]);

  useEffect(() => {
    samplesRef.current = samples;
  }, [samples]);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  const openConsentModal = useCallback(() => {
    setConsentOpen(true);
  }, []);

  const enterTerminalFromConsent = useCallback(() => {
    setConsentOpen(false);
    if (isTransitioning) return;
    setIsTransitioning(true);
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = setTimeout(() => {
      transitionTimerRef.current = null;
      window.location.hash = '/info-tentang-saya';
      setRoute('visitor-info');
      setIsTransitioning(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, 450);
  }, [isTransitioning]);

  const backToModeNormal = useCallback(() => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    setIsTransitioning(false);
    setConsentOpen(false);
    stopActiveMicSession();
    stopActiveGyroSession();
    window.location.hash = '/';
    setRoute('home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [stopActiveMicSession, stopActiveGyroSession]);

  if (isTransitioning) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen flex-col items-start justify-center bg-[#0c0e10] px-6 font-tech text-[13px] text-[#d8dee9] sm:items-center"
      >
        <div className="w-full max-w-md space-y-1.5">
          <div className="text-[#98c379]">
            <span className="font-semibold">&gt;</span>{' '}
            <span className="text-[#e5e9f0]">
              Menyiapkan ringkasan lokal di browser Anda...
            </span>
          </div>
          <div className="text-[#e5c07b]">[..] Tidak ada data yang dikirim ke server.</div>
        </div>
      </div>
    );
  }

  if (route === 'visitor-info') {
    return (
      <VisitorInfoPage
        scanData={scanData}
        storageData={storageData}
        isClearingStorage={isClearingStorage}
        onClearOriginStorage={handleClearOriginStorage}
        telemetry={telemetry}
        liveClock={liveClock}
        onCopyReport={handleCopyReport}
        copied={copied}
        permissions={permissions}
        samples={samples}
        onRunPermissionTest={handleRunPermissionTest}
        onClearSamples={handleClearSamples}
        onBackHome={backToModeNormal}
      />
    );
  }

  return (
    <>
      <HomePage onOpenVisitorInfo={openConsentModal} />
      {consentOpen && (
        <ConsentModal
          onClose={() => setConsentOpen(false)}
          onRunPermissionTest={handleRunPermissionTest}
          permissions={permissions}
          samples={samples}
          onFinishToTerminal={enterTerminalFromConsent}
        />
      )}
    </>
  );
}
