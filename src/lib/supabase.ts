import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);

export async function simpanLogPrivasi(payload: Record<string, any>) {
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
