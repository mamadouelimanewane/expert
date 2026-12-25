import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { CYCLES, controlerVisa, soldesCycle, type Statut } from "@/lib/compta/dossier-revision";
import { controlesRevision } from "@/lib/compta/revision";
import { chargerParametres } from "@/lib/compta/serveur";

export const maxDuration = 60;

// Dossier de révision électronique : une feuille par cycle, soldes N / N-1, anomalies du cycle, visas.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const agr = async (ex: number) => (await prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId, exercice: ex, validee: true }, _sum: { debit: true, credit: true } })).map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 }));
  const [n, n1, feuilles, lignes, ecritures, params] = await Promise.all([
    agr(exercice), agr(exercice - 1),
    prisma.feuilleRevision.findMany({ where: { clientId, exercice } }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { id: true, ecritureId: true, compte: true, debit: true, credit: true, date: true, tiersId: true, lettrage: true, libelle: true }, take: 300000 }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE" }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, origine: true }, take: 100000 }),
    chargerParametres(clientId),
  ]);
  const anomalies = controlesRevision({ lignes, ecritures, brouillons: 0, moisClos: [], moisEcoules: [], maintenant: new Date(), tauxTVA: params.tauxTVA, seuils: params.seuils });
  const ids = [...new Set(feuilles.flatMap((f) => [f.prepareParId, f.reviseParId, f.valideParId]).filter(Boolean))] as string[];
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } });
  const nomU = (id: string | null) => { const x = users.find((y) => y.id === id); return x ? `${x.firstName} ${x.lastName}`.trim() : null; };
  return NextResponse.json({
    cycles: CYCLES.map((c) => {
      const f = feuilles.find((x) => x.cycle === c.code);
      return { code: c.code, libelle: c.libelle, objectifs: c.objectifs, soldes: soldesCycle(n, n1, c.code), anomalies: anomalies.filter((a) => (a.comptes ?? []).some((cp) => c.comptes.test(cp))).map((a) => ({ titre: a.titre, gravite: a.gravite, detail: a.detail })),
        feuille: f ? { ...f, preparePar: nomU(f.prepareParId), revisePar: nomU(f.reviseParId), validePar: nomU(f.valideParId) } : null };
    }),
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("enregistrer"), clientId: zId, exercice: z.number().int(), cycle: z.string(), travaux: z.string().max(10000).optional(), conclusion: z.string().max(4000).optional(), pointsOuverts: z.array(z.string().max(300)).max(50).optional() }),
  z.object({ action: z.literal("visa"), clientId: zId, exercice: z.number().int(), cycle: z.string(), visa: z.enum(["PREPARE", "REVU", "VALIDE", "ROUVRIR"]) }),
]);

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (!CYCLES.some((c) => c.code === b.cycle)) return NextResponse.json({ error: "Cycle inconnu." }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  let f = await prisma.feuilleRevision.findFirst({ where: { clientId: b.clientId, exercice: b.exercice, cycle: b.cycle } });
  if (!f) f = await prisma.feuilleRevision.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, exercice: b.exercice, cycle: b.cycle } });
  if (b.action === "enregistrer") {
    if (f.statut === "VALIDE") return NextResponse.json({ error: "Feuille validée : demandez sa réouverture à un administrateur." }, { status: 409 });
    if (f.statut === "REVU" && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Feuille revue : seuls l'expert et l'administrateur la modifient." }, { status: 403 });
    await prisma.feuilleRevision.update({ where: { id: f.id }, data: { travaux: b.travaux, conclusion: b.conclusion, pointsOuverts: b.pointsOuverts } });
    return NextResponse.json({ ok: true });
  }
  const err = controlerVisa({ statut: f.statut as Statut, prepareParId: f.prepareParId, reviseParId: f.reviseParId }, b.visa, { id: session.id, role: session.role });
  if (err) return NextResponse.json({ error: err }, { status: 403 });
  if (b.visa !== "ROUVRIR" && b.visa !== "PREPARE" && f.pointsOuverts.length && b.visa === "VALIDE") return NextResponse.json({ error: "Des points restent ouverts : soldez-les avant de valider." }, { status: 409 });
  if (b.visa === "PREPARE" && !(f.conclusion ?? "").trim()) return NextResponse.json({ error: "Rédigez la conclusion du cycle avant de viser la préparation." }, { status: 400 });
  const maintenant = new Date();
  const data = b.visa === "PREPARE" ? { statut: "PREPARE", prepareParId: session.id, prepareLe: maintenant }
    : b.visa === "REVU" ? { statut: "REVU", reviseParId: session.id, reviseLe: maintenant }
    : b.visa === "VALIDE" ? { statut: "VALIDE", valideParId: session.id, valideLe: maintenant }
    : { statut: "A_PREPARER", prepareParId: null, prepareLe: null, reviseParId: null, reviseLe: null, valideParId: null, valideLe: null };
  await prisma.feuilleRevision.update({ where: { id: f.id }, data });
  return NextResponse.json({ ok: true });
}
