import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { atteinteObjectifs, noteGlobale, type NoteCritere, type ObjectifEval } from "@/lib/rh/dossier";
import { chargerParametres, droitsSur, personnelDuCabinet } from "@/lib/rh/serveur";

async function charger(id: string) {
  const { session, denied } = await requireStaff();
  if (denied) return { denied };
  if (!/^[0-9a-f]{24}$/.test(id)) return { denied: NextResponse.json({ error: "Identifiant invalide." }, { status: 400 }) };
  const e = await prisma.evaluationRH.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!e) return { denied: NextResponse.json({ error: "Entretien introuvable." }, { status: 404 }) };
  const p = await chargerParametres(session.cabinetId);
  const d = await droitsSur(session, p, e.userId);
  const evaluateur = d.gestion || e.evaluateurId === session.id;
  const interesse = d.soiMeme;
  if (!evaluateur && !(interesse && e.statut !== "BROUILLON")) return { denied: NextResponse.json({ error: "Accès refusé." }, { status: 403 }) };
  return { session, e, p, evaluateur, interesse };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await charger((await params).id);
  if (c.denied) return c.denied;
  const noms = Object.fromEntries((await personnelDuCabinet(c.session.cabinetId)).map((u) => [u.id, u.name || u.email]));
  return NextResponse.json({ evaluation: { ...c.e, nom: noms[c.e.userId] ?? "", evaluateur: noms[c.e.evaluateurId] ?? "" }, role: { evaluateur: c.evaluateur, interesse: c.interesse }, noteMax: c.p.noteMaxEvaluation, atteinte: atteinteObjectifs(c.e.objectifs as ObjectifEval[]) });
}

const critere = z.object({ cle: z.string().max(30), libelle: z.string().max(100), poids: z.number().min(0).max(100), note: z.number().min(0).max(20).nullable(), commentaire: z.string().max(1000).optional() });
const objectif = z.object({ libelle: z.string().trim().min(1).max(300), atteinte: z.number().min(0).max(200).nullable(), commentaire: z.string().max(1000).optional() });
const corps = z.object({
  action: z.enum(["ENREGISTRER", "PARTAGER", "ROUVRIR", "ACCEPTER"]),
  criteres: z.array(critere).max(20).optional(), objectifs: z.array(objectif).max(20).optional(), objectifsSuivants: z.array(objectif).max(20).optional(),
  dateEntretien: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  pointsForts: z.string().max(5000).optional(), axesProgres: z.string().max(5000).optional(),
  souhaitsCollaborateur: z.string().max(5000).optional(), commentaireCollaborateur: z.string().max(5000).optional(),
});

// PATCH : l'évaluateur remplit puis partage ; l'intéressé ajoute ses souhaits et son commentaire, puis atteste en avoir pris connaissance.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await charger((await params).id);
  if (c.denied) return c.denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  const { e, p } = c, b = r.data;
  const noteMax = p.noteMaxEvaluation;
  if (b.criteres?.some((x) => x.note != null && x.note > noteMax)) return NextResponse.json({ error: `Les notes vont de 0 à ${noteMax}.` }, { status: 400 });
  const data: Record<string, unknown> = {};
  if (c.evaluateur && e.statut === "BROUILLON" && ["ENREGISTRER", "PARTAGER"].includes(b.action)) {
    if (b.criteres) { data.criteres = b.criteres; data.noteGlobale = noteGlobale(b.criteres as NoteCritere[]); }
    if (b.objectifs) data.objectifs = b.objectifs;
    if (b.objectifsSuivants) data.objectifsSuivants = b.objectifsSuivants;
    if (b.dateEntretien !== undefined) data.dateEntretien = b.dateEntretien ? new Date(`${b.dateEntretien}T00:00:00Z`) : null;
    if (b.pointsForts !== undefined) data.pointsForts = b.pointsForts;
    if (b.axesProgres !== undefined) data.axesProgres = b.axesProgres;
    if (b.action === "PARTAGER") {
      const crit = (b.criteres ?? e.criteres) as NoteCritere[];
      if (crit.some((x) => x.note == null)) return NextResponse.json({ error: "Notez tous les critères avant de partager." }, { status: 400 });
      data.statut = "PARTAGEE"; data.partageeLe = new Date();
    }
  } else if (c.evaluateur && b.action === "ROUVRIR" && e.statut === "PARTAGEE") {
    data.statut = "BROUILLON"; data.partageeLe = null;
  } else if (c.interesse && e.statut === "PARTAGEE" && ["ENREGISTRER", "ACCEPTER"].includes(b.action)) {
    if (b.souhaitsCollaborateur !== undefined) data.souhaitsCollaborateur = b.souhaitsCollaborateur;
    if (b.commentaireCollaborateur !== undefined) data.commentaireCollaborateur = b.commentaireCollaborateur;
    if (b.action === "ACCEPTER") { data.statut = "ACCEPTEE"; data.accepteeLe = new Date(); }
  } else {
    return NextResponse.json({ error: e.statut === "ACCEPTEE" ? "Entretien clos." : "Action non permise à ce stade." }, { status: 400 });
  }
  const maj = await prisma.evaluationRH.update({ where: { id: e.id }, data });
  if (data.statut) await AuditService.log({ action: "UPDATE", entity: "EVALUATION_RH", entityId: e.id, oldValue: { statut: e.statut }, newValue: { statut: data.statut }, details: `Entretien d'évaluation : ${String(data.statut).toLowerCase()}` });
  return NextResponse.json({ evaluation: maj });
}
