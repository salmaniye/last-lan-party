import { createClient } from '@supabase/supabase-js';

export function connectLeaderboard(url, key) {
  if (!url || !key?.startsWith('sb_publishable_')) return null;
  try {
    if (new URL(url).protocol !== 'https:') return null;
    const client = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    return {
      async list() {
        const { data, error } = await client.from('leaderboard').select('nickname,score')
          .order('score', { ascending: false }).order('created_at').order('id').limit(5)
          .abortSignal(AbortSignal.timeout(5000));
        if (error) throw error;
        return data;
      },
      async submit(nickname, score) {
        const { error } = await client.from('leaderboard').insert({ nickname, score })
          .abortSignal(AbortSignal.timeout(5000));
        if (error) throw error;
      },
    };
  } catch {
    return null;
  }
}
