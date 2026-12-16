import type { Metadata } from "next";
import { NiszaScreen } from "@/components/nisza/nisza-screen";

export const metadata: Metadata = { title: "Piłkarska Nisza" };

/** Statyczna powłoka; edycję pobiera w przeglądarce NiszaScreen (GET /api/nisza/today). */
export default function NiszaPage() {
  return <NiszaScreen />;
}
