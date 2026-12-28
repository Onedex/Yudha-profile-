import React, { useEffect, useState } from 'react';
import { ArrowRight, Mail, Phone, X } from 'lucide-react';

const PORTFOLIO_ITEMS = [
  {
    tag: 'Systems & Automation',
    title: 'Otomatisasi Alur Kerja Operasional',
    desc: 'Mengubah proses manual berbasis spreadsheet dan chat menjadi alur kerja digital terintegrasi dengan pelacakan status real-time.',
  },
  {
    tag: 'Web & Web App',
    title: 'Aplikasi Web Ringan & Dashboard Internal',
    desc: 'Pengembangan website profesional dan portal operasional cepat berbasis React & API modern yang rapi di layar mobile maupun desktop.',
  },
  {
    tag: 'Psychology & HR',
    title: 'Riset Data & Asesmen SDM Non-Klinis',
    desc: 'Pendampingan analisis data kuantitatif/statistik psikologi serta penyusunan instrumen asesmen kompetensi organisasi non-klinis.',
  },
];

export default function HomePage({ onOpenVisitorInfo }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [portfolioOpen, setPortfolioOpen] = useState(false);
  const [portraitError, setPortraitError] = useState(false);

  useEffect(() => {
    if (!portfolioOpen && !menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPortfolioOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [portfolioOpen, menuOpen]);

  const handleOpenPortfolio = () => {
    setMenuOpen(false);
    setPortfolioOpen(true);
  };

  const handleOpenAboutTwist = () => {
    setMenuOpen(false);
    setPortfolioOpen(false);
    onOpenVisitorInfo();
  };

  return (
    <div className="relative min-h-[100dvh] flex flex-col justify-between bg-[linear-gradient(155deg,#180509_0%,#26080f_52%,#3a0f18_100%)] text-[#f5e8d8] font-sans">
      {/* Cahaya ambient sangat halus di sudut kanvas agar terasa hidup */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -right-24 z-0 h-80 w-80 rounded-full bg-[#f0d8b0]/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 -left-24 z-0 h-72 w-72 rounded-full bg-[#6b1d2a]/30 blur-3xl"
      />

      {/* 1. Header */}
      <header className="relative z-30 flex-none border-b border-[#f0d8b0]/10 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleOpenAboutTwist}
            className="cursor-pointer font-serif text-lg font-medium tracking-tight text-[#f5e8d8] transition-colors hover:text-[#f0d8b0] whitespace-nowrap sm:text-xl"
          >
            Yudha Jakharia
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Buka menu navigasi"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f0d8b0]/30 bg-[#1e070b]/60 px-4 py-1.5 text-[12px] font-medium tracking-wide text-[#f5e8d8] transition-all duration-200 hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10 active:scale-[0.98] whitespace-nowrap"
            >
              {menuOpen && (
                <X className="h-3.5 w-3.5 text-[#f0d8b0]" aria-hidden="true" />
              )}
              <span>{menuOpen ? 'Tutup' : '≡ Menu'}</span>
            </button>

            {menuOpen && (
              <nav
                aria-label="Navigasi Utama"
                className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#f0d8b0]/25 bg-[#23080d]/95 p-2 shadow-2xl backdrop-blur-md"
              >
                <button
                  type="button"
                  onClick={handleOpenPortfolio}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-[#f5e8d8] transition-colors hover:bg-[#f0d8b0]/10 hover:text-[#f0d8b0] sm:text-sm"
                >
                  <span>Portofolio</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#c9a980]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleOpenAboutTwist}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-[#f0d8b0] transition-colors hover:bg-[#f0d8b0]/15 sm:text-sm"
                >
                  <span>Tentang Saya</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#f0d8b0]" aria-hidden="true" />
                </button>
                <div className="my-1.5 border-t border-[#f0d8b0]/12" />
                <a
                  href="https://wa.me/6289632679304"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs text-[#d6beaa] transition-colors hover:bg-[#f0d8b0]/10 hover:text-[#f0d8b0]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#c9a980]" aria-hidden="true" />
                  <span>WhatsApp 089632679304</span>
                </a>
                <a
                  href="mailto:yudhajakharia@gmail.com"
                  className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs text-[#d6beaa] transition-colors hover:bg-[#f0d8b0]/10 hover:text-[#f0d8b0]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#c9a980]" aria-hidden="true" />
                  <span>yudhajakharia@gmail.com</span>
                </a>
              </nav>
            )}
          </div>
        </div>
      </header>

      {/* 2. Konten Utama Rata Kiri (Modern Editorial Consultant) */}
      <main className="relative z-20 flex-1 flex items-center px-6 py-5 sm:py-8">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-start gap-4 text-left lg:grid-cols-12 lg:items-center lg:gap-x-12 lg:gap-y-4">
          {/* Label Kecil Sans-Serif */}
          <p className="font-sans text-[10px] font-medium uppercase tracking-[0.22em] text-[#d8b88a]/85 sm:text-[11px] lg:col-span-7 lg:self-end">
            EXPLORE &bull; ANALYZE &bull; CREATE &bull; INNOVATE
          </p>

          {/* Kartu Potret Modern (rounded-2xl landscape + cahaya hangat di belakang) */}
          <div className="relative w-full max-w-[360px] sm:max-w-[420px] lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:max-w-none lg:justify-self-end">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-tr from-[#6b1d2a]/40 via-transparent to-[#f0d8b0]/10 blur-2xl"
            />
            <button
              type="button"
              onClick={handleOpenAboutTwist}
              aria-label="Buka simulasi edukasi privasi lokal"
              className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-2xl border border-[#f0d8b0]/20 bg-[#180508] text-left shadow-[0_20px_50px_rgba(0,0,0,0.45)] transition-all duration-200 hover:border-[#f0d8b0]/50 lg:aspect-[5/4]"
            >
              {!portraitError ? (
                <img
                  src="/foto-yudha.jpg"
                  alt="Yudha Jakharia"
                  onError={() => setPortraitError(true)}
                  className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_top_right,#4a1520,#180508)] px-4 text-center">
                  <span className="font-serif text-4xl font-medium text-[#f0d8b0]">YJ</span>
                  <span className="mt-1 text-xs text-[#cbb6a6]">Yudha Jakharia, S.Psi.</span>
                </div>
              )}
            </button>
          </div>

          {/* Teks & Tombol Rata Kiri */}
          <div className="flex flex-col items-start gap-2.5 text-left lg:col-span-7 lg:self-start">
            <h1 className="font-serif text-[34px] font-medium leading-[1.12] tracking-tight text-[#f5e8d8] sm:text-5xl lg:text-[3.5rem]">
              Hello, I&apos;m{' '}
              <button
                type="button"
                onClick={handleOpenAboutTwist}
                className="block cursor-pointer text-left text-[#f0d8b0] transition-opacity hover:opacity-85"
              >
                Yudha Jakharia
              </button>
            </h1>

            <p className="font-sans text-[12.5px] font-medium tracking-wide text-[#f0d8b0]/90 sm:text-sm">
              Systems Transformation &bull; Web &amp; Automation &bull; Psychology
            </p>

            <p className="font-sans max-w-md text-[13px] font-normal leading-relaxed text-[#f5e8d8]/75 sm:text-[14.5px]">
              Lulusan S1 Psikologi di Surabaya yang berfokus merombak alur kerja menjadi sistem
              digital otomatis, membangun website ringan, serta mendampingi riset &amp; asesmen SDM
              non-klinis.
            </p>

            {/* Dua Tombol Pil Sejajar Kiri */}
            <div className="mt-3 flex flex-wrap items-center justify-start gap-3">
              <button
                type="button"
                onClick={handleOpenPortfolio}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#f0d8b0] bg-[#f0d8b0] px-5 py-2.5 font-sans text-[12.5px] font-medium leading-none tracking-wide text-[#1e070b] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#f7e7ca] hover:shadow-[0_6px_20px_rgba(240,216,176,0.22)] active:translate-y-0 active:scale-[0.98] whitespace-nowrap"
              >
                <span>Lihat Portofolio</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleOpenAboutTwist}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#f0d8b0]/40 bg-transparent px-5 py-2.5 font-sans text-[12.5px] font-medium leading-none tracking-wide text-[#f5e8d8] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10 active:translate-y-0 active:scale-[0.98] whitespace-nowrap"
              >
                <span>Tentang Saya</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* 3. Footer Credit Normal */}
      <footer className="relative z-20 flex-none mt-6 pt-3 pb-4 border-t border-[#f0d8b0]/10 w-full text-center">
        <p className="font-[Inter,system-ui,-apple-system,sans-serif] text-[11px] font-normal tracking-normal text-[#f5e8d8]/60">
          &copy; 2026 Yudha Jakharia &middot; Surabaya
        </p>
      </footer>

      {/* Overlay Modal Portofolio (agar Beranda tetap 1 layar penuh) */}
      {portfolioOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="portfolio-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#100306]/80 p-4 backdrop-blur-sm"
          onClick={() => setPortfolioOpen(false)}
        >
          <div
            className="max-h-[85dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#f0d8b0]/30 bg-[#1e070b] p-5 text-left shadow-2xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#f0d8b0]/15 pb-3">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#c9a980]">
                  Fokus Layanan &amp; Karya
                </p>
                <h2
                  id="portfolio-modal-title"
                  className="font-serif mt-1 text-xl font-semibold text-[#f5e8d8] sm:text-2xl"
                >
                  Portofolio &amp; Pendekatan Kerja
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPortfolioOpen(false)}
                aria-label="Tutup portofolio"
                className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[#f0d8b0]/30 p-1.5 text-[#f5e8d8] transition-colors hover:border-[#f0d8b0] hover:text-[#f0d8b0]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PORTFOLIO_ITEMS.map((item) => (
                <article
                  key={item.title}
                  className="flex flex-col border border-[#f0d8b0]/18 bg-[#150408]/75 p-4"
                >
                  <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#c9a980]">
                    {item.tag}
                  </span>
                  <h3 className="font-serif mt-1.5 text-base font-semibold leading-snug text-[#f5e8d8]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#d4bfb0]">
                    {item.desc}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0d8b0]/15 pt-4 text-xs text-[#cbb6a6]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <a
                  href="https://wa.me/6289632679304"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#f0d8b0]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#c9a980]" aria-hidden="true" />
                  <span>089632679304</span>
                </a>
                <a
                  href="mailto:yudhajakharia@gmail.com"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#f0d8b0]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#c9a980]" aria-hidden="true" />
                  <span>yudhajakharia@gmail.com</span>
                </a>
              </div>
              <button
                type="button"
                onClick={handleOpenAboutTwist}
                className="cursor-pointer rounded-full border border-[#f0d8b0]/45 px-4 py-1.5 text-xs font-medium text-[#f0d8b0] transition-colors hover:bg-[#f0d8b0]/10"
              >
                Tentang Saya &rarr;
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
