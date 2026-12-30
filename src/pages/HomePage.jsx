import React, { useEffect, useState } from 'react';
import { ArrowRight, Mail, Phone, Sparkles, X } from 'lucide-react';

const PORTFOLIO_FILTERS = ['All', 'Systems & Web', 'Automation', 'HR & Writing'];

const PORTFOLIO_ITEMS = [
  {
    index: '01',
    title: 'Naskah Studio (for Limena)',
    featured: true,
    category: 'Systems & Web',
    tags: ['Workflow Automation', 'Publishing Tech', 'Web App'],
    desc: 'An internal publishing workspace built for Limena to streamline manuscript processing—transforming raw drafts into publication-ready books with less manual formatting and faster turnaround.',
  },
  {
    index: '02',
    title: 'Limenatoon',
    featured: true,
    category: 'Systems & Web',
    tags: ['Web Platform', 'Content Automation', 'AI Pipeline'],
    link: 'https://limenatoon.web.id',
    linkLabel: 'Visit Site',
    desc: 'An automated web novel platform powered by a custom content scheduling and publishing pipeline—delivering serialized fiction seamlessly to readers with minimal manual intervention.',
  },
  {
    index: '03',
    title: 'Custom HRIS & KPI Systems',
    featured: false,
    category: 'HR & Writing',
    tags: ['Web App', 'People Analytics', 'HR Tech'],
    desc: 'Tailored HR management platforms covering employee databases, attendance, and KPI performance tracking—combining web engineering with Psychology-backed evaluation metrics.',
  },
  {
    index: '04',
    title: 'Data Entry Automation',
    featured: false,
    category: 'Automation',
    tags: ['Browser Automation', 'Scripting', 'Operations'],
    desc: 'Custom bulk data-entry and workflow automation scripts built for authorized systems, eliminating repetitive manual input and significantly reducing processing time and human error.',
  },
  {
    index: '05',
    title: 'Corporate Letter Generator',
    featured: false,
    category: 'Automation',
    tags: ['Web Tool', 'Document Automation', 'Print-Ready'],
    desc: 'A lightweight web-based document generator with pre-built company letter templates—allowing teams to simply fill in the details and instantly export or print polished, standardized official letters.',
  },
  {
    index: '06',
    title: 'Authored & Co-Authored Books',
    featured: false,
    category: 'HR & Writing',
    tags: ['Author', 'Psychology', 'Publishing'],
    desc: 'Published and upcoming book projects spanning applied psychology, self-development, and practical knowledge—including collaborative works co-authored with fellow psychology practitioners.',
  },
];

