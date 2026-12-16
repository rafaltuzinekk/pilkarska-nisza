/**
 * Serwerowy klient Supabase. Używa SUPABASE_SECRET_KEY, który omija RLS, więc wolno go
 * importować tylko w kodzie serwera (Route Handlers, Server Components) i w skryptach.
 * Dzięki "server-only" import w komponencie "use client" przerywa build.
 */

import "server-only";
import { createClient } from "@supabase/supabase-js";
import { readSupabaseServerEnv } from "./env";

export function createSupabaseServerClient() {
  const { url, secretKey } = readSupabaseServerEnv(process.env);
  return createClient(url, secretKey, {
    // Klient serwisowy nie ma zalogowanego użytkownika: nie zapisuje ani nie odświeża sesji.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
