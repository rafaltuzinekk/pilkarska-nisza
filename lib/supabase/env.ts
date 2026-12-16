/**
 * Odczyt i walidacja zmiennych środowiskowych serwerowego klienta Supabase.
 * Osobno od server.ts, żeby dało się to testować bez "server-only".
 */

export interface SupabaseServerEnv {
  url: string;
  secretKey: string;
}

type EnvSource = Readonly<Record<string, string | undefined>>;

/** Zwraca komplet zmiennych albo rzuca błąd z nazwami brakujących (nigdy z wartościami). */
export function readSupabaseServerEnv(env: EnvSource): SupabaseServerEnv {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = env.SUPABASE_SECRET_KEY?.trim();

  if (!url || !secretKey) {
    const missing = [
      !url && "NEXT_PUBLIC_SUPABASE_URL",
      !secretKey && "SUPABASE_SECRET_KEY",
    ].filter(Boolean);
    throw new Error(
      `Brak zmiennych środowiskowych Supabase: ${missing.join(", ")}. ` +
        "Uzupełnij je w pliku .env.local (wzór: .env.example).",
    );
  }
  return { url, secretKey };
}
