import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { alertesPourPortefeuille, joursAvantEcheance, MESURES_LOI_FINANCES } from "@/lib/fiscalite/alertes-loi-finances";
import { clientDuCabinet, profilsDuCabinet } from "@/lib/financement/serveur";

// GET : mesures nouvelles et dossiers concernés, avec le suivi (traité ou non) de chaque alerte.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [profils, suivis] = await Promise.all([
    profilsDuCabinet(session.cabinetId),
    prisma.evaluationClient.findMany({ where: { cabinetId: session.cabinetId, type: "ALERTE_LF" }, select: { clientId: true, cle: true, reponses: true, updatedAt: true } }),
  ]);
  const suivi = new Map(suivis.map((s) => [`${s.cle}|${s.clientId}`, { ...(s.reponses as { traite?: boolean; note?: string }), le: s.updatedAt }]));
  const maintenant = new Date();
  const alertes = alertesPourPortefeuille(profils).map((a) => ({ ...a, suivi: suivi.get(`${a.mesureId}|${a.clientId}`) ?? null }));
  const mesures = MESURES_LOI_FINANCES.map(({ cibler: _c, ...m }) => ({ ...m, joursRestants: joursAvantEcheance(m, maintenant), dossiers: alertes.filter((a) => a.mesureId === m.id).length }));
  return NextResponse.json({ mesures, alertes, dossiersAnalyses: profils.length });
}

const corps = z.object({ mesureId: z.string().max(80), clientId: z.string().regex(/^[0-9a-f]{24}$/i), traite: z.boolean(), note: z.string().trim().max(1000).optional().default("") });

// POST : marquer une alerte comme traitée (ou la rouvrir) pour un dossier.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const { mesureId, clientId, traite, note } = p.data;
  if (!MESURES_LOI_FINANCES.some((m) => m.id === mesureId)) return NextResponse.json({ error: "Mesure inconnue." }, { status: 400 });
  if (!(await clientDuCabinet(session.cabinetId, clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const existant = await prisma.evaluationClient.findFirst({ where: { cabinetId: session.cabinetId, clientId, type: "ALERTE_LF", cle: mesureId }, select: { id: true } });
  const reponses = { traite, note, parId: session.id };
  if (existant) await prisma.evaluationClient.updateMany({ where: { id: existant.id, cabinetId: session.cabinetId }, data: { reponses } });
  else await prisma.evaluationClient.create({ data: { cabinetId: session.cabinetId, clientId, type: "ALERTE_LF", cle: mesureId, reponses, creeParId: session.id } });
  return NextResponse.json({ ok: true });
}
