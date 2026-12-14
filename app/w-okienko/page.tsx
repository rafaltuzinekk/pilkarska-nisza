import type { Metadata } from "next";
import { PlaceholderScreen } from "@/components/placeholder-screen";

export const metadata: Metadata = { title: "W Okienko" };

export default function WOkienkoPage() {
  return (
    <PlaceholderScreen
      title="W Okienko"
      message="Wkrótce: 5 nietypowych pytań liczbowych dziennie, bez limitu czasu."
    />
  );
}
