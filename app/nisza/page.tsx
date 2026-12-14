import type { Metadata } from "next";
import { NiszaScreen } from "@/components/nisza/nisza-screen";
import { getNiszaEdition } from "@/lib/nisza/edition";

export const metadata: Metadata = { title: "Piłkarska Nisza" };

export default function NiszaPage() {
  return <NiszaScreen edition={getNiszaEdition()} />;
}
