-- Skema tabel anonim untuk edukasi kesadaran privasi (Supabase PostgreSQL)
-- Kebijakan RLS: HANYA mengizinkan INSERT publik (tanpa SELECT/UPDATE/DELETE publik).

create extension if not exists pgcrypto;

create table if not exists public.kunjungan_edukasi (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  platform text not null check (char_length(platform) between 1 and 80),
  screen_resolution text not null check (char_length(screen_resolution) between 1 and 32),
  timezone text not null check (char_length(timezone) between 1 and 64),
  language text not null check (char_length(language) between 1 and 24),
  country text not null default 'Tidak diketahui' check (char_length(country) between 1 and 64),
  gps_permission text not null default 'belum_diuji'
    check (gps_permission in ('diizinkan', 'ditolak', 'tidak_didukung', 'belum_diuji')),
  camera_permission text not null default 'belum_diuji'
    check (camera_permission in ('diizinkan', 'ditolak', 'tidak_didukung', 'belum_diuji')),
  notification_permission text not null default 'belum_diuji'
    check (notification_permission in ('diizinkan', 'ditolak', 'tidak_didukung', 'belum_diuji')),
  clipboard_permission text not null default 'belum_diuji'
    check (clipboard_permission in ('diizinkan', 'ditolak', 'tidak_didukung', 'belum_diuji'))
);

create index if not exists idx_kunjungan_edukasi_created_at
  on public.kunjungan_edukasi (created_at desc);

alter table public.kunjungan_edukasi enable row level security;

-- Hapus policy lama bila ada
drop policy if exists "Izinkan baca statistik anonim kunjungan edukasi" on public.kunjungan_edukasi;
drop policy if exists "Izinkan insert anonim kunjungan edukasi" on public.kunjungan_edukasi;

-- Kebijakan RLS: HANYA INSERT publik untuk ringkasan teknis non-sensitif
create policy "Izinkan insert anonim kunjungan edukasi"
  on public.kunjungan_edukasi
  for insert
  to anon, authenticated
  with check (
    char_length(platform) between 1 and 80
    and char_length(screen_resolution) between 1 and 32
    and char_length(timezone) between 1 and 64
    and char_length(language) between 1 and 24
    and char_length(country) between 1 and 64
  );

-- Cabut hak SELECT, UPDATE, DELETE dari klien publik agar data tetap privat di sisi admin/dashboard Supabase
revoke select, update, delete on public.kunjungan_edukasi from anon, authenticated;
