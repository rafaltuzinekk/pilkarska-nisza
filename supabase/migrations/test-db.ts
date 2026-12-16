import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

/** Tylko do testów: prawdziwy PostgreSQL w pamięci (PGlite) z podanymi migracjami, bez Supabase. */
export async function createTestDb(migrations: readonly string[]): Promise<PGlite> {
  const db = await PGlite.create();
  // Role i domyślne uprawnienia do funkcji, jakie Supabase tworzy w każdym projekcie.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public
      grant execute on functions to anon, authenticated, service_role;
  `);
  for (const name of migrations) await db.exec(await readMigration(name));
  return db;
}

export function readMigration(name: string): Promise<string> {
  return readFile(new URL(name, import.meta.url), "utf8");
}
