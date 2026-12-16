/** Wspólne sprawdzanie plików z data/editions/ przed zapisem do bazy (seedy wszystkich trybów). */

/** Plik z data/editions/ po JSON.parse, jeszcze bez gwarancji kształtu. */
export interface EditionFile {
  fileName: string;
  data: unknown;
}

/**
 * Sprawdza wszystkie pliki naraz i zwraca edycje posortowane po numerze.
 * Rzuca jeden błąd z pełną listą problemów, więc zły plik zatrzymuje seed przed zapisem.
 * `validateFile` zwraca listę błędów; pusta lista oznacza, że dane mają kształt `T`.
 */
export function collectEditions<T extends { editionNumber: number; dateKey: string }>(
  files: readonly EditionFile[],
  validateFile: (data: unknown) => string[],
): T[] {
  if (files.length === 0) throw new Error("Brak plików edycji do wczytania");

  const errors: string[] = [];
  const editions: T[] = [];
  const numberOwners = new Map<number, string>();
  const dateOwners = new Map<string, string>();

  for (const { fileName, data } of files) {
    const fileErrors = validateFile(data);
    if (fileErrors.length > 0) {
      errors.push(...fileErrors.map((e) => `${fileName}: ${e}`));
      continue;
    }
    const edition = data as T;

    const sameNumber = numberOwners.get(edition.editionNumber);
    if (sameNumber) {
      errors.push(`${fileName}: numer edycji ${edition.editionNumber} jest już w pliku ${sameNumber}`);
    }
    const sameDate = dateOwners.get(edition.dateKey);
    if (sameDate) errors.push(`${fileName}: data ${edition.dateKey} jest już w pliku ${sameDate}`);

    numberOwners.set(edition.editionNumber, fileName);
    dateOwners.set(edition.dateKey, fileName);
    editions.push(edition);
  }

  if (errors.length > 0) {
    throw new Error(`Walidacja edycji nie przeszła:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }
  return editions.sort((a, b) => a.editionNumber - b.editionNumber);
}
