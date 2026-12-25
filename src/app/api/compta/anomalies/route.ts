import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { datesInhabituelles, doublonsFournisseurs, montantsRondsRepetes, trousNumerotation } from "@/lib/compta/anomalies";
import { bornesExercice } from "@/lib/compta/serveur";

// Contrôles d'anomalies de l'exercice (écritures validées) : signaux à examiner par le réviseur.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const { fin } = await bornesExercice(clientId, exercice);
  const [ecritures, lignes, tiers] = await Promise.all([
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE", NOT: { origine: "A_NOUVEAUX" } }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, createdAt: true, origine: true }, take: 200000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true, tiersId: true, date: true }, take: 400000 }),
    prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, nom: true } }),
  ]);
  const ventes = ecritures.filter((e) => e.journal === "VE" && e.piece).map((e) => e.piece!);
  const dates = datesInhabituelles(ecritures.filter((e) => e.origine !== "MODULE"), fin, 0);
  const nomTiers = new Map(tiers.map((t) => [t.id, t.nom]));
  const ref = (id: string) => { const e = ecritures.find((x) => x.id === id); return e ? `${e.journal}${e.numero ?? ""} du ${e.date.toISOString().slice(0, 10)} (${e.libelle})` : id; };
  return NextResponse.json({
    numerotation: trousNumerotation(ventes),
    weekend: dates.weekend.slice(0, 100).map((e) => ({ id: e.id, ref: ref(e.id) })), nbWeekend: dates.weekend.length,
    tardives: dates.tardives.slice(0, 100).map((e) => ({ id: e.id, ref: ref(e.id), saisieLe: e.createdAt })), nbTardives: dates.tardives.length,
    montantsRonds: montantsRondsRepetes(lignes).slice(0, 50),
    doublons: doublonsFournisseurs(lignes).slice(0, 100).map((d) => ({ ...d, tiers: nomTiers.get(d.tiersId) ?? d.tiersId, refs: d.ecritures.map(ref) })),
  });
}
