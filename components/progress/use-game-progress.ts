"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseProgress, readRawProgress, subscribeProgress, type Progress } from "@/lib/storage";

/** Na serwerze i podczas hydracji: „jeszcze nie wczytano” — ten sam wynik po obu stronach. */
const getServerSnapshot = () => undefined;

/**
 * Postęp gracza z localStorage, odświeżany po każdym zapisie (`saveDayResult`)
 * i po zmianach w innych kartach.
 *
 * Zwraca `null` przed wczytaniem (prerender Next + hydracja), dzięki czemu HTML z serwera
 * i pierwszy render w przeglądarce są identyczne. Snapshotem jest surowy tekst JSON —
 * porównywany przez wartość, więc nie powoduje zbędnych renderów.
 */
export function useGameProgress(): Progress | null {
  const raw = useSyncExternalStore(subscribeProgress, readRawProgress, getServerSnapshot);
  return useMemo(() => (raw === undefined ? null : parseProgress(raw)), [raw]);
}
