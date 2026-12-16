"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/lib/clipboard";

const FEEDBACK_MS = 2000;

type CopyStatus = "idle" | "copied" | "failed";

interface CopyResultButtonProps {
  text: string;
  label?: string;
}

/** Główny przycisk podsumowania: kopiuje wynik i na 2 s potwierdza to napisem. */
export function CopyResultButton({ text, label = "Kopiuj wynik" }: CopyResultButtonProps) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    const ok = await copyText(text);
    clearTimeout(timer.current);
    setStatus(ok ? "copied" : "failed");
    timer.current = setTimeout(() => setStatus("idle"), FEEDBACK_MS);
  };

  const labels: Record<CopyStatus, string> = {
    idle: label,
    copied: "Skopiowano!",
    failed: "Nie udało się skopiować",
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
        {labels[status]}
      </button>
      <span role="status" className="sr-only">
        {status === "idle" ? "" : labels[status]}
      </span>
    </>
  );
}
