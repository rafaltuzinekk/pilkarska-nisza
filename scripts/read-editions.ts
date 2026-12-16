import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { EditionFile } from "../lib/edition-files";

const EDITIONS_DIR = path.join(process.cwd(), "data", "editions");

/**
 * Pliki JSON jednego trybu, np. prefiks "nisza-" → nisza-001.json, nisza-002.json.
 * Katalog jest wspólny, więc bez prefiksu seed trafiłby na pliki innego trybu.
 */
export async function readEditionFiles(prefix: "nisza-" | "okienko-"): Promise<EditionFile[]> {
  const names = (await readdir(EDITIONS_DIR))
    .filter((n) => n.startsWith(prefix) && n.endsWith(".json"))
    .sort();
  return Promise.all(
    names.map(async (fileName) => {
      const text = await readFile(path.join(EDITIONS_DIR, fileName), "utf8");
      try {
        return { fileName, data: JSON.parse(text) as unknown };
      } catch (error) {
        throw new Error(`${fileName}: niepoprawny JSON (${(error as Error).message})`);
      }
    }),
  );
}
