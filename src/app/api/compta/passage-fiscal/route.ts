import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { isDeLExercice } from "@/lib/compta/fiscal-journal";
import { chargerParametres } from "@/lib/compta/serveur";
import { propositionsPassage, totauxPassage, type LignePassage } from "@/lib/compta/passage-fiscal";

// Tableau de passage résultat comptable → résultat fiscal, et simulation de l'impôt sur la base obtenue.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { country: true, sector: true, fiscalRegime: true, optionIS: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { gte: "6", lt: "9" } }, select: { compte: true, libelle: true, debit: true, credit: true }, take: 300000 });
  const enregistre = await prisma.tableauPassageFiscal.findFirst({ where: { clientId, exercice } });
  const saisies = (enregistre?.lignes as LignePassage[] | undefined) ?? [];
  const base = isDeLExercice(lignes, { pays: client.country, secteur: client.sector, regime: client.fiscalRegime });
  const totaux = totauxPassage(base.resultatComptable, saisies);
  const simulation = isDeLExercice(lignes, { pays: client.country, secteur: client.sector, regime: client.fiscalRegime, reintegrations: totaux.reintegrations, deductions: totaux.deductions });
  const dejaRetenues = new Set(saisies.map((s) => `${s.libelle}|${s.compte ?? ""}`));
  const { structure } = await chargerParametres(clientId);
  const regime = structure === "GIE" && !client.optionIS ? "GIE fiscalement transparent : le résultat est imposé chez chaque membre au prorata de sa quote-part, pas au niveau du GIE (sauf option pour l'IS). La simulation ci-dessous est donnée à titre indicatif." : structure === "EBNL" ? "Entité à but non lucratif : l'impôt sur les sociétés ne porte, le cas échéant, que sur les activités lucratives. La simulation ci-dessous est indicative." : null;
  return NextResponse.json({ regime, lignes: saisies, propositions: propositionsPassage(lignes).filter((p) => !dejaRetenues.has(`${p.libelle}|${p.compte ?? ""}`)), totaux, simulation: simulation.simulation, avertissement: simulation.avertissement });
}

const ligne = z.object({ type: z.enum(["REINTEGRATION", "DEDUCTION"]), libelle: z.string().trim().min(1).max(200), compte: z.string().regex(/^\d{2,12}$/).nullable().optional(), montant: z.number().min(0), origine: z.enum(["PROPOSITION", "SAISIE"]).optional() });
export async function PUT(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int(), lignes: z.array(ligne).max(200) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, lignes } = p.data;
  const ex = await prisma.tableauPassageFiscal.findFirst({ where: { clientId, exercice } });
  if (ex) await prisma.tableauPassageFiscal.update({ where: { id: ex.id }, data: { lignes } });
  else await prisma.tableauPassageFiscal.create({ data: { clientId, exercice, lignes, cabinetId: session.cabinetId } });
  return NextResponse.json({ ok: true });
}
