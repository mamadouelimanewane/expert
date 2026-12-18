import type { Metadata } from "next";
import { MarketingShell } from "@/components/home/MarketingShell";
import { CatalogueOutils } from "./CatalogueOutils";
import { NOMBRE_OUTILS } from "@/lib/catalogue-outils";

export const metadata: Metadata = {
  title: "Les outils de Cabinet 360",
  description: `Les ${NOMBRE_OUTILS} outils de Cabinet 360, module par module : à quoi sert chacun et comment s'en servir.`,
};

export default function OutilsPage() {
  return (
    <MarketingShell>
      <CatalogueOutils />
    </MarketingShell>
  );
}
