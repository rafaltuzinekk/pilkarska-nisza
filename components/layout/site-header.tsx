"use client";

import Link from "next/link";
import { useState } from "react";
import { Archive, Menu, UserRound } from "lucide-react";
import { AppSidebar } from "./app-sidebar";
import { InfoDialog, type InfoKind } from "./info-dialog";

const roundButton =
  "flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring";

export function SiteHeader() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [info, setInfo] = useState<InfoKind | null>(null);

  const openInfo = (kind: InfoKind) => {
    setSidebarOpen(false);
    setInfo(kind);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="mx-auto grid h-16 max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-5">
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Otwórz menu"
              aria-expanded={sidebarOpen}
              className="flex size-10 items-center justify-center rounded-full outline-none transition-colors hover:bg-card focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Menu className="size-6" strokeWidth={2} />
            </button>
          </div>

          <Link
            href="/"
            className="rounded-md font-display text-[1.375rem] leading-none font-extrabold tracking-tight whitespace-nowrap outline-none font-condensed focus-visible:ring-2 focus-visible:ring-ring sm:text-2xl"
          >
            Piłkarska Nisza
          </Link>

          <div className="flex justify-end gap-2">
            <Link href="/archiwum" aria-label="Archiwum" title="Archiwum" className={roundButton}>
              <Archive className="size-[1.125rem]" strokeWidth={2} />
            </Link>
            <button
              type="button"
              onClick={() => setInfo("profil")}
              aria-label="Profil"
              title="Profil"
              className={roundButton}
            >
              <UserRound className="size-[1.125rem]" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      <AppSidebar open={sidebarOpen} onOpenChange={setSidebarOpen} onOpenInfo={openInfo} />
      <InfoDialog kind={info} onClose={() => setInfo(null)} />
    </>
  );
}
