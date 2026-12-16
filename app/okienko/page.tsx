import type { Metadata } from "next";
import { OkienkoScreen } from "@/components/okienko/okienko-screen";

export const metadata: Metadata = { title: "W Okienko" };

/** Statyczna powłoka; edycję i postęp gracza pobiera w przeglądarce OkienkoScreen. */
export default function OkienkoPage() {
  return <OkienkoScreen />;
}
