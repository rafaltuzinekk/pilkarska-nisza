import type { Metadata } from "next";
import { PlaceholderScreen } from "@/components/placeholder-screen";

export const metadata: Metadata = { title: "More / Less" };

export default function MoreLessPage() {
  return (
    <PlaceholderScreen
      title="More / Less"
      message="Wkrótce: 3 kategorie, 15 pojedynków i zgadywanie, która wartość jest większa."
    />
  );
}
