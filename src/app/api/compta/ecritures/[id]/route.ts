import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refuserSiNonHabilite } from "@/lib/compta/droits";
import { OBJECT_ID } from "@/lib/compta/ids";
import { controlerEcriture, contrepasser, periodeDe } from "@/lib/compta/journal";
import { creerEcriture, periodesVerrouillees, validerEcriture, assurerJournaux, ligneSchema, controlerReferences, donneesLigne, exerciceDeDate, tracerHistorique } from "@/lib/compta/serveur";

const maj = z.object({ etablissementId: z.string().regex(/^[a-f0-9]{24}$/i).nullable().optional(), journal: z.string().trim().min(1).max(6), date: z.string().min(8), piece: z.string().trim().max(60).nullable().optional(), libelle: z.string().trim().min(1).max(200), lignes: z.array(ligneSchema).min(2).max(200) });

// Modification d'un brouillon (une écriture validée ne se modifie plus : on la contrepasse).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const e = await prisma.ecritureComptable.findFirst({ where: { id } });
  if (!e) return NextResponse.json({ error: "Écriture introuvable." }, { status: 404 });
  if (e.statut === "VALIDEE") return NextResponse.json({ error: "Écriture validée : elle ne se modifie plus, contrepassez-la." }, { status: 409 });
  const refusSaisie = await refuserSiNonHabilite(e.clientId, session, "saisie");
  if (refusSaisie) return refusSaisie;
  const p = maj.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const journaux = (await assurerJournaux(e.clientId, session.cabinetId)).map((j) => j.code);
  const erreurs = controlerEcriture(p.data, await periodesVerrouillees(e.clientId), journaux);
  if (!erreurs.length) erreurs.push(...(await controlerReferences(e.clientId, p.data.lignes)));
  if (erreurs.length) return NextResponse.json({ error: erreurs.join(" "), erreurs }, { status: 400 });
  const date = new Date(p.data.date), exercice = await exerciceDeDate(e.clientId, date);
  await prisma.ecritureComptable.update({ where: { id }, data: { journal: p.data.journal, date, exercice, periode: periodeDe(date), piece: p.data.piece || null, libelle: p.data.libelle, ...(p.data.etablissementId !== undefined ? { etablissementId: p.data.etablissementId } : {}), ...(e.soumiseLe && session.role !== "EXPERT" && session.role !== "ADMIN" ? { soumiseLe: null } : {}) } });
  const avant = await prisma.ligneEcriture.findMany({ where: { ecritureId: id }, select: { compte: true, debit: true, credit: true } });
  await tracerHistorique(id, e.clientId, e.cabinetId, "MODIFICATION", session.id, { avant: { journal: e.journal, date: e.date, libelle: e.libelle, lignes: avant }, apres: { journal: p.data.journal, date: p.data.date, libelle: p.data.libelle, lignes: p.data.lignes.map((l) => ({ compte: l.compte, debit: l.debit, credit: l.credit })) } });
  await prisma.ligneEcriture.deleteMany({ where: { ecritureId: id } });
  await prisma.ligneEcriture.createMany({ data: p.data.lignes.map((l) => donneesLigne(l, { cabinetId: e.cabinetId, clientId: e.clientId, ecritureId: id, exercice, date, libelle: p.data.libelle })) });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const e = await prisma.ecritureComptable.findFirst({ where: { id }, select: { statut: true, clientId: true, cabinetId: true, journal: true, libelle: true, date: true } });
  if (!e) return NextResponse.json({ error: "Écriture introuvable." }, { status: 404 });
  if (e.statut === "VALIDEE") return NextResponse.json({ error: "Une écriture validée ne se supprime pas : contrepassez-la." }, { status: 409 });
  const refusSaisie = await refuserSiNonHabilite(e.clientId, session, "saisie");
  if (refusSaisie) return refusSaisie;
  await tracerHistorique(id, e.clientId, e.cabinetId, "SUPPRESSION", session.id, { journal: e.journal, libelle: e.libelle, date: e.date, lignes: await prisma.ligneEcriture.findMany({ where: { ecritureId: id }, select: { compte: true, debit: true, credit: true } }) });
  await prisma.ligneEcriture.deleteMany({ where: { ecritureId: id } });
  await prisma.ecritureComptable.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}

