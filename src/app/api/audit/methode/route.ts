import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { ASSERTIONS, BASES, CYCLES, NIVEAUX, PHASES } from "@/lib/audit/methode";
import { etatMethode, missionAudit } from "@/lib/audit/methode-serveur";
import { refusSiVerrouille } from "@/lib/audit/verrou";
import { erreurZod } from "@/lib/cac/serveur";
import { nomClient, OBJECT_ID } from "@/lib/financement/serveur";
import { AuditService } from "@/lib/audit";

// GET : missions d'audit du cabinet ; avec ?missionId, toute la méthode de la mission.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const missionId = u.searchParams.get("missionId");
  if (!missionId) {
    const m = await prisma.mission.findMany({ where: { cabinetId: session.cabinetId, type: "AUDIT", status: { not: "CANCELLED" } }, select: { id: true, title: true, deadline: true, client: { select: { companyName: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" }, take: 300 });
    return NextResponse.json({ missions: m.map((x) => ({ id: x.id, titre: x.title, client: x.client ? nomClient(x.client) : "", echeance: x.deadline })) });
  }
  if (!OBJECT_ID.test(missionId)) return NextResponse.json({ error: "Mission invalide." }, { status: 400 });
  const ex = Number(u.searchParams.get("exercice"));
  const etat = await etatMethode(session.cabinetId, missionId, ex > 1990 && ex < 2100 ? ex : null, session);
  return etat ? NextResponse.json(etat) : NextResponse.json({ error: "Mission d'audit introuvable." }, { status: 404 });
}

const niveau = z.enum(["FAIBLE", "MOYEN", "ELEVE"]);
const corps = z.object({
  missionId: z.string().regex(/^[0-9a-f]{24}$/i),
  exercice: z.number().int().min(1990).max(2100).optional(),
  seuils: z.object({ base: z.enum(Object.keys(BASES) as [keyof typeof BASES]), montantBase: z.number().min(0).max(1e14), pourcentage: z.number().min(0.1).max(20), pctPlanification: z.number().min(10).max(100), pctInsignifiant: z.number().min(0).max(20), justification: z.string().max(3000) }).optional(),
  risques: z.array(z.object({ cycle: z.enum(CYCLES.map((c) => c.cle) as [string, ...string[]]), risqueInherent: niveau, risqueControle: niveau, assertions: z.array(z.enum(Object.keys(ASSERTIONS) as [string, ...string[]])).max(7), risqueImportant: z.boolean(), commentaire: z.string().max(2000) })).max(20).optional(),
  anomalies: z.array(z.object({ id: z.string().max(40), cycle: z.enum(CYCLES.map((c) => c.cle) as [string, ...string[]]), libelle: z.string().trim().min(1).max(500), montant: z.number().min(-1e14).max(1e14), type: z.enum(["FACTUELLE", "JUGEMENT", "EXTRAPOLEE"]), corrigee: z.boolean(), ajustement: z.array(z.object({ compte: z.string().regex(/^\d{2,12}$/), debit: z.number().min(0), credit: z.number().min(0) })).max(10) })).max(300).optional(),
  budget: z.record(z.enum(Object.keys(PHASES) as [string, ...string[]]), z.record(z.enum(Object.keys(NIVEAUX) as [string, ...string[]]), z.number().min(0).max(10000))).optional(),
  conclusion: z.object({ texte: z.string().max(10000), opinion: z.enum(["", "SANS_RESERVE", "AVEC_RESERVE", "DEFAVORABLE", "IMPOSSIBILITE"]) }).optional(),
});

// PUT : enregistre une ou plusieurs parties de la méthode (refusé si le dossier est verrouillé).
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const { missionId, ...data } = p.data;
  if (!(await missionAudit(session.cabinetId, missionId))) return NextResponse.json({ error: "Mission d'audit introuvable." }, { status: 404 });
  const verrou = await refusSiVerrouille(session.cabinetId, missionId);
  if (verrou) return verrou;
  if (data.anomalies?.some((a) => a.ajustement.length && Math.round(a.ajustement.reduce((s, l) => s + l.debit - l.credit, 0)) !== 0)) return NextResponse.json({ error: "Chaque écriture d'ajustement proposée doit être équilibrée." }, { status: 400 });
  const ex = await prisma.auditPlanification.findFirst({ where: { cabinetId: session.cabinetId, missionId }, select: { id: true, exercice: true } });
  if (ex) await prisma.auditPlanification.updateMany({ where: { id: ex.id, cabinetId: session.cabinetId }, data });
  else await prisma.auditPlanification.create({ data: { cabinetId: session.cabinetId, missionId, exercice: data.exercice ?? new Date().getUTCFullYear() - 1, ...data } });
  await AuditService.log({ action: "UPDATE", entity: "AUDIT_PLANIFICATION", entityId: missionId, newValue: Object.keys(data), details: `Méthode d'audit mise à jour par ${session.name} (${Object.keys(data).join(", ")}).` });
  return NextResponse.json({ ok: true });
}
