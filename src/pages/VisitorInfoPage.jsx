import React, { useEffect, useRef, useState } from 'react';
import { simpanLogPrivasi } from '../lib/supabase';
import {
  Activity,
  ArrowLeft,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Clipboard,
  Clock,
  Copy,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  Laptop,
  Loader2,
  MapPin,
  Mic,
  ShieldCheck,
  Smartphone,
  Speaker,
  Trash2,
} from 'lucide-react';
import { formatCompactJson, isSafeHttpsUrl } from '../utils/analytics';

const PERMISSION_META = [
  { key: 'gps', name: 'Lokasi GPS', icon: MapPin, accent: 'sky' },
  { key: 'camera', name: 'Kamera', icon: Camera, accent: 'amber' },
  { key: 'microphone', name: 'Rekam Suara 30 Detik', icon: Mic, accent: 'violet' },
  { key: 'mediaDevices', name: 'Daftar Perangkat', icon: Speaker, accent: 'emerald' },
  { key: 'clipboard', name: 'Isi Clipboard', icon: Clipboard, accent: 'amber' },
  { key: 'notification', name: 'Notifikasi', icon: Bell, accent: 'sky' },
  { key: 'gyroscope', name: 'Sensor Miring HP', icon: Smartphone, accent: 'violet' },
];

const ACCENT_BOX = {
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  sky: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  violet: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
};

function SectionHeader({ icon: Icon, accent = 'sky', title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${ACCENT_BOX[accent] || ACCENT_BOX.sky}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold tracking-tight text-slate-100 sm:text-sm">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-[11px] leading-snug text-slate-400 sm:text-xs">{subtitle}</p>
          )}
        </div>
      </div>
      {action}
    </div>
  );
}

