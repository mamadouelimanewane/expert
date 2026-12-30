import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { calculerPaieParametree, controlerParams } from "@/lib/payroll/parametrable";
import { versParams } from "@/lib/payroll/parametrable-serveur";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";
import { AuditService } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
const cot = z.object({ code: z.string().max(20), libelle: z.string().max(160), nature: z.enum(["SOCIAL", "IMPOT"]), assiette: z.enum(["BRUT", "IMPOSABLE"]), plafondMensuel: z.number().min(0).nullable(), tauxSalarial: z.number().min(0).max(100), tauxPatronal: z.number().min(0).max(100), deductibleIR: z.boolean() });
const corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("modifier"), version: z.string().trim().min(2).max(60), cotisations: z.array(cot).max(40), bareme: z.object({ periode: z.enum(["MENSUEL", "ANNUEL"]), tranches: z.array(z.object({ jusqua: z.number().min(0).nullable(), taux: z.number().min(0).max(100) })).max(20), quotient: z.object({ actif: z.boolean(), partBase: z.number().min(0).max(10), partConjoint: z.number().min(0).max(10), partEnfant: z.number().min(0).max(10), partsMax: z.number().min(0).max(20) }) }), options: z.object({ abattementPct: z.number().min(0).max(100), abattementPlafondMensuel: z.number().min(0).nullable(), transportExonereMensuel: z.number().min(0), heuresMensuelles: z.number().min(1).max(400), majorationHeuresSupPct: z.number().min(0).max(300) }), sources: z.array(z.object({ libelle: z.string().max(300), url: z.string().max(500) })).max(20) }),
  z.object({ action: z.literal("valider") }),
  z.object({ action: z.literal("simuler"), entree: z.object({ baseSalary: z.number().min(0).max(1e10), absencesDays: z.number().min(0).max(30), overtimeHours: z.number().min(0).max(300), bonuses: z.number().min(0).max(1e10), transportAllowance: z.number().min(0).max(1e9), maritalStatus: z.string().max(20), childrenCount: z.number().int().min(0).max(20) }) }),
]);

export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = await prisma.parametresPaie.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!p) return NextResponse.json({ error: "Paramètres introuvables." }, { status: 404 });
  const v = versParams(p);
  return NextResponse.json({ ...p, ...v, bloquants: controlerParams(v, v.sources) });
}

// modifier : toute modification repasse les paramètres en brouillon ; valider : expert ou associé, contrôles passés ;
// simuler : calcule un bulletin d'essai, sans rien enregistrer.
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const b = corps.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: erreurZod(b.error) }, { status: 400 });
  const p = await prisma.parametresPaie.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!p) return NextResponse.json({ error: "Paramètres introuvables." }, { status: 404 });
  if (b.data.action === "simuler") return NextResponse.json({ resultat: calculerPaieParametree(versParams(p), b.data.entree) });
  if (b.data.action === "valider") {
    if (!["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "La validation des paramètres de paie est réservée à un expert ou un associé." }, { status: 403 });
    const v = versParams(p);
    const bloquants = controlerParams(v, v.sources);
    if (bloquants.length) return NextResponse.json({ error: bloquants.join(" "), bloquants }, { status: 409 });
    await prisma.parametresPaie.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { statut: "VALIDE", valideParId: session.id, valideLe: new Date() } });
    await AuditService.log({ action: "VALIDATE", entity: "PARAMETRES_PAIE", entityId: id, newValue: { pays: p.pays, version: p.version }, details: `Paramètres de paie ${p.pays} (${p.version}) validés par ${session.name}.` });
    return NextResponse.json({ ok: true });
  }
  const { action: _a, ...data } = b.data;
  await prisma.parametresPaie.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { ...data, statut: "BROUILLON", valideParId: null, valideLe: null } });
  return NextResponse.json({ ok: true, statut: "BROUILLON" });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.parametresPaie.deleteMany({ where: { id, cabinetId: session.cabinetId, statut: "BROUILLON" } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Seuls les brouillons se suppriment ; un jeu validé reste pour la traçabilité des bulletins." }, { status: 409 });
}
