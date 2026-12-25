import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { lignesMiroir, reciprocites, ressemblanceNoms } from "@/lib/compta/multisociete";
import { chargerParametres, creerEcriture } from "@/lib/compta/serveur";
import { refuserSiNonHabilite } from "@/lib/compta/droits";

// Tableau de bord d'un groupe de sociétés : chiffres de chaque société, soldes réciproques, tiers à lier ; liaison des tiers et écritures miroirs.
const nomDe = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) => c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim();

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const exercice = Number(new URL(req.url).searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const g = await prisma.groupeSocietes.findFirst({ where: { id } });
  if (!g) return NextResponse.json({ error: "Groupe introuvable." }, { status: 404 });
  const clients = await prisma.client.findMany({ where: { id: { in: g.societes } }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  const societes = await Promise.all(clients.map(async (c) => {
    const [agr, brouillons, verrou] = await Promise.all([
      prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId: c.id, exercice, validee: true }, _sum: { debit: true, credit: true } }),
      prisma.ecritureComptable.count({ where: { clientId: c.id, exercice, statut: "BROUILLON" } }),
      prisma.periodeVerrouillee.findFirst({ where: { clientId: c.id }, orderBy: { periode: "desc" }, select: { periode: true } }),
    ]);
    const s = (re: RegExp) => agr.filter((x) => re.test(x.compte)).reduce((t, x) => t + (x._sum.debit ?? 0) - (x._sum.credit ?? 0), 0);
    return { id: c.id, nom: nomDe(c), chiffreAffaires: Math.round(-s(/^70/)), resultat: Math.round(-s(/^[678]/)), tresorerie: Math.round(s(/^5/)), brouillons, dernierMoisVerrouille: verrou?.periode ?? null };
  }));
  const tiers = await prisma.tiersComptable.findMany({ where: { clientId: { in: g.societes } }, select: { id: true, clientId: true, nom: true, code: true, compteCollectif: true, societeLieeId: true } });
  const lies = tiers.filter((t) => t.societeLieeId && g.societes.includes(t.societeLieeId));
  const soldes = await Promise.all(lies.map(async (t) => { const a = await prisma.ligneEcriture.aggregate({ where: { clientId: t.clientId, tiersId: t.id, validee: true }, _sum: { debit: true, credit: true } }); return { de: t.clientId, vers: t.societeLieeId!, solde: (a._sum.debit ?? 0) - (a._sum.credit ?? 0) }; }));
  const noms = new Map(societes.map((s) => [s.id, s.nom]));
  const suggestions = tiers.filter((t) => !t.societeLieeId).flatMap((t) => societes.filter((s) => s.id !== t.clientId).map((s) => ({ tiersId: t.id, tiers: t.nom, chez: noms.get(t.clientId) ?? "", societeId: s.id, societe: s.nom, score: ressemblanceNoms(t.nom, s.nom) }))).filter((x) => x.score >= 0.5).sort((a, b) => b.score - a.score).slice(0, 50);
  return NextResponse.json({
    groupe: { id: g.id, nom: g.nom, meneId: g.meneId }, exercice, societes,
    total: { chiffreAffaires: societes.reduce((t, s) => t + s.chiffreAffaires, 0), resultat: societes.reduce((t, s) => t + s.resultat, 0), tresorerie: societes.reduce((t, s) => t + s.tresorerie, 0) },
    reciprocites: reciprocites(soldes).map((p) => ({ ...p, nomA: noms.get(p.a), nomB: noms.get(p.b) })),
    tiersLies: lies.map((t) => ({ id: t.id, nom: t.nom, chez: noms.get(t.clientId), represente: noms.get(t.societeLieeId!) })),
    suggestions,
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("lier"), tiersId: zId, societeLieeId: zId.nullable() }),
  z.object({ action: z.literal("miroir"), ecritureId: zId }),
]);
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const g = await prisma.groupeSocietes.findFirst({ where: { id } });
  if (!g) return NextResponse.json({ error: "Groupe introuvable." }, { status: 404 });
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.action === "lier") {
    const t = await prisma.tiersComptable.findFirst({ where: { id: b.tiersId, clientId: { in: g.societes } } });
    if (!t) return NextResponse.json({ error: "Tiers introuvable dans le groupe." }, { status: 404 });
    if (b.societeLieeId && (!g.societes.includes(b.societeLieeId) || b.societeLieeId === t.clientId)) return NextResponse.json({ error: "La société liée doit être une autre société du groupe." }, { status: 400 });
    await prisma.tiersComptable.update({ where: { id: t.id }, data: { societeLieeId: b.societeLieeId } });
    return NextResponse.json({ ok: true });
  }
  // Écriture miroir : une écriture validée chez A portant sur un tiers qui représente B est proposée en brouillon chez B.
  const e = await prisma.ecritureComptable.findFirst({ where: { id: b.ecritureId, clientId: { in: g.societes } } });
  if (!e || e.statut !== "VALIDEE") return NextResponse.json({ error: "Écriture validée introuvable dans le groupe." }, { status: 404 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: e.id }, select: { compte: true, libelle: true, debit: true, credit: true, tiersId: true } });
  const tiersA = await prisma.tiersComptable.findMany({ where: { id: { in: lignes.map((l) => l.tiersId).filter((x): x is string => !!x) }, societeLieeId: { in: g.societes } } });
  const lien = tiersA[0];
  if (!lien) return NextResponse.json({ error: "Cette écriture ne porte sur aucun tiers lié à une société du groupe." }, { status: 400 });
  const cible = lien.societeLieeId!;
  const refus = await refuserSiNonHabilite(cible, session, "saisie");
  if (refus) return refus;
  const cle = `MIROIR:${e.id}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: cible, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "L'écriture miroir existe déjà chez la société liée." }, { status: 409 });
  const { comptes } = await chargerParametres(cible);
  const nomA = await prisma.client.findFirst({ where: { id: e.clientId }, select: { companyName: true, firstName: true, lastName: true } });
  let miroir = await prisma.tiersComptable.findFirst({ where: { clientId: cible, societeLieeId: e.clientId } });
  const collectif = lien.compteCollectif.startsWith("41") ? comptes.fournisseurs : comptes.clients;
  if (!miroir) {
    const n = await prisma.tiersComptable.count({ where: { clientId: cible } });
    miroir = await prisma.tiersComptable.create({ data: { clientId: cible, cabinetId: session.cabinetId, type: collectif.startsWith("40") ? "FOURNISSEUR" : "CLIENT", code: `GRP${String(n + 1).padStart(4, "0")}`, nom: nomA ? nomDe(nomA) : "Société du groupe", compteCollectif: collectif, societeLieeId: e.clientId } });
  }
  const r = await creerEcriture({ clientId: cible, cabinetId: session.cabinetId, userId: session.id, journal: e.journal === "VE" ? "AC" : e.journal === "AC" ? "VE" : e.journal, date: e.date, piece: e.piece, libelle: `${e.libelle} (miroir)`.slice(0, 200), origine: "MODULE", sourceModule: cle, lignes: lignesMiroir(lignes, { tiersLieA: lien.id, tiersMiroir: miroir.id, comptes }) });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture, societe: cible }, { status: 201 });
}