function StatusChip({ done, label, sublabel }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
        done
          ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
          : 'border-amber-500/25 bg-amber-500/10 text-amber-300'
      }`}
    >
      {done ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
      ) : (
        <Loader2 className="h-3 w-3 shrink-0 animate-spin text-amber-400" aria-hidden="true" />
      )}
      <span className="whitespace-nowrap">{label}</span>
      {sublabel && (
        <span className="font-tech text-[10px] text-emerald-200/80">· {sublabel}</span>
      )}
    </span>
  );
}

function SpecRow({ label, value, tone = 'default' }) {
  const valColor =
    tone === 'emerald'
      ? 'text-emerald-400'
      : tone === 'sky'
        ? 'text-sky-300'
        : tone === 'amber'
          ? 'text-amber-300'
          : tone === 'muted'
            ? 'text-slate-400'
            : 'text-slate-100';

  return (
    <div className="flex items-start justify-between gap-4 px-4 py-2.5 sm:px-5">
      <dt className="shrink-0 text-[12px] text-slate-400 sm:text-[13px]">{label}</dt>
      <dd
        className={`min-w-0 max-w-[62%] text-right font-tech text-[12px] leading-snug [overflow-wrap:anywhere] sm:text-[12.5px] ${valColor}`}
      >
        {value || '-'}
      </dd>
    </div>
  );
}

function MetricTile({ label, value, tone = 'default' }) {
  const valColor =
    tone === 'emerald'
      ? 'text-emerald-400'
      : tone === 'rose'
        ? 'text-rose-400'
        : 'text-slate-100';
  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`mt-0.5 font-tech text-[13px] font-medium ${valColor}`}>{value}</div>
    </div>
  );
}

function cleanLoadingText(value) {
  if (!value) return '-';
  return String(value).replace(/Memindai\.\.\./g, 'Memeriksa...');
}

function formatOnlineLabel(status) {
  const upper = String(status || '').toUpperCase();
  if (upper.includes('OFFLINE')) return 'Offline';
  return 'Online';
}

function formatThemeLabel(value) {
  if (!value) return '-';
  const lower = String(value).toLowerCase();
  if (lower.includes('dark')) return 'Mode Gelap';
  if (lower.includes('light')) return 'Mode Terang';
  return cleanLoadingText(value);
}

function formatReferrerLabel(value) {
  if (!value) return '-';
  const str = String(value);
  if (str.toLowerCase().includes('direct') || str.toLowerCase().includes('langsung')) {
    return 'Langsung membuka alamat web';
  }
  return str;
}

export default function VisitorInfoPage({
  scanData,
  storageData,
  isClearingStorage,
  onClearOriginStorage,
  telemetry,
  liveClock,
  onCopyReport,
  copied,
  permissions,
  samples,
  onRunPermissionTest,
  onClearSamples,
  onBackHome,
}) {
  const { network, hardware, display, fingerprint, extended } = scanData;
  const [testingKey, setTestingKey] = useState(null);
  const [deleteCode, setDeleteCode] = useState(null);
  const [supabaseStatus, setSupabaseStatus] = useState('idle');
  const hasSavedRef = useRef(false);

  useEffect(() => {
    const ipReady = scanData?.network?.ip && scanData.network.ip !== 'Memindai...';
    if (!hasSavedRef.current && ipReady) {
      hasSavedRef.current = true;
      setSupabaseStatus('saving');
      simpanLogPrivasi({ scanData, samples })
        .then((codeRes) => {
          if (codeRes) {
            setDeleteCode(codeRes);
            setSupabaseStatus('saved');
          } else {
            setSupabaseStatus('unavailable');
          }
        })
        .catch(() => {
          setSupabaseStatus('unavailable');
        });
    }
  }, [scanData?.network?.ip, samples]);

  const [showFullClipboard, setShowFullClipboard] = useState(false);

  const handleTest = async (key) => {
    setTestingKey(key);
    if (key === 'clipboard') {
      setShowFullClipboard(false);
    }
    try {
      await onRunPermissionTest(key);
    } finally {
      setTestingKey(null);
    }
  };

  const handleClear = () => {
    setShowFullClipboard(false);
    onClearSamples();
  };

  const hasAnyPreview =
    Object.values(permissions).some((item) => item.status !== 'belum_diuji') ||
    Boolean(
      samples.gps ||
        samples.camera ||
        samples.microphone ||
        samples.notification ||
        samples.clipboard ||
        samples.gyroscope,
    );

  const locationWithIsp = [
    [network?.city, network?.country].filter(Boolean).join(', ') || '-',
    network?.isp && network.isp !== 'Memindai...' ? `(${network.isp})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const networkCompact =
    [
      network?.connectionType && network.connectionType !== 'Tidak diketahui'
        ? network.connectionType
        : null,
      network?.downlink && network.downlink !== '-' ? network.downlink : null,
      network?.rtt && network.rtt !== '-' ? `Respon ${network.rtt}` : null,
    ]
      .filter(Boolean)
      .join(' / ') || '-';

  const cookiesInfo = storageData?.cookies || { raw: '', visitorId: '-', lastVisit: '-' };
  const lsInfo = storageData?.localStorage || { available: true, count: 0, entries: [] };
  const ssInfo = storageData?.sessionStorage || { available: true, count: 0, entries: [] };
  const idbInfo = storageData?.indexedDb || {
    supported: true,
    dbName: 'yj_privacy_demo',
    storeName: 'visit_logs',
    totalRecords: 0,
    lastRecord: null,
  };

  const safeGoogleMapsUrl = samples.gps ? isSafeHttpsUrl(samples.gps.googleMapsUrl) : '';
  const safeOsmEmbedUrl = samples.gps ? isSafeHttpsUrl(samples.gps.osmEmbedUrl) : '';

  const isNetReady = Boolean(network?.ip && network.ip !== 'Memindai...');
  const isHardwareReady = Boolean(hardware?.platform && hardware.platform !== 'Memindai...');
  const isStorageReady = Boolean(
    storageData?.cookies?.visitorId && storageData.cookies.visitorId !== '-',
  );
  const allScanReady = isNetReady && isHardwareReady && isStorageReady;
  const hasLocalCaptures = Boolean(
    samples.gps || samples.camera || samples.microphone || samples.clipboard,
  );

  const canvasId = cleanLoadingText(fingerprint?.canvasHash);
  const audioId = cleanLoadingText(extended?.audioContextHash || fingerprint?.audioHash);
  const combinedDeviceId =
    canvasId === 'Memeriksa...' && audioId === 'Memeriksa...'
      ? 'Memeriksa...'
      : `${canvasId} / ${audioId}`;

  return (
    <div className="min-h-screen bg-[#0B0F14] font-sans text-slate-200 antialiased">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B0F14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/85" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/85" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/85" />
            </span>
            <span className="truncate text-[13px] font-medium text-slate-200 sm:text-sm">
              yudhajakharia — data perangkat
            </span>
          </div>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 hover:text-white active:scale-[0.98]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-5 pb-10 sm:space-y-6 sm:px-6 sm:py-6">
        {/* 1. Kartu Status Pemindaian */}
        <section
          className="term-reveal rounded-2xl border border-slate-800 bg-[#111827] p-4 shadow-sm sm:p-5"
          style={{ animationDelay: '0ms' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 ${
                    allScanReady ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    allScanReady ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              </span>
              <h1 className="text-sm font-semibold text-slate-100 sm:text-[15px]">
                {allScanReady ? 'Pemindaian Selesai' : 'Memindai Perangkat...'}
              </h1>
            </div>

            <div className="inline-flex items-center gap-1.5 font-tech text-[11px] text-slate-400 sm:text-xs">
              <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>{liveClock}</span>
              <span className="text-slate-600">·</span>
              <span>aktif {telemetry.elapsedSec} dtk</span>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            <StatusChip done={isNetReady} label="Lokasi & Jaringan" />
            <StatusChip done={isHardwareReady} label="Spesifikasi Perangkat" />
            <StatusChip done={isStorageReady} label="Jejak Browser" />
            {supabaseStatus === 'unavailable' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="whitespace-nowrap">Log Supabase · Lokal</span>
              </span>
            ) : (
              <StatusChip
                done={supabaseStatus === 'saved'}
                label="Log Supabase"
                sublabel={deleteCode || undefined}
              />
            )}
          </div>
        </section>

        {/* 2. Hasil Uji Izin Lokal (3 Kartu Terpisah) */}
        <section
          className="term-reveal space-y-3"
          style={{ animationDelay: '90ms' }}
        >
          <SectionHeader
            icon={ShieldCheck}
            accent="emerald"
            title="Hasil Uji Izin Lokal"
            subtitle="Hanya tampil sementara di perangkat Anda"
          />

          {!hasLocalCaptures ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-[#111827]/70 px-4 py-5 text-center">
              <p className="text-xs leading-relaxed text-slate-400 sm:text-[13px]">
                Belum ada izin pribadi yang diaktifkan. Anda dapat mencobanya satu per satu di
                bagian <span className="font-medium text-slate-200">Uji Akses Pribadi</span> di
                bawah.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* a. Kartu Lokasi GPS */}
              {samples.gps && (
                <article className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111827]">
                  <div className="flex flex-wrap items-center gap-3 p-4">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
                      <MapPin className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-slate-100">Lokasi GPS</div>
                      <div className="mt-0.5 font-tech text-[12px] text-sky-300 [overflow-wrap:anywhere]">
                        {samples.gps.lat.toFixed(5)}, {samples.gps.lng.toFixed(5)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Akurasi ±{samples.gps.accuracy} meter
                      </div>
                    </div>
                    {safeGoogleMapsUrl && (
                      <a
                        href={safeGoogleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/15 px-3.5 py-2 text-xs font-medium text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white active:scale-[0.98]"
                      >
                        <span>Buka Peta</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  {safeOsmEmbedUrl && (
                    <div className="border-t border-slate-800/80 bg-slate-950/60">
                      <iframe
                        title="Peta OpenStreetMap Lokasi Pengunjung"
                        src={safeOsmEmbedUrl}
                        className="h-36 w-full border-0"
                        loading="lazy"
                      />
                    </div>
                  )}
                </article>
              )}

              {/* b. Kartu Pratinjau Kamera */}
              {samples.camera && (
                <article className="flex items-center gap-3.5 rounded-2xl border border-slate-800 bg-[#111827] p-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 sm:h-20 sm:w-20">
                    <img
                      src={samples.camera.imageDataUrl}
                      alt="Pratinjau kamera lokal"
                      className="h-full w-full scale-x-[-1] object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Camera className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                      <h3 className="text-[13px] font-semibold text-slate-100">Pratinjau Kamera</h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      Foto ini hanya tersimpan sementara di memori browser Anda.
                    </p>
                  </div>
                </article>
              )}

              {/* c. Kartu Isi Clipboard */}
              {samples.clipboard && (
                <article className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
                    <Clipboard className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h3 className="text-[13px] font-semibold text-slate-100">Isi Clipboard</h3>
                      <span className="font-tech text-[11px] text-slate-400">
                        {samples.clipboard.charCount} karakter
                      </span>
                    </div>
                    <p className="mt-0.5 font-tech text-[12px] text-slate-300 [overflow-wrap:anywhere]">
                      {showFullClipboard && samples.clipboard.fullText
                        ? samples.clipboard.fullText
                        : samples.clipboard.maskedPreview}
                    </p>
                  </div>
                  {samples.clipboard.charCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowFullClipboard((prev) => !prev)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-200 active:scale-[0.98]"
                    >
                      {showFullClipboard ? (
                        <>
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                          <span>Tutup</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>Lihat</span>
                        </>
                      )}
                    </button>
                  )}
                </article>
              )}

              {/* Bonus: Kartu Sampel Suara jika direkam */}
              {samples.microphone && (
                <article className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#111827] p-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-400">
                      <Mic className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-[13px] font-semibold text-slate-100">Sampel Suara</h3>
                      <p className="text-[11px] text-slate-400">
                        {samples.microphone.active
                          ? `Sedang merekam ${samples.microphone.elapsedSec || 0}/${samples.microphone.durationSec || 30} detik`
                          : 'Tersimpan sementara di browser'}
                      </p>
                    </div>
                  </div>
                  {!samples.microphone.active && samples.microphone.audioBase64 && (
                    <audio
                      controls
                      preload="metadata"
                      src={samples.microphone.audioBase64}
                      className="h-9 w-full"
                      aria-label="Pemutar sampel suara lokal"
                    />
                  )}
                </article>
              )}
            </div>
          )}
        </section>

        {/* 3. Ringkasan Data Diri & Perangkat Anda */}
        <section
          className="term-reveal space-y-3"
          style={{ animationDelay: '160ms' }}
        >
          <SectionHeader
            icon={Laptop}
            accent="sky"
            title="Ringkasan Data Diri & Perangkat Anda"
            subtitle="Informasi dasar yang terbaca otomatis oleh browser"
          />

          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111827]">
            <dl className="divide-y divide-slate-800/80">
              <SpecRow
                label="Sistem HP / Laptop"
                value={cleanLoadingText(hardware?.platform)}
                tone="emerald"
              />
              <SpecRow
                label="Area Layar Aktif"
                value={`${display?.viewport || '-'} (${formatOnlineLabel(hardware?.onlineStatus)})`}
              />
              <SpecRow label="Ukuran Layar" value={display?.screenResolution} />
              <SpecRow
                label="Ketajaman Layar"
                value={`${display?.pixelRatio || '-'} (${display?.colorDepth || '-'}, ${display?.orientation || '-'})`}
              />
              <SpecRow label="Jumlah Prosesor" value={hardware?.cpuCores} />
              <SpecRow label="Perkiraan RAM" value={hardware?.deviceMemory} />
              <SpecRow
                label="Chip Grafis"
                value={cleanLoadingText(fingerprint?.gpuRenderer)}
                tone="sky"
              />
              <SpecRow
                label="Sisa Baterai"
                value={cleanLoadingText(extended?.batteryStatus || hardware?.battery)}
              />
              <SpecRow label="Kualitas Suara" value={cleanLoadingText(extended?.audioHardware)} />
              <SpecRow
                label="Zona Waktu"
                value={`${hardware?.timezone || '-'} (${hardware?.timezoneOffset || '-'})`}
              />
              <SpecRow
                label="Bahasa Browser"
                value={`${hardware?.primaryLanguage || '-'} [${hardware?.language || '-'}]`}
              />
              <SpecRow label="Mode Tampilan" value={formatThemeLabel(extended?.colorScheme)} />
              <SpecRow
                label="Pemblokir Iklan"
                value={cleanLoadingText(extended?.adBlocker)}
                tone={String(extended?.adBlocker || '').startsWith('Ya') ? 'amber' : 'default'}
              />
              <SpecRow
                label="Alamat IP Internet"
                value={cleanLoadingText(network?.ip)}
                tone="emerald"
              />
              <SpecRow label="Kota & Provider" value={cleanLoadingText(locationWithIsp)} />
              <SpecRow label="Kecepatan & Koneksi" value={networkCompact} />
              <SpecRow
                label="Deteksi VPN / Proxy"
                value={cleanLoadingText(network?.vpnEstimate)}
                tone={
                  String(network?.vpnEstimate || '').includes('Terindikasi') ? 'amber' : 'default'
                }
              />
              <SpecRow
                label="Datang dari Link"
                value={formatReferrerLabel(network?.referrer)}
                tone="muted"
              />
              <SpecRow label="Selisih Jam HP" value={cleanLoadingText(network?.clockSkew)} />
              <SpecRow label="ID Unik Perangkat" value={combinedDeviceId} tone="amber" />
              <SpecRow
                label="Info Browser"
                value={cleanLoadingText(hardware?.userAgent)}
                tone="muted"
              />
            </dl>
          </div>
        </section>

        {/* 4. Jejak yang Disimpan di Browser Anda */}
        <section
          className="term-reveal space-y-3"
          style={{ animationDelay: '220ms' }}
        >
          <SectionHeader
            icon={Database}
            accent="violet"
            title="Jejak yang Disimpan di Browser Anda"
            subtitle="Catatan kecil yang bisa ditanam situs tanpa pop-up izin"
            action={
              <button
                type="button"
                onClick={onClearOriginStorage}
                disabled={isClearingStorage}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isClearingStorage ? 'Menghapus...' : 'Hapus Jejak Browser'}</span>
              </button>
            }
          />

          <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800 bg-[#111827]">
            {/* Cookies */}
            <div className="space-y-1.5 px-4 py-3.5 sm:px-5">
              <div className="text-xs font-semibold text-violet-300">
                Cookies (Penanda Pengunjung)
              </div>
              <div className="space-y-1 text-[12px]">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-400">ID Pengunjung</span>
                  <span className="font-tech text-emerald-400 [overflow-wrap:anywhere]">
                    {cookiesInfo.visitorId}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-400">Kunjungan Terakhir</span>
                  <span className="text-right font-tech text-slate-200 [overflow-wrap:anywhere]">
                    {cookiesInfo.lastVisit}
                  </span>
                </div>
                {cookiesInfo.raw && (
                  <p className="pt-0.5 font-tech text-[11px] text-slate-500 [overflow-wrap:anywhere]">
                    {cleanLoadingText(cookiesInfo.raw)}
                  </p>
                )}
              </div>
            </div>

            {/* LocalStorage */}
            <div className="space-y-1.5 px-4 py-3.5 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-violet-300">Penyimpanan Lokal</span>
                <span className="font-tech text-[11px] text-slate-400">
                  {lsInfo.available ? `${lsInfo.count} data` : 'diblokir'}
                </span>
              </div>
              {!lsInfo.available ? (
                <p className="text-xs text-rose-400">Diblokir oleh pengaturan browser</p>
              ) : lsInfo.entries.length === 0 ? (
                <p className="text-xs text-slate-500">Kosong</p>
              ) : (
                <div className="space-y-1 text-[12px]">
                  {lsInfo.entries.map((entry) => (
                    <div key={entry.key} className="flex items-start justify-between gap-3">
                      <span className="shrink-0 text-slate-400">{entry.key}</span>
                      <span className="text-right font-tech text-slate-200 [overflow-wrap:anywhere]">
                        {entry.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SessionStorage */}
            <div className="space-y-1.5 px-4 py-3.5 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-violet-300">Penyimpanan Sesi Tab</span>
                <span className="font-tech text-[11px] text-slate-400">
                  {ssInfo.available ? `${ssInfo.count} data` : 'diblokir'}
                </span>
              </div>
              {!ssInfo.available ? (
                <p className="text-xs text-rose-400">Diblokir oleh pengaturan browser</p>
              ) : ssInfo.entries.length === 0 ? (
                <p className="text-xs text-slate-500">Kosong</p>
              ) : (
                <div className="space-y-1 text-[12px]">
                  {ssInfo.entries.map((entry) => (
                    <div key={entry.key} className="flex items-start justify-between gap-3">
                      <span className="shrink-0 text-slate-400">{entry.key}</span>
                      <span className="text-right font-tech text-slate-200 [overflow-wrap:anywhere]">
                        {entry.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* IndexedDB */}
            <div className="space-y-1.5 px-4 py-3.5 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Database Browser (IndexedDB)</span>
                </span>
                <span className="font-tech text-[11px] text-slate-400">
                  {idbInfo.supported ? `${idbInfo.totalRecords} catatan` : 'tidak didukung'}
                </span>
              </div>
              <p
                className={`rounded-lg bg-slate-950/70 px-3 py-2 font-tech text-[11px] leading-relaxed [overflow-wrap:anywhere] ${
                  idbInfo.lastRecord ? 'text-emerald-300/90' : 'text-slate-500'
                }`}
              >
                {idbInfo.lastRecord ? formatCompactJson(idbInfo.lastRecord) : 'Belum ada catatan'}
              </p>
            </div>
          </div>
        </section>

        {/* 5. Aktivitas Anda Saat Ini */}
        <section
          className="term-reveal space-y-3"
          style={{ animationDelay: '280ms' }}
        >
          <SectionHeader
            icon={Activity}
            accent="emerald"
            title="Aktivitas Anda Saat Ini"
            subtitle="Interaksi langsung di halaman ini"
          />

          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-3.5 sm:p-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <MetricTile label="Posisi Sentuh" value={`(${telemetry.x}, ${telemetry.y})`} />
              <MetricTile label="Scroll" value={`${telemetry.scrollPct}%`} />
              <MetricTile label="Diam" value={`${telemetry.idleSec} dtk`} />
              <MetricTile
                label="Status Tab"
                value={telemetry.isTabVisible ? 'AKTIF' : `PINDAH (${telemetry.tabSwitches})`}
                tone={telemetry.isTabVisible ? 'emerald' : 'rose'}
              />
              <MetricTile label="Jumlah Klik" value={String(telemetry.clicks)} />
              <MetricTile label="Klik Kanan" value={String(telemetry.rightClicks)} />
              <MetricTile
                label="Salin / Tempel"
                value={String(telemetry.copyCount + telemetry.pasteCount)}
              />
              <MetricTile
                label="Koneksi"
                value={formatOnlineLabel(hardware?.onlineStatus)}
                tone={
                  formatOnlineLabel(hardware?.onlineStatus) === 'Online' ? 'emerald' : 'rose'
                }
              />
            </div>
          </div>
        </section>

        {/* 6. Uji Akses Pribadi (Butuh Izin Anda) */}
        <section
          className="term-reveal space-y-3"
          style={{ animationDelay: '340ms' }}
        >
          <SectionHeader
            icon={Globe}
            accent="amber"
            title="Uji Akses Pribadi"
            subtitle="Baru aktif jika Anda menekan Coba dan mengizinkan di browser"
          />

          <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800 bg-[#111827]">
            {PERMISSION_META.map((row) => {
              const Icon = row.icon;
              const perm = permissions[row.key] || { status: 'belum_diuji', detail: '' };
              const isBusy = testingKey === row.key;

              let badgeLabel = 'Belum Dicoba';
              let badgeClass = 'border-slate-700 bg-slate-800/80 text-slate-400';
              if (isBusy) {
                badgeLabel = 'Memproses...';
                badgeClass = 'border-amber-500/30 bg-amber-500/10 text-amber-300';
              } else if (perm.status === 'diizinkan') {
                badgeLabel = 'Diizinkan';
                badgeClass = 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
              } else if (perm.status === 'ditolak') {
                badgeLabel = 'Ditolak';
                badgeClass = 'border-rose-500/30 bg-rose-500/10 text-rose-300';
              } else if (perm.status === 'tidak_didukung') {
                badgeLabel = 'Tidak Didukung';
                badgeClass = 'border-amber-500/30 bg-amber-500/10 text-amber-300';
              }

              return (
                <div key={row.key} className="space-y-3 p-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${ACCENT_BOX[row.accent] || ACCENT_BOX.sky}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-semibold text-slate-100">{row.name}</span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>

                      <div className="mt-1 text-[12px] leading-relaxed text-slate-400 [overflow-wrap:anywhere]">
                        {row.key === 'gps' && samples.gps ? (
                          <span className="font-tech text-sky-300">
                            {samples.gps.lat.toFixed(5)}, {samples.gps.lng.toFixed(5)} (±
                            {samples.gps.accuracy} m)
                          </span>
                        ) : row.key === 'camera' && samples.camera ? (
                          <span className="text-emerald-300">
                            {samples.camera.deviceLabel &&
                            samples.camera.deviceLabel.length <= 32
                              ? `Foto diambil (${samples.camera.deviceLabel})`
                              : 'Foto diambil · kamera langsung dimatikan'}
                          </span>
                        ) : row.key === 'microphone' && samples.microphone ? (
                          (() => {
                            const dur = samples.microphone.durationSec || 30;
                            const el = Math.min(dur, samples.microphone.elapsedSec || 0);
                            const kb =
                              samples.microphone.sizeBytes > 0
                                ? Math.max(1, Math.round(samples.microphone.sizeBytes / 1024))
                                : 0;
                            return (
                              <span
                                className={
                                  samples.microphone.active ? 'text-amber-300' : 'text-emerald-300'
                                }
                              >
                                {samples.microphone.active
                                  ? `Merekam ${el}/${dur} detik · suara ${samples.microphone.peak}%`
                                  : `Selesai ${el}/${dur} detik${kb ? ` (~${kb} KB)` : ''} · puncak ${samples.microphone.peak}%`}
                              </span>
                            );
                          })()
                        ) : row.key === 'mediaDevices' && samples.mediaDevices ? (
                          <span className="text-slate-300">
                            {samples.mediaDevices.cameras.length} kamera ·{' '}
                            {samples.mediaDevices.mics.length} mikrofon ·{' '}
                            {samples.mediaDevices.speakers.length} speaker
                          </span>
                        ) : row.key === 'clipboard' && samples.clipboard ? (
                          <span className="font-tech text-slate-300">
                            {samples.clipboard.charCount} karakter ·{' '}
                            {showFullClipboard && samples.clipboard.fullText
                              ? samples.clipboard.fullText
                              : samples.clipboard.maskedPreview}
                          </span>
                        ) : row.key === 'notification' && samples.notification ? (
                          <span className="text-slate-300">
                            Terkirim ({samples.notification.sentAt}) &quot;
                            {samples.notification.title}&quot;
                          </span>
                        ) : row.key === 'gyroscope' && samples.gyroscope ? (
                          <span className="font-tech text-slate-300">
                            kiri-kanan {samples.gyroscope.gamma}° · depan-belakang{' '}
                            {samples.gyroscope.beta}° · putar {samples.gyroscope.alpha}°
                          </span>
                        ) : perm.detail && perm.status !== 'diizinkan' ? (
                          <span>{perm.detail}</span>
                        ) : (
                          <span>Ketuk Coba untuk menguji</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTest(row.key)}
                      disabled={Boolean(testingKey)}
                      className="shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-sky-500/15 hover:text-sky-200 active:scale-[0.98] disabled:opacity-40"
                    >
                      {isBusy ? 'Memuat...' : 'Coba'}
                    </button>
                  </div>

                  {/* Inline previews */}
                  {row.key === 'microphone' && samples.microphone && (() => {
                    const durationSec = samples.microphone.durationSec || 30;
                    const elapsedSec = Math.min(durationSec, samples.microphone.elapsedSec || 0);
                    const pct = Math.round((elapsedSec / durationSec) * 100);
                    return (
                      <div className="space-y-2 pl-12">
                        {samples.microphone.active && (
                          <div className="flex items-center gap-2 text-[11px] text-amber-300">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-amber-400 transition-all duration-200"
                                style={{ width: `${Math.max(2, pct)}%` }}
                              />
                            </div>
                            <span className="font-tech">
                              {elapsedSec}/{durationSec} dtk
                            </span>
                          </div>
                        )}
                        <div className="flex h-6 items-end gap-[2px] rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1">
                          {(samples.microphone.bars || []).map((val, idx) => (
                            <div
                              key={idx}
                              className="flex-1 rounded-sm transition-all duration-75"
                              style={{
                                height: `${Math.max(12, Math.min(100, val))}%`,
                                backgroundColor:
                                  val > 75 ? '#fb7185' : val > 45 ? '#fbbf24' : '#34d399',
                              }}
                            />
                          ))}
                        </div>
                        {!samples.microphone.active && samples.microphone.audioBase64 && (
                          <audio
                            controls
                            preload="metadata"
                            src={samples.microphone.audioBase64}
                            className="h-9 w-full"
                            aria-label="Pemutar rekaman suara lokal 30 detik"
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </section>

        {/* 7. Penutup, Tips Privasi & Pembersihan */}
        <section
          className="term-reveal rounded-2xl border border-slate-800 bg-[#111827] p-4 sm:p-5"
          style={{ animationDelay: '400ms' }}
        >
          <SectionHeader
            icon={ShieldCheck}
            accent="emerald"
            title="Privasi & Pembersihan Lokal"
            subtitle="Periksa dan cabut izin browser melalui Setelan Browser → Privasi & Keamanan."
          />

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleClear}
              disabled={!hasAnyPreview || Boolean(testingKey)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 hover:text-emerald-200 active:scale-[0.98] disabled:opacity-45"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus Semua Sampel Lokal</span>
            </button>

            <button
              type="button"
              onClick={onCopyReport}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 active:scale-[0.98]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-300">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin Ringkasan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700/80 bg-transparent px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </button>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Simulasi edukasi privasi — pratinjau foto, rekaman suara, dan isi clipboard hanya
            ditampilkan sementara di perangkat Anda.
          </p>
        </section>
      </main>
    </div>
  );
}
