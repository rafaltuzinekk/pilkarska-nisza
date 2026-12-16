"use client";

import { useCallback, useEffect, useState } from "react";
import { findNiszaSessionId } from "@/lib/nisza/session";
import { loadOkienkoDay, type OkienkoDay } from "@/lib/okienko/client-api";

interface LoadResult {
  /** Dzień i numer próby, których dotyczy wynik; inny niż bieżący = trwa ładowanie. */
  requestKey: string;
  /** `null`, gdy pobranie się nie udało. */
  data: OkienkoDay | null;
}

export interface OkienkoDayState {
  status: "loading" | "error" | "ready";
  data: OkienkoDay | null;
  /** Pobiera edycję i postęp od nowa. */
  reload: () => void;
}

/**
 * Edycja i postęp gracza z API dla dnia `dateKey` (`null` = jeszcze nieznany). Pobierane raz
 * na dzień: powrót na stronę (Next ukrywa ją i ponownie uruchamia efekty) zostawia wczytane
 * dane, żeby nie przerwać trwającej gry. Bez postępu nie wiadomo, od którego pytania zacząć,
 * więc awaria /result to też błąd wczytania (ale nie 404, patrz fetchOkienkoResult).
 */
export function useOkienkoDay(dateKey: string | null): OkienkoDayState {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);

  const requestKey = dateKey === null ? null : `${dateKey}:${attempt}`;
  const current = result !== null && result.requestKey === requestKey ? result : null;
  const isLoaded = current !== null;

  useEffect(() => {
    if (requestKey === null || isLoaded) return;
    let active = true;
    loadOkienkoDay(findNiszaSessionId())
      .catch(() => null)
      .then((data) => {
        if (active) setResult({ requestKey, data });
      });
    return () => {
      active = false;
    };
  }, [requestKey, isLoaded]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    status: current === null ? "loading" : current.data === null ? "error" : "ready",
    data: current?.data ?? null,
    reload,
  };
}
