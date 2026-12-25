import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { depreciationsClients, ecritureCession, tableauImmobilisations } from "@/lib/compta/immobilisations";
import { valeurNetteComptable, type MethodeAmortissement } from "@/lib/amortissement";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Immobilisations reliées au journal : fiches créées depuis les écritures, sorties, tableau ; dépréciation des créances.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [immos, lignes, bornes, params] = await Promise.all([
    prisma.fixedAsset.findMany({ where: { clientId }, orderBy: { code: "asc" }, take: 5000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, validee: true, debit: { gt: 0 }, compte: { gte: "21", lt: "25" } }, select: { id: true, compte: true, libelle: true, debit: true, date: true }, orderBy: { date: "desc" }, take: 1000 }),
    bornesExercice(clientId, exercice),
    chargerParametres(clientId),
  ]);
  const liees = new Set(immos.map((i) => i.ligneEcritureId).filter(Boolean));
  const fin = bornes.fin;
  const creancesAgees = await creancesClientsAgees(clientId, fin);
  return NextResponse.json({
    aCreer: lignes.filter((l) => !liees.has(l.id)),
    immobilisations: immos.map((i) => ({ ...i, vnc: i.usefulLifeYears ? valeurNetteComptable({ valeurOrigine: i.value, dureeAnnees: i.usefulLifeYears, methode: (i.depreciationMethod as MethodeAmortissement) || "LINEAIRE", valeurResiduelle: i.residualValue, dateMiseEnService: i.serviceDate ?? i.purchaseDate }, fin).vnc : i.value })),
    tableau: tableauImmobilisations(immos, bornes.debut, fin),
    creancesAgees,
    tauxTVA: params.tauxTVA,
  });
}


/** Créances clients non lettrées par tiers, avec leur plus forte ancienneté à la date de clôture. */
async function creancesClientsAgees(clientId: string, fin: Date) {
  const clientsLignes = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, lettrage: null, tiersId: { not: null }, compte: { startsWith: "41" } }, select: { tiersId: true, compte: true, debit: true, credit: true, date: true, echeance: true }, take: 50000 });
  const tiers = await prisma.tiersComptable.findMany({ where: { clientId, type: "CLIENT" }, select: { id: true, nom: true } });
  const parTiers = new Map<string, { tiersId: string; nom: string; compte: string; montantTTC: number; jours: number }>();
  for (const l of clientsLignes) {
    const t = tiers.find((x) => x.id === l.tiersId); if (!t) continue;
    const x = parTiers.get(t.id) ?? { tiersId: t.id, nom: t.nom, compte: l.compte, montantTTC: 0, jours: 0 };
    x.montantTTC += l.debit - l.credit;
    if (l.debit > 0) x.jours = Math.max(x.jours, Math.floor((fin.getTime() - (l.echeance ?? l.date).getTime()) / 86_400_000));
    parTiers.set(t.id, x);
  }
  return [...parTiers.values()].filter((c) => c.montantTTC > 0.5 && c.jours > 90).sort((a, b) => b.jours - a.jours);
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creerFiche"), clientId: zId, ligneId: zId, label: z.string().trim().min(1).max(120), category: z.string().trim().min(1).max(60), usefulLifeYears: z.number().int().min(1).max(50), depreciationMethod: z.enum(["LINEAIRE", "DEGRESSIF", "NON_AMORTISSABLE"]), serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  z.object({ action: z.literal("ceder"), clientId: zId, immoId: zId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), prix: z.number().min(0) }),
  z.object({ action: z.literal("depreciations"), clientId: zId, exercice: z.number().int(), tranches: z.array(z.object({ jours: z.number().int().min(30), taux: z.number().min(0).max(100) })).min(1).max(6), exclus: z.array(zId).default([]) }),
]);

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const { comptes, tauxTVA } = await chargerParametres(b.clientId);
  if (b.action === "creerFiche") {
    const l = await prisma.ligneEcriture.findFirst({ where: { id: b.ligneId, clientId: b.clientId, validee: true } });
    if (!l) return NextResponse.json({ error: "Ligne introuvable ou non validée." }, { status: 404 });
    if (await prisma.fixedAsset.findFirst({ where: { ligneEcritureId: l.id }, select: { id: true } })) return NextResponse.json({ error: "Fiche déjà créée pour cette ligne." }, { status: 409 });
    const n = await prisma.fixedAsset.count({ where: { clientId: b.clientId } });
    const f = await prisma.fixedAsset.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, code: `IMM-${String(n + 1).padStart(4, "0")}`, label: b.label, category: b.category, purchaseDate: l.date, value: l.debit, serviceDate: new Date(`${b.serviceDate}T00:00:00Z`), usefulLifeYears: b.depreciationMethod === "NON_AMORTISSABLE" ? null : b.usefulLifeYears, depreciationMethod: b.depreciationMethod, ligneEcritureId: l.id, status: "FOUND" } });
    return NextResponse.json({ immobilisation: f }, { status: 201 });
  }
  if (b.action === "ceder") {
    const i = await prisma.fixedAsset.findFirst({ where: { id: b.immoId, clientId: b.clientId } });
    if (!i) return NextResponse.json({ error: "Immobilisation introuvable." }, { status: 404 });
    if (i.status === "DISPOSED") return NextResponse.json({ error: "Immobilisation déjà sortie." }, { status: 409 });
    const date = new Date(`${b.date}T00:00:00Z`);
    const c = ecritureCession(i, date, b.prix, comptes);
    const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date, piece: `CESSION-${i.code}`, libelle: `${b.prix > 0 ? "Cession" : "Mise au rebut"} ${i.code} ${i.label}`.slice(0, 200), lignes: c.lignes, origine: "MODULE", sourceModule: `CESSION:${i.id}` });
    if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
    await prisma.fixedAsset.update({ where: { id: i.id }, data: { status: "DISPOSED", disposalDate: date, disposalPrice: b.prix } });
    return NextResponse.json({ ecriture: r.ecriture, vnc: c.vnc, plusValue: c.plusValue }, { status: 201 });
  }
  const cle = `DEPRECIATION:${b.exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Dépréciations déjà passées pour cet exercice." }, { status: 409 });
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  const creances = (await creancesClientsAgees(b.clientId, fin)).filter((c) => !b.exclus.includes(c.tiersId));
  const d = depreciationsClients(creances, b.tranches, tauxTVA, comptes);
  if (!d.lignes.length) return NextResponse.json({ error: "Aucune créance à déprécier avec ces tranches." }, { status: 400 });
  const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `DEPREC-${b.exercice}`, libelle: `Dépréciation des créances douteuses ${b.exercice}`, lignes: d.lignes, origine: "MODULE", sourceModule: cle, aExtourner: true });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture, total: d.total, detail: d.detail }, { status: 201 });
}
