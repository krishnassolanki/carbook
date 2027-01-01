import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// With no Supabase keys the app runs in demo mode: sample data saved in the browser.
export const isDemo = !url || !key;
export const supabase = isDemo ? null : createClient(url, key);
