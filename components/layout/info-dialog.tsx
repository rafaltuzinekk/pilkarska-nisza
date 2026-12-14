"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type InfoKind = "profil" | "o-projekcie" | "kontakt" | "archiwum";

const CONTENT: Record<InfoKind, { title: string; body: string[] }> = {
  profil: {
    title: "Profil",
    body: [
      "Logowanie i zapis w chmurze wkrótce.",
      "Do tego czasu twoje wyniki i seria będą zapisywane tylko na tym urządzeniu.",
    ],
  },
  "o-projekcie": {
    title: "O projekcie",
    body: [
      "Piłkarska Nisza to trzy krótkie gry piłkarskie na każdy dzień.",
      "Nowe pytania pojawiają się codziennie o północy czasu polskiego — wszyscy grają w ten sam zestaw.",
    ],
  },
  archiwum: {
    title: "Pełne Archiwum — wkrótce",
    body: [
      "Pytania z poprzednich dni udostępnimy razem z kontami graczy.",
      "Do tego czasu twoje wyniki i seria zapisują się na tym urządzeniu.",
    ],
  },
  kontakt: {
    title: "Kontakt",
    body: [
      "Masz pomysł na pytanie albo widzisz błąd w odpowiedziach?",
      "Adres kontaktowy pojawi się tutaj wkrótce.",
    ],
  },
};

interface InfoDialogProps {
  kind: InfoKind | null;
  onClose: () => void;
}

/** Jeden prosty modal dla Profilu, „O projekcie”, „Kontaktu” i Archiwum — bez osobnych podstron. */
export function InfoDialog({ kind, onClose }: InfoDialogProps) {
  const content = kind ? CONTENT[kind] : null;

  return (
    <Dialog open={kind !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-3 border border-border bg-card p-6 ring-0">
        {content && (
          <DialogHeader className="gap-3">
            <DialogTitle className="font-display text-xl font-bold">{content.title}</DialogTitle>
            <DialogDescription asChild>
              <div className="flex flex-col gap-2 text-[0.9375rem] leading-relaxed">
                {content.body.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            </DialogDescription>
          </DialogHeader>
        )}
      </DialogContent>
    </Dialog>
  );
}
