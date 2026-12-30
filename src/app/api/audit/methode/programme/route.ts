import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { CYCLES, proceduresProposees, REPONSE, risqueCombine, type RisqueCycle } from "@/lib/audit/methode";
import { missionAudit } from "@/lib/audit/methode-serveur";
import { refusSiVerrouille } from "@/lib/audit/verrou";
import { AuditService } from "@/lib/audit";

// POST : traduit l'évaluation des risques en programme de travail, dans les sections du dossier de travail.
// Les diligences déjà présentes (même libellé) ne sont pas dupliquées ; rien n'est supprimé.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = z.object({ missionId: z.string().regex(/^[0-9a-f]{24}$/i) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Mission invalide." }, { status: 400 });
  const { missionId } = p.data;
  if (!(await missionAudit(session.cabinetId, missionId))) return NextResponse.json({ error: "Mission d'audit introuvable." }, { status: 404 });
  const verrou = await refusSiVerrouille(session.cabinetId, missionId);
  if (verrou) return verrou;
  const planif = await prisma.auditPlanification.findFirst({ where: { cabinetId: session.cabinetId, missionId }, select: { risques: true } });
  const risques = (Array.isArray(planif?.risques) ? planif!.risques : []) as RisqueCycle[];
  if (!risques.length) return NextResponse.json({ error: "Évaluez d'abord les risques par cycle." }, { status: 400 });
  const sections = await prisma.auditSection.findMany({ where: { cabinetId: session.cabinetId, missionId }, include: { items: { select: { description: true } } } });
  let ordre = sections.reduce((m, s) => Math.max(m, s.order), 0);
  let ajoutees = 0;
  for (const r of risques) {
    const def = CYCLES.find((c) => c.cle === r.cycle);
    if (!def) continue;
    let section = sections.find((s) => s.name.toLowerCase() === def.section.toLowerCase());
    if (!section) {
      const cree = await prisma.auditSection.create({ data: { cabinetId: session.cabinetId, missionId, name: def.section, order: ++ordre, note: `Risque ${risqueCombine(r).toLowerCase()} — ${REPONSE[risqueCombine(r)]}` } });
      section = { ...cree, items: [] };
      sections.push(section);
    }
    const existantes = new Set(section.items.map((i) => i.description.trim().toLowerCase()));
    const nouvelles = proceduresProposees(r).filter((x) => !existantes.has(x.description.trim().toLowerCase()));
    if (nouvelles.length) {
      await prisma.auditChecklistItem.createMany({ data: nouvelles.map((x, i) => ({ cabinetId: session.cabinetId, sectionId: section!.id, description: x.description, assertion: x.assertion, ref: `PRG-${r.cycle}-${section!.items.length + i + 1}` })) });
      nouvelles.forEach((x) => { section!.items.push({ description: x.description }); existantes.add(x.description.toLowerCase()); });
      ajoutees += nouvelles.length;
    }
  }
  await AuditService.log({ action: "CREATE", entity: "AUDIT_PROGRAMME", entityId: missionId, newValue: { ajoutees }, details: `Programme de travail généré depuis l'évaluation des risques par ${session.name} (${ajoutees} diligence(s)).` });
  return NextResponse.json({ ajoutees });
}