const action = z.object({ action: z.enum(["valider", "contrepasser", "soumettre", "renvoyer"]), date: z.string().optional(), motif: z.string().trim().max(1000).optional() });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const p = action.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const cible = await prisma.ecritureComptable.findFirst({ where: { id }, select: { clientId: true } });
  if (!cible) return NextResponse.json({ error: "Écriture introuvable." }, { status: 404 });
  if (p.data.action === "soumettre" || p.data.action === "renvoyer") {
    const e = await prisma.ecritureComptable.findFirst({ where: { id } });
    if (!e || e.statut !== "BROUILLON") return NextResponse.json({ error: "Seul un brouillon se soumet ou se renvoie." }, { status: 409 });
    if (p.data.action === "soumettre") {
      const r = await refuserSiNonHabilite(e.clientId, session, "saisie");
      if (r) return r;
      if (e.soumiseLe) return NextResponse.json({ error: "Écriture déjà soumise." }, { status: 409 });
      await prisma.ecritureComptable.update({ where: { id }, data: { soumiseLe: new Date(), soumiseParId: session.id, motifRenvoi: null, renvoyeeLe: null } });
      await tracerHistorique(id, e.clientId, e.cabinetId, "SOUMISSION", session.id, {});
      return NextResponse.json({ ok: true });
    }
    const r = await refuserSiNonHabilite(e.clientId, session, "validation", id);
    if (r) return r;
    if (!p.data.motif || p.data.motif.length < 3) return NextResponse.json({ error: "Indiquez le motif du renvoi." }, { status: 400 });
    await prisma.ecritureComptable.update({ where: { id }, data: { soumiseLe: null, motifRenvoi: p.data.motif, renvoyeeLe: new Date() } });
    await tracerHistorique(id, e.clientId, e.cabinetId, "RENVOI", session.id, { motif: p.data.motif });
    return NextResponse.json({ ok: true });
  }
  const refus = await refuserSiNonHabilite(cible.clientId, session, "validation", p.data.action === "valider" ? id : undefined);
  if (refus) return refus;
  if (p.data.action === "valider") {
    const r = await validerEcriture(id, session.id);
    return "erreur" in r ? NextResponse.json({ error: r.erreur }, { status: 400 }) : NextResponse.json(r);
  }
  const e = await prisma.ecritureComptable.findFirst({ where: { id } });
  if (!e) return NextResponse.json({ error: "Écriture introuvable." }, { status: 404 });
  if (e.statut !== "VALIDEE") return NextResponse.json({ error: "Un brouillon se corrige ou se supprime ; seule une écriture validée se contrepasse." }, { status: 400 });
  if (await prisma.ecritureComptable.findFirst({ where: { contrepasseeDe: id }, select: { id: true } })) return NextResponse.json({ error: "Écriture déjà contrepassée." }, { status: 409 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: id } });
  const r = await creerEcriture({ clientId: e.clientId, cabinetId: e.cabinetId, journal: e.journal, date: p.data.date ?? new Date().toISOString().slice(0, 10), piece: e.piece, libelle: `Contrepassation ${e.journal}${e.numero ?? ""} : ${e.libelle}`, lignes: contrepasser(lignes), valider: true, userId: session.id, origine: "CONTREPASSATION", contrepasseeDe: id });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture }, { status: 201 });
}

// Détail d'une écriture et sa piste d'audit.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const e = await prisma.ecritureComptable.findFirst({ where: { id } });
  if (!e) return NextResponse.json({ error: "Écriture introuvable." }, { status: 404 });
  const historique = await prisma.historiqueEcriture.findMany({ where: { ecritureId: id }, orderBy: { createdAt: "asc" } });
  const auteurs = await prisma.user.findMany({ where: { id: { in: [...new Set(historique.map((h) => h.parId).filter(Boolean))] as string[] } }, select: { id: true, firstName: true, lastName: true, email: true } });
  return NextResponse.json({ ecriture: e, historique: historique.map((h) => ({ ...h, par: (() => { const a = auteurs.find((x) => x.id === h.parId); return a ? `${a.firstName} ${a.lastName}`.trim() || a.email : null; })() })) });
}