export default function HomePage({ onOpenVisitorInfo }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [portfolioOpen, setPortfolioOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  const [portraitError, setPortraitError] = useState(false);

  const filteredProjects =
    activeFilter === 'All'
      ? PORTFOLIO_ITEMS
      : PORTFOLIO_ITEMS.filter((item) => item.category === activeFilter);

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

            <p className="font-sans max-w-xl text-balance text-[12px] font-medium leading-relaxed tracking-wide text-[#f0d8b0]/90 sm:text-[13.5px]">
              Workflow Transformation &bull;{' '}
              <span className="whitespace-nowrap">Data &amp; Automation</span> &bull;{' '}
              <span className="whitespace-nowrap">Behavioral Research</span>
            </p>

            <p className="font-sans max-w-md text-[13px] font-normal leading-relaxed text-[#f5e8d8]/75 sm:text-[14.5px]">
              Turning complex workflows into seamless automated systems. Blending a background in
              Psychology with web development and data-driven research to drive real efficiency.
            </p>

            {/* Dua Tombol Pil Sejajar Kiri */}
            <div className="mt-3 flex flex-wrap items-center justify-start gap-3">
              <button
                type="button"
                onClick={handleOpenPortfolio}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#f0d8b0] bg-[#f0d8b0] px-5 py-2.5 font-sans text-[12.5px] font-medium leading-none tracking-wide text-[#1e070b] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#f7e7ca] hover:shadow-[0_6px_20px_rgba(240,216,176,0.22)] active:translate-y-0 active:scale-[0.98] whitespace-nowrap"
              >
                <span>View Portfolio</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleOpenAboutTwist}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#f0d8b0]/40 bg-transparent px-5 py-2.5 font-sans text-[12.5px] font-medium leading-none tracking-wide text-[#f5e8d8] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/10 active:translate-y-0 active:scale-[0.98] whitespace-nowrap"
              >
                <span>About Me</span>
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

      {/* Overlay Modal Portofolio (Editorial Dark Maroon & Gold) */}
      {portfolioOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="portfolio-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0205]/85 p-3 backdrop-blur-md sm:p-5"
          onClick={() => setPortfolioOpen(false)}
        >
          <div
            className="relative max-h-[88dvh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-[#f0d8b0]/28 bg-[linear-gradient(160deg,#1d060b_0%,#290a11_55%,#1b050a_100%)] p-5 text-left shadow-[0_30px_90px_rgba(0,0,0,0.65)] sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#f0d8b0]/15 pb-5">
              <div>
                <p className="font-sans text-[10px] font-medium uppercase tracking-[0.24em] text-[#d8b88a]/90 sm:text-[11px]">
                  Selected Work &amp; Systems
                </p>
                <h2
                  id="portfolio-modal-title"
                  className="font-serif mt-1.5 text-2xl font-medium tracking-tight text-[#f5e8d8] sm:text-3xl"
                >
                  Portfolio
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPortfolioOpen(false)}
                aria-label="Close portfolio"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#f0d8b0]/30 bg-[#150408]/60 text-[#f5e8d8] transition-all duration-200 hover:border-[#f0d8b0] hover:bg-[#f0d8b0]/12 hover:text-[#f0d8b0] active:scale-95"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Category Filter Pills */}
            <div
              role="tablist"
              aria-label="Filter portfolio projects"
              className="mt-5 flex flex-wrap items-center gap-2"
            >
              {PORTFOLIO_FILTERS.map((filter) => {
                const isActive = activeFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(filter)}
                    className={`cursor-pointer rounded-full border px-4 py-1.5 font-sans text-[12px] font-medium tracking-wide transition-all duration-200 active:scale-[0.98] ${
                      isActive
                        ? 'border-[#f0d8b0] bg-[#f0d8b0] text-[#1e070b] shadow-[0_4px_16px_rgba(240,216,176,0.18)]'
                        : 'border-[#f0d8b0]/22 bg-[#160409]/55 text-[#e8d5c4]/85 hover:border-[#f0d8b0]/55 hover:bg-[#f0d8b0]/10 hover:text-[#f5e8d8]'
                    }`}
                  >
                    {filter}
                  </button>
                );
              })}
            </div>

            {/* Cards Grid */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {filteredProjects.map((item) => (
                <article
                  key={item.index}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_38px_rgba(0,0,0,0.42)] sm:p-6 ${
                    item.featured
                      ? 'border-[#f0d8b0]/40 bg-[linear-gradient(155deg,rgba(62,16,27,0.88)_0%,rgba(28,7,12,0.92)_100%)] hover:border-[#f0d8b0]/70'
                      : 'border-[#f0d8b0]/18 bg-[linear-gradient(155deg,rgba(44,11,19,0.72)_0%,rgba(21,5,9,0.86)_100%)] hover:border-[#f0d8b0]/45'
                  }`}
                >
                  {item.featured && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#f0d8b0]/80 to-transparent"
                    />
                  )}

                  {/* Top Row: Index Badge + Featured Accent */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md border border-[#f0d8b0]/22 bg-[#f0d8b0]/[0.07] px-2 py-0.5 font-tech text-[11px] font-medium tracking-[0.14em] text-[#f0d8b0]">
                      {item.index}
                    </span>

                    {item.featured && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#f0d8b0]/38 bg-[#f0d8b0]/14 px-2.5 py-0.5 font-sans text-[10.5px] font-semibold tracking-wide text-[#f7e7ca]">
                        <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Featured</span>
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="font-serif mt-4 text-[19px] font-medium leading-snug tracking-tight text-[#f5e8d8] transition-colors group-hover:text-[#f7e7ca] sm:text-[20px]">
                    {item.title}
                  </h3>

                  {/* Tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[#f0d8b0]/18 bg-[#120307]/60 px-2.5 py-1 font-sans text-[11px] font-medium leading-none text-[#e8d5c4]/90"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Description */}
                  <p className="mt-3.5 font-sans text-[13px] leading-relaxed text-[#e6d5c5]/82">
                    {item.desc}
                  </p>

                  {/* Optional External Link CTA */}
                  {item.link && (
                    <div className="mt-auto pt-5">
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#f0d8b0]/55 bg-[#f0d8b0]/12 px-4 py-2 font-sans text-[12px] font-semibold tracking-wide text-[#f5e8d8] transition-all duration-200 hover:border-[#f0d8b0] hover:bg-[#f0d8b0] hover:text-[#1e070b] active:scale-[0.98]"
                      >
                        <span>{item.linkLabel || 'Visit Site'}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </article>
              ))}
            </div>

            {/* Footer */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0d8b0]/15 pt-4 text-xs text-[#cbb6a6]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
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
                className="cursor-pointer rounded-full border border-[#f0d8b0]/45 px-4 py-1.5 font-medium text-[#f0d8b0] transition-colors hover:bg-[#f0d8b0]/10"
              >
                About Me &rarr;
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
