import React from 'react';

export function StatusBadge({ tone = 'green', children }) {
  const styles =
    tone === 'red' || tone === 'danger' || tone === 'exposed'
      ? 'border-[#ff3b3b]/60 bg-[#ff3b3b]/10 text-[#ff3b3b]'
      : tone === 'amber' || tone === 'warn'
        ? 'border-[#ffb000]/60 bg-[#ffb000]/10 text-[#ffb000]'
        : tone === 'muted'
          ? 'border-[#18361c] bg-[#050705] text-[#7ea687]'
          : 'border-[#00ff88]/50 bg-[#00ff88]/10 text-[#00ff88]';

  return (
    <span
      className={`font-tech inline-flex shrink-0 items-center border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide leading-none ${styles}`}
    >
      {children}
    </span>
  );
}

export default function TerminalPanel({
  tag,
  title,
  headerRight,
  children,
  className = '',
}) {
  return (
    <section
      className={`flex flex-col border border-[#18361c] bg-[#0b100b] font-tech ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#18361c] bg-[#080d08] px-3 py-1.5">
        <h2 className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-semibold uppercase tracking-wider text-[#d8f5e0] sm:text-[13px]">
          <span className="shrink-0 text-[#00ff88]">{tag}</span>
          <span>{title}</span>
        </h2>
        {headerRight && <div className="flex items-center gap-1.5">{headerRight}</div>}
      </div>
      <div className="flex-1 px-3 py-1.5">{children}</div>
    </section>
  );
}

export function TerminalRow({ label, value, tone = 'default', action }) {
  const toneClass =
    tone === 'green'
      ? 'text-[#00ff88]'
      : tone === 'amber'
        ? 'text-[#ffb000]'
        : tone === 'red'
          ? 'text-[#ff3b3b]'
          : tone === 'muted'
            ? 'text-[#84aa8d]'
            : 'text-[#d8f5e0]';

  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#18361c] py-1 text-xs leading-snug last:border-b-0 sm:text-[13px]">
      <dt className="shrink-0 text-[#7ea687]">
        {label} <span className="text-[#355e3b]">:</span>
      </dt>
      <dd
        className={`flex min-w-0 flex-wrap items-baseline justify-end gap-2 text-right [overflow-wrap:anywhere] ${toneClass}`}
      >
        <span>{value ?? '-'}</span>
        {action}
      </dd>
    </div>
  );
}
