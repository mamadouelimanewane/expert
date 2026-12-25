import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { provisionCongesPayes, provisionIFC } from "@/lib/compta/provisions-sociales";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Provisions sociales à la clôture : congés payés (charge à payer extournée) et indemnités de fin de carrière (ajustement du 196).
const salarie = z.object({ nom: z.string().trim().min(1).max(80), salaireMensuel: z.number().min(0), anciennete: z.number().min(0).max(60).default(0), joursAcquis: z.number().min(0).max(120).default(0), joursPris: z.number().min(0).max(120).default(0) });
const schema = z.object({ clientId: zId, exercice: z.number().int(), type: z.enum(["CONGES", "IFC"]), salaries: z.array(salarie).min(1).max(500), tauxCharges: z.number().min(0).max(60).default(0), comptabiliser: z.boolean().default(false) });

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const { comptes } = await chargerParametres(b.clientId);
  const { debut, fin } = await bornesExercice(b.clientId, b.exercice);
  const base = { clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE", journal: "OD", date: fin };
  if (b.type === "CONGES") {
    const calc = provisionCongesPayes(b.salaries, b.tauxCharges);
    if (!b.comptabiliser || !calc.total) return NextResponse.json({ calcul: calc });
    const cle = `CONGES:${b.exercice}`;
    if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Provision pour congés payés déjà passée pour cet exercice.", calcul: calc }, { status: 409 });
    const brut = Math.round(calc.detail.reduce((t, d) => t + d.brut, 0) * 100) / 100, charges = Math.round((calc.total - brut) * 100) / 100;
    const r = await creerEcriture({ ...base, piece: `CP-${b.exercice}`, libelle: `Congés payés acquis non pris au ${fin.toISOString().slice(0, 10)}`, sourceModule: cle, aExtourner: true, lignes: [
      { compte: "661200", libelle: "Congés payés", debit: brut, credit: 0 }, { compte: comptes.chargesAPayer, libelle: "Dettes provisionnées pour congés payés", debit: 0, credit: brut },
      ...(charges ? [{ compte: "664100", libelle: "Charges sociales sur congés payés", debit: charges, credit: 0 }, { compte: "438100", libelle: "Charges sociales à payer sur congés", debit: 0, credit: charges }] : []),
    ] });
    return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" "), calcul: calc }, { status: 400 }) : NextResponse.json({ calcul: calc, ecriture: r.ecriture }, { status: 201 });
  }
  const calc = provisionIFC(b.salaries);
  const existant = await prisma.ligneEcriture.aggregate({ where: { clientId: b.clientId, validee: true, compte: { startsWith: comptes.provisionsRetraite.slice(0, 3) }, date: { lt: debut } }, _sum: { debit: true, credit: true } });
  const solde = Math.round(((existant._sum.credit ?? 0) - (existant._sum.debit ?? 0)) * 100) / 100;
  const ecart = Math.round((calc.total - solde) * 100) / 100;
  if (!b.comptabiliser || !ecart) return NextResponse.json({ calcul: calc, provisionExistante: solde, ajustement: ecart });
  const cle = `IFC:${b.exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Ajustement des indemnités de fin de carrière déjà passé pour cet exercice." }, { status: 409 });
  const lignes = ecart > 0
    ? [{ compte: comptes.dotationsProvisionsExploitation, libelle: "Dotation provision indemnités de fin de carrière", debit: ecart, credit: 0 }, { compte: comptes.provisionsRetraite, libelle: "Provision indemnités de fin de carrière", debit: 0, credit: ecart }]
    : [{ compte: comptes.provisionsRetraite, libelle: "Reprise provision indemnités de fin de carrière", debit: -ecart, credit: 0 }, { compte: "791100", libelle: "Reprise provision indemnités de fin de carrière", debit: 0, credit: -ecart }];
  const r = await creerEcriture({ ...base, piece: `IFC-${b.exercice}`, libelle: "Ajustement de la provision pour indemnités de fin de carrière", sourceModule: cle, lignes });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" "), calcul: calc }, { status: 400 }) : NextResponse.json({ calcul: calc, provisionExistante: solde, ajustement: ecart, ecriture: r.ecriture }, { status: 201 });
}
