/** Zamienia błąd Supabase na wyjątek z informacją, który krok zawiódł. */
export function check(error: { message: string } | null, step: string): void {
  if (error) throw new Error(`${step}: ${error.message}`);
}
