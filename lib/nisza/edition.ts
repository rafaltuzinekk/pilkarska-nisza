/**
 * Źródło dziennej edycji Piłkarskiej Niszy. Na razie ta sama paczka mock obowiązuje
 * każdego dnia; później w tym miejscu pobierzemy edycję z Supabase.
 */

import mock from "../../data/editions/nisza-001.json";
import type { NiszaEdition } from "./types";

export function getNiszaEdition(): NiszaEdition {
  const edition = mock as NiszaEdition;
  return {
    ...edition,
    questions: [...edition.questions].sort((a, b) => a.orderIndex - b.orderIndex),
  };
}
