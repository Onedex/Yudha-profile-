import React, { useEffect, useRef, useState } from 'react';
import { simpanLogPrivasi } from '../lib/supabase';
import { ExternalLink } from 'lucide-react';
import { formatCompactJson, isSafeHttpsUrl } from '../utils/analytics';

const PERMISSION_ROWS = [
  { key: 'gps', name: 'Lokasi GPS' },
  { key: 'camera', name: 'Kamera' },
  { key: 'microphone', name: 'Rekam Suara 30 Detik' },
  { key: 'mediaDevices', name: 'Daftar Perangkat' },
  { key: 'clipboard', name: 'Isi Clipboard' },
  { key: 'notification', name: 'Notifikasi' },
  { key: 'gyroscope', name: 'Sensor Miring HP' },
];

function SectionTitle({ title, children }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px] leading-relaxed sm:text-[13px]">
      <h2 className="font-semibold text-[#56b6c2]">{title}</h2>
      {children}
    </div>
  );
}

function InfoRow({ label, value, tone = 'default' }) {
  const valColor =
    tone === 'green'
      ? 'text-[#98c379]'
      : tone === 'cyan'
        ? 'text-[#56b6c2]'
        : tone === 'yellow'
          ? 'text-[#e5c07b]'
          : tone === 'red'
            ? 'text-[#e06c75]'
            : tone === 'muted'
              ? 'text-[#5c6370]'
              : 'text-[#e5e9f0]';

  return (
    <div className="grid grid-cols-[138px_minmax(0,1fr)] gap-x-2 py-[1px] leading-[1.45] sm:grid-cols-[182px_minmax(0,1fr)]">
      <dt className="shrink-0 text-[#e5c07b]">{label}</dt>
      <dd className={`flex min-w-0 items-start gap-1.5 [overflow-wrap:anywhere] ${valColor}`}>
        <span className="shrink-0 text-[#5c6370]">:</span>
        <span className="min-w-0">{value || '-'}</span>
      </dd>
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
  const hasSavedRef = useRef(false);

  useEffect(() => {
    const ipReady = scanData?.network?.ip && scanData.network.ip !== 'Memindai...';
    if (!hasSavedRef.current && ipReady) {
      hasSavedRef.current = true;
      simpanLogPrivasi({ scanData, samples }).then((codeRes) => {
        if (codeRes) setDeleteCode(codeRes);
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
    <div className="min-h-screen bg-[#0c0e10] font-tech text-[12px] leading-[1.5] text-[#d8dee9] sm:text-[13px]">
      {/* Header Window Terminal Linux [● ● ●] */}
      <header className="relative z-20 border-b border-[#23272e] bg-[#111418]">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="shrink-0 select-none text-[11px] tracking-[0.2em]" aria-hidden="true">
              <span className="text-[#e06c75]">●</span>{' '}
              <span className="text-[#e5c07b]">●</span>{' '}
              <span className="text-[#98c379]">●</span>
            </span>
            <span className="truncate text-[11px] text-[#8a919e] sm:text-xs">
              yudhajakharia — data perangkat
            </span>
          </div>

          <button
            type="button"
            onClick={onBackHome}
            className="shrink-0 cursor-pointer whitespace-nowrap px-1.5 py-0.5 text-[11px] text-[#56b6c2] transition-colors hover:bg-[#1e2228] hover:text-[#e5e9f0] sm:text-xs"
          >
            [&larr; Kembali]
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-3.5 py-5 sm:px-5 sm:py-6">
        {/* 1. Pembuka & Status Pemindaian */}
        <section className="space-y-1.5">
          <div
            className="term-reveal flex items-baseline gap-2 text-[12px] leading-relaxed sm:text-[13px]"
            style={{ animationDelay: '0ms' }}
          >
            <span className="shrink-0 select-none font-semibold text-[#98c379]">&gt;</span>
            <span className="font-medium text-[#e5e9f0]">
              Memindai informasi yang terbaca dari perangkat Anda...
            </span>
          </div>

          <div className="space-y-0.5 pl-0 text-[12px] sm:pl-3">
            <div className="term-reveal" style={{ animationDelay: '120ms' }}>
              <span className={isNetReady ? 'text-[#98c379]' : 'text-[#e5c07b]'}>
                {isNetReady ? '[OK]' : '[..]'}
              </span>{' '}
              <span className="text-[#d8dee9]">
                Mengecek lokasi &amp; jaringan internet Anda...
              </span>
            </div>

            <div className="term-reveal" style={{ animationDelay: '260ms' }}>
              <span className={isHardwareReady ? 'text-[#98c379]' : 'text-[#e5c07b]'}>
                {isHardwareReady ? '[OK]' : '[..]'}
              </span>{' '}
              <span className="text-[#d8dee9]">
                Membaca spesifikasi perangkat yang Anda pakai...
              </span>
            </div>

            <div className="term-reveal" style={{ animationDelay: '400ms' }}>
              <span className={isStorageReady ? 'text-[#98c379]' : 'text-[#e5c07b]'}>
                {isStorageReady ? '[OK]' : '[..]'}
              </span>{' '}
              <span className="text-[#d8dee9]">
                Mengecek jejak penyimpanan di browser Anda...
              </span>
            </div>

            <div
              className="term-reveal flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-0.5"
              style={{ animationDelay: '520ms' }}
            >
              <span>
                <span className="text-[#98c379]">[OK]</span>{' '}
                <span className="text-[#d8dee9]">
                  Log tersimpan di Supabase{deleteCode ? ' (Kode Hapus: ' + deleteCode + ')' : '...'}
                </span>
              </span>
              <span className="whitespace-nowrap text-[#5c6370]">
                # {liveClock} · aktif {telemetry.elapsedSec} dtk
              </span>
            </div>
          </div>
        </section>

        {/* Hasil Uji Izin Lokal (jika pengguna mencoba di tahap persetujuan) */}
        <section className="term-reveal space-y-1.5" style={{ animationDelay: '580ms' }}>
          <SectionTitle title="=== HASIL UJI IZIN LOKAL (HANYA DI PERANGKAT ANDA) ===" />
          <div className="space-y-2 pl-0 sm:pl-2">
            {!hasLocalCaptures ? (
              <p className="text-[12px] text-[#5c6370]">
                # Belum ada izin pribadi yang diaktifkan. Anda dapat mencobanya secara manual di
                bagian &quot;Uji Akses Pribadi&quot; di bawah.
              </p>
            ) : (
              <div className="space-y-2.5">
                {samples.gps && (
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-[#98c379]">[TERTANGKAP LOKAL]</span>
                    <span className="text-[#e5c07b]">Lokasi GPS:</span>
                    <span className="text-[#e5e9f0]">
                      {samples.gps.lat.toFixed(5)}, {samples.gps.lng.toFixed(5)} (akurasi ±
                      {samples.gps.accuracy} m)
                    </span>
                    {safeGoogleMapsUrl && (
                      <a
                        href={safeGoogleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#56b6c2] underline underline-offset-2 hover:text-[#e5e9f0]"
                      >
                        <span>buka peta</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}

                {samples.camera && (
                  <div className="flex flex-wrap items-center gap-3">
                    <img
                      src={samples.camera.imageDataUrl}
                      alt="Pratinjau kamera lokal"
                      className="h-20 w-28 shrink-0 border border-[#23272e] object-cover"
                    />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-[#98c379]">
                        [TERTANGKAP LOKAL] Pratinjau Kamera
                      </div>
                      <div className="text-[11px] text-[#5c6370]">
                        Hanya tersimpan sementara di memori browser Anda.
                      </div>
                    </div>
                  </div>
                )}

                {samples.microphone && (
                  <div className="max-w-md space-y-1">
                    <div className="font-semibold text-[#98c379]">
                      [TERTANGKAP LOKAL] Sampel Suara
                    </div>
                    {!samples.microphone.active && samples.microphone.audioBase64 && (
                      <audio
                        controls
                        preload="metadata"
                        src={samples.microphone.audioBase64}
                        className="h-8 w-full"
                        aria-label="Pemutar sampel suara lokal"
                      />
                    )}
                  </div>
                )}

                {samples.clipboard && (
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 [overflow-wrap:anywhere]">
                    <span className="font-semibold text-[#98c379]">[TERTANGKAP LOKAL]</span>
                    <span className="text-[#e5c07b]">Isi Clipboard:</span>
                    <span className="text-[#e5e9f0]">
                      {samples.clipboard.charCount} karakter ·{' '}
                      {showFullClipboard && samples.clipboard.fullText
                        ? samples.clipboard.fullText
                        : samples.clipboard.maskedPreview}
                    </span>
                    {samples.clipboard.charCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowFullClipboard((prev) => !prev)}
                        className="cursor-pointer text-[11px] text-[#56b6c2] hover:underline"
                      >
                        {showFullClipboard ? '[sembunyikan]' : '[lihat]'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 2. Ringkasan Data Diri & Perangkat Anda */}
        <section className="term-reveal space-y-1.5" style={{ animationDelay: '620ms' }}>
          <SectionTitle title="=== RINGKASAN DATA DIRI & PERANGKAT ANDA ===" />
          <div className="pl-0 sm:pl-2">
            <div
              className="mb-1.5 select-none overflow-hidden whitespace-nowrap text-[#5c6370]"
              aria-hidden="true"
            >
              ────────────────────────────────────────
            </div>

            <dl className="space-y-0.5">
              <InfoRow
                label="Sistem HP / Laptop"
                value={cleanLoadingText(hardware?.platform)}
                tone="green"
              />
              <InfoRow
                label="Area Layar Aktif"
                value={`${display?.viewport || '-'} (${formatOnlineLabel(hardware?.onlineStatus)})`}
              />
              <InfoRow label="Ukuran Layar" value={display?.screenResolution} />
              <InfoRow
                label="Ketajaman Layar"
                value={`${display?.pixelRatio || '-'} (${display?.colorDepth || '-'}, ${display?.orientation || '-'})`}
              />
              <InfoRow label="Jumlah Prosesor" value={hardware?.cpuCores} />
              <InfoRow label="Perkiraan RAM" value={hardware?.deviceMemory} />
              <InfoRow
                label="Chip Grafis"
                value={cleanLoadingText(fingerprint?.gpuRenderer)}
                tone="cyan"
              />
              <InfoRow
                label="Sisa Baterai"
                value={cleanLoadingText(extended?.batteryStatus || hardware?.battery)}
              />
              <InfoRow label="Kualitas Suara" value={cleanLoadingText(extended?.audioHardware)} />
              <InfoRow
                label="Zona Waktu"
                value={`${hardware?.timezone || '-'} (${hardware?.timezoneOffset || '-'})`}
              />
              <InfoRow
                label="Bahasa Browser"
                value={`${hardware?.primaryLanguage || '-'} [${hardware?.language || '-'}]`}
              />
              <InfoRow label="Mode Tampilan" value={formatThemeLabel(extended?.colorScheme)} />
              <InfoRow
                label="Pemblokir Iklan"
                value={cleanLoadingText(extended?.adBlocker)}
                tone={String(extended?.adBlocker || '').startsWith('Ya') ? 'yellow' : 'default'}
              />
            </dl>

            <div
              className="my-1.5 select-none overflow-hidden whitespace-nowrap text-[#5c6370]"
              aria-hidden="true"
            >
              ────────────────────────────────────────
            </div>

            <dl className="space-y-0.5">
              <InfoRow
                label="Alamat IP Internet"
                value={cleanLoadingText(network?.ip)}
                tone="green"
              />
              <InfoRow label="Kota & Provider" value={cleanLoadingText(locationWithIsp)} />
              <InfoRow label="Kecepatan & Koneksi" value={networkCompact} />
              <InfoRow
                label="Deteksi VPN / Proxy"
                value={cleanLoadingText(network?.vpnEstimate)}
                tone={
                  String(network?.vpnEstimate || '').includes('Terindikasi') ? 'yellow' : 'default'
                }
              />
              <InfoRow
                label="Datang dari Link"
                value={formatReferrerLabel(network?.referrer)}
                tone="muted"
              />
              <InfoRow label="Selisih Jam HP" value={cleanLoadingText(network?.clockSkew)} />
            </dl>

            <div
              className="my-1.5 select-none overflow-hidden whitespace-nowrap text-[#5c6370]"
              aria-hidden="true"
            >
              ────────────────────────────────────────
            </div>

            <dl className="space-y-0.5">
              <InfoRow label="ID Unik Perangkat" value={combinedDeviceId} tone="yellow" />
              <InfoRow
                label="Info Browser"
                value={cleanLoadingText(hardware?.userAgent)}
                tone="muted"
              />
            </dl>
          </div>
        </section>

        {/* 3. Jejak yang Disimpan di Browser Anda */}
        <section className="term-reveal space-y-1.5" style={{ animationDelay: '780ms' }}>
          <SectionTitle title="=== JEJAK YANG DISIMPAN DI BROWSER ANDA ===">
            <button
              type="button"
              onClick={onClearOriginStorage}
              disabled={isClearingStorage}
              className="cursor-pointer whitespace-nowrap text-[11px] text-[#e06c75] transition-colors hover:bg-[#e06c75]/15 hover:underline disabled:opacity-40 sm:text-xs"
            >
              {isClearingStorage ? '[ Menghapus... ]' : '[ Hapus Jejak Browser ]'}
            </button>
          </SectionTitle>

          <p className="pl-0 text-[11px] text-[#5c6370] sm:pl-2 sm:text-xs">
            # Situs ini bisa menanam catatan kecil di HP/laptop Anda tanpa izin pop-up.
          </p>

          <div className="space-y-2.5 pl-0 pt-0.5 sm:pl-2">
            <div>
              <div className="text-[#56b6c2]"># Cookies (Penanda Pengunjung):</div>
              <div className="pl-2 text-[#e5e9f0] [overflow-wrap:anywhere]">
                <div>
                  <span className="text-[#e5c07b]">ID Pengunjung</span> ={' '}
                  <span className="text-[#98c379]">{cookiesInfo.visitorId}</span>
                </div>
                <div>
                  <span className="text-[#e5c07b]">Kunjungan Terakhir</span> ={' '}
                  {cookiesInfo.lastVisit}
                </div>
                {cookiesInfo.raw && (
                  <div className="text-[#5c6370]">
                    data mentah = &quot;{cleanLoadingText(cookiesInfo.raw)}&quot;
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="text-[#56b6c2]">
                # Penyimpanan Lokal ({lsInfo.available ? `${lsInfo.count} data` : 'diblokir'}):
              </div>
              <div className="pl-2 text-[#e5e9f0] [overflow-wrap:anywhere]">
                {!lsInfo.available ? (
                  <div className="text-[#e06c75]">(diblokir oleh pengaturan browser)</div>
                ) : lsInfo.entries.length === 0 ? (
                  <div className="text-[#5c6370]">(kosong)</div>
                ) : (
                  lsInfo.entries.map((entry) => (
                    <div key={entry.key}>
                      <span className="text-[#e5c07b]">{entry.key}</span> = {entry.value}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <div className="text-[#56b6c2]">
                # Penyimpanan Sesi Tab ({ssInfo.available ? `${ssInfo.count} data` : 'diblokir'}):
              </div>
              <div className="pl-2 text-[#e5e9f0] [overflow-wrap:anywhere]">
                {!ssInfo.available ? (
                  <div className="text-[#e06c75]">(diblokir oleh pengaturan browser)</div>
                ) : ssInfo.entries.length === 0 ? (
                  <div className="text-[#5c6370]">(kosong)</div>
                ) : (
                  ssInfo.entries.map((entry) => (
                    <div key={entry.key}>
                      <span className="text-[#e5c07b]">{entry.key}</span> = {entry.value}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <div className="text-[#56b6c2]"># Database Browser (IndexedDB):</div>
              <div className="pl-2 text-[#e5e9f0] [overflow-wrap:anywhere]">
                <div>
                  <span className="text-[#e5c07b]">Jumlah catatan</span> ={' '}
                  {idbInfo.supported ? idbInfo.totalRecords : 'tidak didukung browser'}
                </div>
                <div>
                  <span className="text-[#e5c07b]">Catatan terakhir</span> ={' '}
                  <span className={idbInfo.lastRecord ? 'text-[#98c379]' : 'text-[#5c6370]'}>
                    {idbInfo.lastRecord ? formatCompactJson(idbInfo.lastRecord) : '(kosong)'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Aktivitas Anda Saat Ini */}
        <section className="term-reveal space-y-1" style={{ animationDelay: '940ms' }}>
          <SectionTitle title="=== AKTIVITAS ANDA SAAT INI ===" />
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 pl-0 leading-relaxed text-[#e5e9f0] sm:pl-2">
            <span className="whitespace-nowrap">
              <span className="text-[#e5c07b]">Posisi Sentuh</span>: ({telemetry.x},{telemetry.y})
            </span>
            <span className="whitespace-nowrap">
              <span className="text-[#e5c07b]">Scroll</span>: {telemetry.scrollPct}%
            </span>
            <span className="whitespace-nowrap">
              <span className="text-[#e5c07b]">Diam</span>: {telemetry.idleSec} dtk
            </span>
            <span className="whitespace-nowrap">
              <span className="text-[#e5c07b]">Status Tab</span>:{' '}
              <span className={telemetry.isTabVisible ? 'text-[#98c379]' : 'text-[#e06c75]'}>
                {telemetry.isTabVisible ? 'AKTIF' : `PINDAH (${telemetry.tabSwitches})`}
              </span>
            </span>
            <span className="whitespace-nowrap">
              <span className="text-[#e5c07b]">Jumlah Klik</span>: {telemetry.clicks}
            </span>
            <span className="whitespace-nowrap">
              <span className="text-[#e5c07b]">Klik Kanan</span>: {telemetry.rightClicks}
            </span>
            <span className="whitespace-nowrap">
              <span className="text-[#e5c07b]">Salin/Tempel</span>:{' '}
              {telemetry.copyCount + telemetry.pasteCount}
            </span>
          </div>
        </section>

        {/* 5. Uji Akses Pribadi (Butuh Izin Anda) */}
        <section className="term-reveal space-y-1.5" style={{ animationDelay: '1080ms' }}>
          <SectionTitle title="=== UJI AKSES PRIBADI (BUTUH IZIN ANDA) ===" />
          <p className="pl-0 text-[11px] text-[#5c6370] sm:pl-2 sm:text-xs">
            # Fitur di bawah ini baru aktif jika Anda menekan [ Coba ] dan memilih Izinkan di pop-up
            browser.
          </p>

          <div className="space-y-2 pl-0 pt-0.5 sm:pl-2">
            {PERMISSION_ROWS.map((row) => {
              const perm = permissions[row.key] || { status: 'belum_diuji', detail: '' };
              const isBusy = testingKey === row.key;

              let statusTag = '[BELUM DICOBA]';
              let statusColor = 'text-[#5c6370]';
              if (isBusy) {
                statusTag = '[MEMPROSES]';
                statusColor = 'text-[#e5c07b]';
              } else if (perm.status === 'diizinkan') {
                statusTag = '[DIIZINKAN]';
                statusColor = 'text-[#98c379]';
              } else if (perm.status === 'ditolak') {
                statusTag = '[DITOLAK]';
                statusColor = 'text-[#e06c75]';
              } else if (perm.status === 'tidak_didukung') {
                statusTag = '[TIDAK DIDUKUNG]';
                statusColor = 'text-[#e5c07b]';
              }

              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-snug sm:flex-nowrap">
                    <span className="order-1 shrink-0 text-[#e5c07b] sm:w-[168px]">
                      {row.name}
                    </span>
                    <span
                      className={`order-2 shrink-0 whitespace-nowrap font-semibold sm:w-[126px] ${statusColor}`}
                    >
                      {statusTag}
                    </span>

                    <div className="order-4 flex w-full min-w-0 items-baseline gap-1.5 pl-2 sm:order-3 sm:w-auto sm:flex-1 sm:pl-0">
                      <span className="shrink-0 text-[#5c6370]" aria-hidden="true">
                        &rarr;
                      </span>

                      <span className="min-w-0 flex-1 text-[#e5e9f0] [overflow-wrap:anywhere]">
                        {row.key === 'gps' && samples.gps ? (
                          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>
                              {samples.gps.lat.toFixed(5)}, {samples.gps.lng.toFixed(5)} (akurasi ±
                              {samples.gps.accuracy} m)
                            </span>
                            {safeGoogleMapsUrl && (
                              <a
                                href={safeGoogleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#56b6c2] underline underline-offset-2 hover:text-[#e5e9f0]"
                              >
                                <span>buka peta</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </span>
                        ) : row.key === 'camera' && samples.camera ? (
                          <span className="text-[#98c379]">
                            foto diambil ({samples.camera.deviceLabel}, kamera langsung dimatikan)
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
                                  samples.microphone.active ? 'text-[#e5c07b]' : 'text-[#98c379]'
                                }
                              >
                                {samples.microphone.active
                                  ? `merekam ${el}/${dur} detik · suara ${samples.microphone.peak}%`
                                  : `selesai ${el}/${dur} detik${kb ? ` (~${kb} KB)` : ''} · puncak ${samples.microphone.peak}%`}
                              </span>
                            );
                          })()
                        ) : row.key === 'mediaDevices' && samples.mediaDevices ? (
                          <span>
                            {samples.mediaDevices.cameras.length} kamera ·{' '}
                            {samples.mediaDevices.mics.length} mikrofon ·{' '}
                            {samples.mediaDevices.speakers.length} speaker
                            {samples.mediaDevices.cameras.length > 0 &&
                              ` [${samples.mediaDevices.cameras.join(', ')}]`}
                            {samples.mediaDevices.mics.length > 0 &&
                              ` [${samples.mediaDevices.mics.join(', ')}]`}
                          </span>
                        ) : row.key === 'clipboard' && samples.clipboard ? (
                          <span className="inline-flex flex-wrap items-center gap-x-2">
                            <span>
                              {samples.clipboard.charCount} karakter ·{' '}
                              {showFullClipboard && samples.clipboard.fullText
                                ? samples.clipboard.fullText
                                : samples.clipboard.maskedPreview}
                            </span>
                            {samples.clipboard.charCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setShowFullClipboard((prev) => !prev)}
                                className="cursor-pointer text-[11px] text-[#56b6c2] hover:underline"
                              >
                                {showFullClipboard ? '[sembunyikan]' : '[lihat]'}
                              </button>
                            )}
                          </span>
                        ) : row.key === 'notification' && samples.notification ? (
                          <span>
                            terkirim ({samples.notification.sentAt}) &quot;
                            {samples.notification.title}&quot;
                          </span>
                        ) : row.key === 'gyroscope' && samples.gyroscope ? (
                          <span>
                            kiri-kanan {samples.gyroscope.gamma}° · depan-belakang{' '}
                            {samples.gyroscope.beta}° · putar {samples.gyroscope.alpha}°
                          </span>
                        ) : perm.detail && perm.status !== 'diizinkan' ? (
                          <span className="text-[#5c6370]">{perm.detail}</span>
                        ) : (
                          <span className="text-[#5c6370]">menunggu Anda menekan Coba</span>
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTest(row.key)}
                      disabled={Boolean(testingKey)}
                      className="order-3 ml-auto shrink-0 cursor-pointer whitespace-nowrap text-[11px] text-[#56b6c2] transition-colors hover:bg-[#56b6c2]/15 hover:text-[#e5e9f0] disabled:opacity-35 sm:order-4 sm:ml-0 sm:text-xs"
                    >
                      {isBusy ? '[ ... ]' : '[ Coba ]'}
                    </button>
                  </div>

                  {/* Pratinjau Media / Peta Lokal */}
                  {row.key === 'gps' && samples.gps && safeOsmEmbedUrl && (
                    <div className="pl-2 pt-1 sm:pl-[310px]">
                      <iframe
                        title="Peta OpenStreetMap Lokasi Pengunjung"
                        src={safeOsmEmbedUrl}
                        className="h-28 w-full max-w-md border border-[#23272e] bg-[#111418]"
                        loading="lazy"
                      />
                    </div>
                  )}

                  {row.key === 'camera' && samples.camera && (
                    <div className="flex items-center gap-3 pl-2 pt-1 sm:pl-[310px]">
                      <img
                        src={samples.camera.imageDataUrl}
                        alt="Pratinjau foto kamera lokal"
                        className="h-16 w-24 shrink-0 border border-[#23272e] object-cover"
                      />
                      <span className="text-[11px] text-[#5c6370]">
                        # Pratinjau foto hanya disimpan lokal di memori browser
                      </span>
                    </div>
                  )}

                  {row.key === 'microphone' && samples.microphone && (() => {
                    const durationSec = samples.microphone.durationSec || 30;
                    const elapsedSec = Math.min(durationSec, samples.microphone.elapsedSec || 0);
                    const pct = Math.round((elapsedSec / durationSec) * 100);
                    return (
                      <div className="max-w-md space-y-1.5 pl-2 pt-1 sm:pl-[310px]">
                        {samples.microphone.active && (
                          <div className="flex items-center gap-2 text-[11px] text-[#e5c07b]">
                            <div className="h-1.5 flex-1 overflow-hidden bg-[#1e2228]">
                              <div
                                className="h-full bg-[#e5c07b] transition-all duration-200"
                                style={{ width: `${Math.max(2, pct)}%` }}
                              />
                            </div>
                            <span>
                              {elapsedSec}/{durationSec} detik
                            </span>
                          </div>
                        )}
                        <div className="flex h-5 items-end gap-[2px] bg-[#111418] px-1 py-0.5">
                          {(samples.microphone.bars || []).map((val, idx) => (
                            <div
                              key={idx}
                              className="flex-1 transition-all duration-75"
                              style={{
                                height: `${Math.max(12, Math.min(100, val))}%`,
                                backgroundColor:
                                  val > 75 ? '#e06c75' : val > 45 ? '#e5c07b' : '#98c379',
                              }}
                            />
                          ))}
                        </div>
                        {!samples.microphone.active && samples.microphone.audioBase64 && (
                          <audio
                            controls
                            preload="metadata"
                            src={samples.microphone.audioBase64}
                            className="h-8 w-full"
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

        {/* 6. Penutup, Tips Privasi & Pembersihan Lokal */}
        <section
          className="term-reveal space-y-2.5 border-t border-[#23272e] pt-4 pb-6"
          style={{ animationDelay: '1220ms' }}
        >
          <SectionTitle title="=== PRIVASI & PEMBERSIHAN LOKAL ===" />

          <p className="pl-0 text-[12px] leading-relaxed text-[#d8dee9] sm:pl-2">
            # Tips aman: periksa dan cabut izin Lokasi, Kamera, Mikrofon, serta Clipboard yang tidak
            perlu melalui <span className="text-[#e5c07b]">Setelan Browser &rarr; Privasi &amp; Keamanan</span>.
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-0 sm:pl-2">
            <button
              type="button"
              onClick={handleClear}
              disabled={!hasAnyPreview || Boolean(testingKey)}
              className="inline-flex cursor-pointer items-center bg-[#98c379]/15 px-2.5 py-1 font-semibold text-[#98c379] transition-colors hover:bg-[#98c379] hover:text-[#0c0e10] disabled:opacity-45"
            >
              [ Hapus Semua Sampel Lokal ]
            </button>

            <div className="flex items-center gap-x-4">
              <button
                type="button"
                onClick={onCopyReport}
                className="cursor-pointer whitespace-nowrap text-[11px] text-[#7f8693] transition-colors hover:text-[#e5e9f0] sm:text-xs"
              >
                {copied ? '[ Tersalin ]' : '[ Salin Ringkasan ]'}
              </button>

              <button
                type="button"
                onClick={onBackHome}
                className="cursor-pointer whitespace-nowrap text-[11px] text-[#56b6c2] transition-colors hover:text-[#e5e9f0] sm:text-xs"
              >
                [ Kembali ke Beranda ]
              </button>
            </div>
          </div>

          <p className="pl-0 text-[11px] text-[#5c6370] sm:pl-2 sm:text-xs">
            # Simulasi edukasi privasi 100% lokal — tidak ada foto, rekaman suara, lokasi GPS, atau
            isi clipboard yang dikirim ke server mana pun.
          </p>
        </section>
      </main>
    </div>
  );
}
