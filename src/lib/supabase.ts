import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

/**
 * The Supabase URL and *publishable* (anon) key come from a local `.env` file
 * that is NOT committed (see `.env.example`). Never put the service-role key
 * in the app: it would be readable by anyone who downloads it.
 *
 * Without these values the app runs in demo mode with sample data.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const make = (storageKey: string): SupabaseClient | null =>
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storageKey,
          storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

/** Tourist / captain session (anonymous until they register). */
export const supabase = make('caravan-auth');
/**
 * Admin session, kept apart so signing in as admin on the same device
 * doesn't replace the tourist/captain session (and the other way round).
 */
export const supabaseAdmin = make('caravan-admin-auth');


/** Every app user gets a session. Tourists start anonymous; captains too until approved. */
export async function ensureSession(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return anon.user?.id ?? null;
}
