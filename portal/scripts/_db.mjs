import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) { console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local"); process.exit(1); }
export const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
export const ok = ({ data, error }, what) => { if (error) { console.error(`${what}: ${error.message}`); process.exit(1); } return data; };
export { url };
