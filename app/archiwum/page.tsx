import type { Metadata } from "next";
import { ArchiveScreen } from "@/components/archive/archive-screen";

export const metadata: Metadata = { title: "Archiwum" };

export default function ArchiwumPage() {
  return <ArchiveScreen />;
}
