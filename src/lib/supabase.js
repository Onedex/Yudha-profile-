// Konfigurasi & klien REST API Supabase opsional untuk pencatatan anonim.
// Membaca variabel environment VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.
// Kebijakan RLS pada tabel kunjungan_edukasi hanya mengizinkan INSERT publik.

import { normalizePermissionState, sanitizeHttpUrl } from '../utils/analytics';

const RAW_SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const RAW_SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

export const SUPABASE_URL = sanitizeHttpUrl(RAW_SUPABASE_URL);
export const SUPABASE_ANON_KEY = String(RAW_SUPABASE_ANON_KEY).trim();
export const IS_SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const SUPABASE_SQL_SCHEMA = `create extension if not exists pgcrypto;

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

create policy "Izinkan insert anonim kunjungan edukasi"
  on public.kunjungan_edukasi for insert to anon, authenticated
  with check (
    char_length(platform) between 1 and 80
    and char_length(screen_resolution) between 1 and 32
    and char_length(timezone) between 1 and 64
    and char_length(language) between 1 and 24
    and char_length(country) between 1 and 64
  );

revoke select, update, delete on public.kunjungan_edukasi from anon, authenticated;`;

/**
 * Membersihkan payload ringkasan non-sensitif sebelum dikirim ke Supabase.
 */
export function buildCleanKunjunganPayload(summary) {
  return {
    platform: String(summary?.platform || 'Lainnya').slice(0, 80),
    screen_resolution: String(summary?.screen_resolution || 'Tidak diketahui').slice(0, 32),
    timezone: String(summary?.timezone || 'Tidak diketahui').slice(0, 64),
    language: String(summary?.language || 'id-ID').slice(0, 24),
    country: String(summary?.country || 'Tidak diketahui').slice(0, 64),
    gps_permission: normalizePermissionState(summary?.gps_permission),
    camera_permission: normalizePermissionState(summary?.camera_permission),
    notification_permission: normalizePermissionState(summary?.notification_permission),
    clipboard_permission: normalizePermissionState(summary?.clipboard_permission),
  };
}

/**
 * Mengirim 1 ringkasan teknis non-sensitif ke tabel kunjungan_edukasi via REST API Supabase.
 * Menggunakan Prefer: return=minimal agar kompatibel dengan kebijakan RLS INSERT-only.
 */
export async function submitKunjunganSummary(summary) {
  const payload = buildCleanKunjunganPayload(summary);

  if (!IS_SUPABASE_CONFIGURED) {
    return {
      ok: true,
      mode: 'local',
      payload,
      error: null,
    };
  }

  try {
    const url = `${SUPABASE_URL}/rest/v1/kunjungan_edukasi`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    return {
      ok: true,
      mode: 'supabase',
      payload,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'supabase',
      payload,
      error: `Gagal mengirim ringkasan ke Supabase (${err?.message || 'network error'}).`,
    };
  }
}
