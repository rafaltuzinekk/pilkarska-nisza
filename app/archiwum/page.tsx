import type { Metadata } from "next";
import { PlaceholderScreen } from "@/components/placeholder-screen";

export const metadata: Metadata = { title: "Archiwum" };

export default function ArchiwumPage() {
  return (
    <PlaceholderScreen
      title="Archiwum"
      message="Tu znajdziesz zestawy pytań z poprzednich dni. Pierwsze pojawią się po starcie gier."
    />
  );
}
