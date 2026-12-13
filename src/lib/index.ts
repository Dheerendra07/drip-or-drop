import type { Api } from './api';
import { createDemoApi } from './demoApi';
import { createSupabaseApi } from './supabaseApi';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Supabase when keys are set in .env, otherwise the in-memory demo backend. */
export const api: Api = url && key ? createSupabaseApi(url, key) : createDemoApi();
