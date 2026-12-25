import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { repriseSubvention } from "@/lib/compta/provisions-sociales";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Subventions d'investissement : inscription (D trésorerie ou 449 / C 141) et reprise annuelle au rythme des amortissements (D 141 / C 799).
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [subs, immos, faites] = await Promise.all([
    prisma.subventionInvestissement.findMany({ where: { clientId }, orderBy: { dateOctroi: "desc" } }),
    prisma.fixedAsset.findMany({ where: { clientId }, select: { id: true, code: true, label: true, value: true, residualValue: true, usefulLifeYears: true, depreciationMethod: true, serviceDate: true, purchaseDate: true } }),
    prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { startsWith: "SUBV:" } }, select: { sourceModule: true } }),
  ]);
  const deja = new Set(faites.map((f) => f.sourceModule));
  return NextResponse.json({ immobilisations: immos.map((i) => ({ id: i.id, code: i.code, label: i.label })), subventions: subs.map((s) => {
    const bien = immos.find((i) => i.id === s.fixedAssetId);
    return { ...s, bien: bien ? `${bien.code} ${bien.label}` : null, repriseExercice: bien ? repriseSubvention(s.montant, bien, exercice) : 0, repriseComptabilisee: deja.has(`SUBV:${s.id}:${exercice}`) };
  }) });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, libelle: z.string().trim().min(1).max(120), organisme: z.string().trim().max(80).optional(), montant: z.number().positive(), dateOctroi: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), fixedAssetId: zId.optional(), compteContrepartie: z.string().regex(/^(4|5)\d{2,10}$/).default("449100") }),
  z.object({ action: z.literal("reprises"), clientId: zId, exercice: z.number().int() }),
]);

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const { comptes } = await chargerParametres(b.clientId);
  const base = { clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE" };
  if (b.action === "creer") {
    if (b.fixedAssetId && !(await prisma.fixedAsset.findFirst({ where: { id: b.fixedAssetId, clientId: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Immobilisation introuvable." }, { status: 404 });
    const s = await prisma.subventionInvestissement.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, libelle: b.libelle, organisme: b.organisme ?? null, montant: b.montant, dateOctroi: new Date(`${b.dateOctroi}T00:00:00Z`), fixedAssetId: b.fixedAssetId ?? null } });
    const r = await creerEcriture({ ...base, journal: b.compteContrepartie.startsWith("5") ? "BQ" : "OD", date: s.dateOctroi, piece: `SUBV-${s.id.slice(-6)}`, libelle: `Subvention d'investissement ${b.libelle}`.slice(0, 200), sourceModule: `SUBV:${s.id}:0`, lignes: [{ compte: b.compteContrepartie, libelle: b.libelle, debit: b.montant, credit: 0 }, { compte: comptes.subventionsInvestissement, libelle: b.libelle, debit: 0, credit: b.montant }] });
    return NextResponse.json({ subvention: s, avertissement: r.erreurs?.join(" ") }, { status: 201 });
  }
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  const subs = await prisma.subventionInvestissement.findMany({ where: { clientId: b.clientId, fixedAssetId: { not: null } } });
  let creees = 0; const erreurs: string[] = [];
  for (const s of subs) {
    const cle = `SUBV:${s.id}:${b.exercice}`;
    if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) continue;
    const bien = await prisma.fixedAsset.findFirst({ where: { id: s.fixedAssetId!, clientId: b.clientId } });
    const m = bien ? repriseSubvention(s.montant, bien, b.exercice) : 0;
    if (!m) continue;
    const r = await creerEcriture({ ...base, journal: "OD", date: fin, piece: `REPSUBV-${b.exercice}`, libelle: `Reprise subvention ${s.libelle}`.slice(0, 200), sourceModule: cle, lignes: [{ compte: comptes.subventionsInvestissement, libelle: "Quote-part virée au résultat", debit: m, credit: 0 }, { compte: comptes.reprisesSubventions, libelle: "Quote-part virée au résultat", debit: 0, credit: m }] });
    if (r.erreurs) erreurs.push(`${s.libelle} : ${r.erreurs[0]}`); else creees++;
  }
  return NextResponse.json({ creees, erreurs });
}
