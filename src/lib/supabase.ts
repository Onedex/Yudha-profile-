import { createClient } from '@supabase/supabase-js';

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const IS_SUPABASE_CONFIGURED = isValidHttpUrl(supabaseUrl) && Boolean(supabaseKey);

export const supabase = IS_SUPABASE_CONFIGURED
  ? createClient(supabaseUrl, supabaseKey)
  : null;

export async function simpanLogPrivasi(payload: Record<string, any>) {
  if (!supabase) {
    return null;
  }

  const deleteCode = 'YJ-' + Math.random().toString(36).substring(2, 7).toUpperCase();

  const { error } = await supabase
    .from('privacy_logs')
    .insert([{ ...payload, delete_code: deleteCode }]);

  if (error) {
    console.error('Gagal simpan ke Supabase:', error.message);
    return null;
  }
  return deleteCode;
}
