import React, { useState } from 'react';
import { ArrowRight, ShieldCheck, X } from 'lucide-react';

const TEST_SEQUENCE = [
  { key: 'gps', label: 'Meminta izin Lokasi (GPS)...' },
  { key: 'camera', label: 'Meminta izin Kamera (pratinjau lokal)...' },
  { key: 'clipboard', label: 'Meminta izin Clipboard...' },
];

export default function ConsentModal({
  onClose,
  onRunPermissionTest,
  onFinishToTerminal,
}) {
  const [busy, setBusy] = useState(false);
  const [activeStatus, setActiveStatus] = useState('');

  const handleStartAll = async () => {
    setBusy(true);
    try {
      for (const item of TEST_SEQUENCE) {
        setActiveStatus(item.label);
        try {
          await onRunPermissionTest(item.key);
        } catch {
          // Lanjut ke pengujian berikutnya jika izin ditolak atau tidak tersedia
        }
      }
    } finally {
      setActiveStatus('');
      setBusy(false);
      onFinishToTerminal();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0306]/85 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#f0d8b0]/30 bg-[linear-gradient(160deg,#1d070b_0%,#2b0b12_100%)] p-6 text-left text-[#f5e8d8] shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#f0d8b0]/15 pb-3">
          <div className="flex items-center gap-2 text-[#f0d8b0]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-sans text-[11px] font-medium uppercase tracking-[0.18em] text-[#d8b88a]">
              Mode Lokal · Persetujuan
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup dialog"
            className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[#f0d8b0]/25 p-1 text-[#f5e8d8]/80 transition-colors hover:border-[#f0d8b0] hover:text-[#f0d8b0] disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <h2
            id="consent-modal-title"
            className="font-serif text-2xl font-medium leading-snug text-[#f5e8d8]"
          >
            Edukasi Privasi Browser
          </h2>

          <p className="font-sans text-[13.5px] leading-relaxed text-[#f5e8d8]/82">
            Dengan menekan tombol di bawah, browser akan meminta izin untuk menguji Lokasi (GPS),
            Kamera (pratinjau lokal), dan Clipboard. Semua hasil hanya ditampilkan secara lokal di
            layar Anda.
          </p>

          {busy && activeStatus && (
            <p className="rounded-xl border border-[#f0d8b0]/20 bg-[#150408]/60 px-3.5 py-2 font-tech text-[12px] text-[#f0d8b0]">
              {activeStatus}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#f0d8b0]/15 pt-4">
            <button
              type="button"
              onClick={onFinishToTerminal}
              disabled={busy}
              className="cursor-pointer rounded-full border border-[#f0d8b0]/30 px-4 py-2 font-sans text-xs font-medium text-[#f5e8d8]/90 transition-colors hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10 disabled:opacity-40"
            >
              Lewati &amp; Lihat Hasil
            </button>
            <button
              type="button"
              onClick={handleStartAll}
              disabled={busy}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f0d8b0] bg-[#f0d8b0] px-5 py-2 font-sans text-xs font-semibold text-[#1e070b] transition-colors hover:bg-[#f7e7ca] disabled:opacity-60"
            >
              <span>{busy ? 'Menguji izin...' : 'Mulai Uji & Lihat Hasil'}</span>
              {!busy && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
