import React, { useState } from 'react';
import { ArrowRight, Check, MapPin, Camera, ClipboardList, ShieldCheck, X } from 'lucide-react';

export default function ConsentModal({
  onClose,
  onRunPermissionTest,
  permissions,
  samples,
  onFinishToTerminal,
}) {
  // 0 = Informed Consent, 1 = GPS, 2 = Camera (single local preview), 3 = Clipboard
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const handleTestAndAdvance = async (key, nextStep) => {
    setBusy(true);
    try {
      await onRunPermissionTest(key);
    } finally {
      setBusy(false);
      if (nextStep === 'finish') {
        onFinishToTerminal();
      } else {
        setStep(nextStep);
      }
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
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#f0d8b0]/30 bg-[linear-gradient(160deg,#1d070b_0%,#2b0b12_100%)] p-6 text-left text-[#f5e8d8] shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-start justify-between gap-3 border-b border-[#f0d8b0]/15 pb-3.5">
          <div className="flex items-center gap-2 text-[#f0d8b0]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-sans text-[11px] font-medium uppercase tracking-[0.18em] text-[#d8b88a]">
              {step === 0 ? 'Persetujuan Eksplisit' : `Tahap ${step}/3 · Mode Lokal`}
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

        {/* Step 0: Informed Consent */}
        {step === 0 && (
          <div className="mt-5 space-y-4">
            <h2
              id="consent-modal-title"
              className="font-serif text-2xl font-medium leading-snug text-[#f5e8d8]"
            >
              Simulasi Edukasi Privasi Digital
            </h2>
            <p className="font-sans text-[13px] leading-relaxed text-[#f5e8d8]/80">
              Halaman ini dibuat oleh Yudha Jakharia untuk menunjukkan informasi apa saja yang dapat
              terbaca di browser Anda saat sebuah situs meminta izin. Dengan melanjutkan, Anda
              memahami bahwa:
            </p>
            <ul className="space-y-2 font-sans text-[13px] leading-relaxed text-[#e8d5c4]">
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#f0d8b0]" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-[#f5e8d8]">100% berjalan lokal</strong> di
                  perangkat Anda. Tidak ada foto, suara, lokasi, atau isi clipboard yang dikirim ke
                  server mana pun.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#f0d8b0]" aria-hidden="true" />
                <span>
                  Setiap uji izin (Lokasi GPS, Kamera, dan Clipboard) bersifat{' '}
                  <strong className="font-semibold text-[#f5e8d8]">opsional</strong> dan dapat Anda
                  lewati atau tolak kapan saja.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#f0d8b0]" aria-hidden="true" />
                <span>
                  Di halaman ringkasan, Anda juga dapat menghapus jejak browser dan sampel lokal
                  dengan satu klik.
                </span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#f0d8b0]/15 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-full border border-[#f0d8b0]/30 px-4 py-2 font-sans text-xs font-medium text-[#f5e8d8]/90 transition-colors hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f0d8b0] bg-[#f0d8b0] px-5 py-2 font-sans text-xs font-semibold text-[#1e070b] transition-colors hover:bg-[#f7e7ca]"
              >
                <span>Saya Setuju &amp; Mulai</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Step 1: Optional GPS Test */}
        {step === 1 && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f0d8b0]/25 bg-[#f0d8b0]/10 text-[#f0d8b0]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2
                id="consent-modal-title"
                className="font-serif text-xl font-medium leading-snug text-[#f5e8d8]"
              >
                Uji Izin Lokasi (GPS)
              </h2>
            </div>

            <p className="font-sans text-[13px] leading-relaxed text-[#f5e8d8]/80">
              Jika Anda menekan <strong className="text-[#f0d8b0]">Coba Lokasi GPS</strong>,
              browser akan memunculkan pop-up izin lokasi. Koordinat hanya ditampilkan secara lokal
              di layar hasil Anda dan tidak dikirim ke server.
            </p>

            {samples.gps && (
              <p className="rounded-xl border border-[#f0d8b0]/20 bg-[#150408]/60 px-3 py-2 font-tech text-[11px] text-[#98c379]">
                Hasil lokal: {samples.gps.lat.toFixed(5)}, {samples.gps.lng.toFixed(5)}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#f0d8b0]/15 pt-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={busy}
                className="cursor-pointer rounded-full border border-[#f0d8b0]/30 px-4 py-2 font-sans text-xs font-medium text-[#f5e8d8]/85 transition-colors hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10 disabled:opacity-40"
              >
                Lewati
              </button>
              <button
                type="button"
                onClick={() => handleTestAndAdvance('gps', 2)}
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f0d8b0] bg-[#f0d8b0] px-5 py-2 font-sans text-xs font-semibold text-[#1e070b] transition-colors hover:bg-[#f7e7ca] disabled:opacity-60"
              >
                <span>{busy ? 'Meminta izin...' : 'Coba Lokasi GPS'}</span>
                {!busy && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Optional Single Front Camera Local Preview */}
        {step === 2 && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f0d8b0]/25 bg-[#f0d8b0]/10 text-[#f0d8b0]">
                <Camera className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2
                id="consent-modal-title"
                className="font-serif text-xl font-medium leading-snug text-[#f5e8d8]"
              >
                Uji Izin Kamera (Pratinjau Lokal)
              </h2>
            </div>

            <p className="font-sans text-[13px] leading-relaxed text-[#f5e8d8]/80">
              Jika Anda menekan <strong className="text-[#f0d8b0]">Coba Kamera</strong>, situs ini
              hanya mengambil 1 pratinjau foto lokal di perangkat Anda lalu langsung mematikan kamera.
              Uji mikrofon dapat Anda coba secara terpisah di halaman hasil.
            </p>

            {permissions.camera?.status === 'diizinkan' && samples.camera && (
              <p className="rounded-xl border border-[#f0d8b0]/20 bg-[#150408]/60 px-3 py-2 font-tech text-[11px] text-[#98c379]">
                Pratinjau lokal tersimpan sementara di memori browser.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#f0d8b0]/15 pt-4">
              <button
                type="button"
                onClick={() => setStep(3)}
                disabled={busy}
                className="cursor-pointer rounded-full border border-[#f0d8b0]/30 px-4 py-2 font-sans text-xs font-medium text-[#f5e8d8]/85 transition-colors hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10 disabled:opacity-40"
              >
                Lewati
              </button>
              <button
                type="button"
                onClick={() => handleTestAndAdvance('camera', 3)}
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f0d8b0] bg-[#f0d8b0] px-5 py-2 font-sans text-xs font-semibold text-[#1e070b] transition-colors hover:bg-[#f7e7ca] disabled:opacity-60"
              >
                <span>{busy ? 'Membuka kamera...' : 'Coba Kamera'}</span>
                {!busy && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Optional Clipboard Test & Open Terminal */}
        {step === 3 && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f0d8b0]/25 bg-[#f0d8b0]/10 text-[#f0d8b0]">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2
                id="consent-modal-title"
                className="font-serif text-xl font-medium leading-snug text-[#f5e8d8]"
              >
                Uji Izin Clipboard &amp; Lihat Ringkasan
              </h2>
            </div>

            <p className="font-sans text-[13px] leading-relaxed text-[#f5e8d8]/80">
              Jika Anda menekan <strong className="text-[#f0d8b0]">Coba Clipboard &amp; Lihat</strong>,
              browser akan meminta izin untuk membaca teks yang terakhir disalin. Isi clipboard
              disamarkan secara default dan hanya disimpan lokal di perangkat Anda.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#f0d8b0]/15 pt-4">
              <button
                type="button"
                onClick={onFinishToTerminal}
                disabled={busy}
                className="cursor-pointer rounded-full border border-[#f0d8b0]/30 px-4 py-2 font-sans text-xs font-medium text-[#f5e8d8]/85 transition-colors hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10 disabled:opacity-40"
              >
                Lewati &amp; Lihat Hasil
              </button>
              <button
                type="button"
                onClick={() => handleTestAndAdvance('clipboard', 'finish')}
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f0d8b0] bg-[#f0d8b0] px-5 py-2 font-sans text-xs font-semibold text-[#1e070b] transition-colors hover:bg-[#f7e7ca] disabled:opacity-60"
              >
                <span>{busy ? 'Membaca lokal...' : 'Coba Clipboard & Lihat'}</span>
                {!busy && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
