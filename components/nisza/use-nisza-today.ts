"use client";

import { useCallback, useEffect, useState } from "react";
import type { NiszaSubmitResponse, NiszaTodayResponse } from "@/lib/nisza/api";
import { fetchNiszaToday } from "@/lib/nisza/client-api";
import { applyLiveStats } from "@/lib/nisza/live-stats";

interface LoadResult {
  /** Dzień i numer próby, których dotyczy wynik; inny niż bieżący = trwa ładowanie. */
  requestKey: string;
  /** `null`, gdy pobranie się nie udało. */
  data: NiszaTodayResponse | null;
}

export interface NiszaToday {
  status: "loading" | "error" | "ready";
  data: NiszaTodayResponse | null;
  /** Pobiera edycję od nowa. */
  reload: () => void;
  /** Wstawia statystyki otrzymane po zapisaniu wyniku. */
  applyStats: (editionId: string, stats: NiszaSubmitResponse) => void;
}

/**
 * Edycja Niszy z API dla dnia `dateKey` (`null` = jeszcze nieznany). Pobierana raz na dzień:
 * zmiana dnia pobiera nową, a powrót na stronę (Next ukrywa ją i ponownie uruchamia efekty)
 * zostawia wczytane dane, żeby nie przerwać trwającej gry.
 */
export function useNiszaToday(dateKey: string | null): NiszaToday {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);

  const requestKey = dateKey === null ? null : `${dateKey}:${attempt}`;
  const current = result !== null && result.requestKey === requestKey ? result : null;
  const isLoaded = current !== null;

  useEffect(() => {
    if (requestKey === null || isLoaded) return;
    let active = true;
    fetchNiszaToday()
      .catch(() => null)
      .then((data) => {
        if (active) setResult({ requestKey, data });
      });
    return () => {
      active = false;
    };
  }, [requestKey, isLoaded]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const applyStats = useCallback((editionId: string, stats: NiszaSubmitResponse) => {
    setResult((prev) => {
      if (!prev?.data || prev.data.editionId !== editionId) return prev;
      return {
        ...prev,
        data: {
          ...prev.data,
          totalPlayers: stats.totalPlayers,
          edition: applyLiveStats(prev.data.edition, stats),
        },
      };
    });
  }, []);

  return {
    status: current === null ? "loading" : current.data === null ? "error" : "ready",
    data: current?.data ?? null,
    reload,
    applyStats,
  };
}
