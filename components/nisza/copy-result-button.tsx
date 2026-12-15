"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/lib/clipboard";

const FEEDBACK_MS = 2000;

const LABELS = {
  idle: "Kopiuj wynik",
  copied: "Skopiowano!",
  failed: "Nie udało się skopiować",
} as const;

/** Główny przycisk podsumowania: kopiuje wynik i na 2 s potwierdza to napisem. */
export function CopyResultButton({ text }: { text: string }) {
  const [status, setStatus] = useState<keyof typeof LABELS>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    const ok = await copyText(text);
    clearTimeout(timer.current);
    setStatus(ok ? "copied" : "failed");
    timer.current = setTimeout(() => setStatus("idle"), FEEDBACK_MS);
  };

  const Icon = status === "copied" ? Check : Copy;

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-4 text-base font-semibold whitespace-nowrap text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {status !== "failed" && <Icon className="size-[1.125rem]" strokeWidth={2.5} aria-hidden />}
        {LABELS[status]}
      </button>
      <span role="status" className="sr-only">
        {status === "idle" ? "" : LABELS[status]}
      </span>
    </>
  );
}
