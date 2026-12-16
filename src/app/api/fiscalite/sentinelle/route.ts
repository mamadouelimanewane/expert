import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { analyserDossier, scoreRisque } from "@/lib/fiscalite/sentinelle";
import { chargerPortefeuille } from "@/lib/portefeuille/donnees-dossiers";

// Sentinelle fiscale du portefeuille : chaque dossier client est passé au
// crible des signaux qu'un contrôle relèverait, à partir des écritures, des
// relevés mobile money et des déclarations enregistrés dans Cabinet 360.

export const maxDuration = 60;

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId;
  if (!cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });

  const aujourdHui = new Date();
  const portefeuille = await chargerPortefeuille(cabinetId, aujourdHui);
  const dossiers = portefeuille
    .map((d) => {
      const alertes = analyserDossier(d.donnees);
      return { clientId: d.clientId, nom: d.nom, regime: d.donnees.regime, score: scoreRisque(alertes), alertes };
    })
    .filter((d) => d.alertes.length > 0)
    .sort((a, b) => b.score - a.score);

  return NextResponse.json({ analyse: aujourdHui.toISOString(), dossiersAnalyses: portefeuille.length, dossiers });
}
