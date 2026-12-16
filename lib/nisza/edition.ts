/**
 * Paczka z data/editions/nisza-001.json jako gotowa edycja, wyłącznie do testów.
 * Gra pobiera edycję z GET /api/nisza/today.
 */

import edition001 from "../../data/editions/nisza-001.json";
import type { NiszaEdition } from "./types";

export function getNiszaEdition(): NiszaEdition {
  const edition = edition001 as NiszaEdition;
  return {
    ...edition,
    questions: [...edition.questions].sort((a, b) => a.orderIndex - b.orderIndex),
  };
}
