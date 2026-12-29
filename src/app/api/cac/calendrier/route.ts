import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { calendrierExercice, SOURCES_CALENDRIER } from "@/lib/cac/obligations-legales";
import { clientsSousMandat } from "@/lib/cac/serveur";

// GET : échéances légales des mandats actifs (exercice en cours de clôture et suivant), triées par date.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const mandats = await clientsSousMandat(session.cabinetId);
  const auj = new Date();
  const items = mandats.flatMap((m) => {
    const derniers = m.premierExercice + m.nbExercices - 1;
    return [auj.getUTCFullYear() - 1, auj.getUTCFullYear()].filter((a) => a >= m.premierExercice && a <= derniers).flatMap((annee) => {
      const fin = new Date(Date.UTC(annee, m.moisCloture, 0)).getUTCDate();
      return calendrierExercice(new Date(Date.UTC(annee, m.moisCloture - 1, Math.min(m.jourCloture, fin)))).filter((e) => e.cle !== "CLOTURE").map((e) => ({ ...e, clientId: m.clientId, client: m.client, exercice: annee }));
    });
  });
  const debut = new Date(auj.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
  const fin = new Date(auj.getTime() + 210 * 86_400_000).toISOString().slice(0, 10);
  return NextResponse.json({ sources: SOURCES_CALENDRIER, aujourdHui: auj.toISOString().slice(0, 10), echeances: items.filter((e) => e.date >= debut && e.date <= fin).sort((a, b) => a.date.localeCompare(b.date)) });
}
