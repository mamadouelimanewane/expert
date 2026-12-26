import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { CYCLES_CI, lettreRecommandations } from "@/lib/compta/controle-interne";
import { evaluationControleInterne } from "@/lib/compta/controle-interne-serveur";

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, firstName: true, lastName: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const { reponses, evaluations } = await evaluationControleInterne(clientId, exercice);
  const dossier = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ");
  return NextResponse.json({ exercice, cycles: CYCLES_CI, reponses: Object.fromEntries(reponses), evaluations, lettre: lettreRecommandations(evaluations, dossier, exercice) });
}

const reponseZ = z.object({ reponse: z.enum(["OUI", "NON", "NA"]), commentaire: z.string().max(1000).optional() });
const schema = z.object({ clientId: zId, exercice: z.number().int(), cycle: z.enum(CYCLES_CI.map((c) => c.code) as [string, ...string[]]), reponses: z.record(z.string().max(8), reponseZ) });

export async function PUT(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  const ids = new Set(CYCLES_CI.find((c) => c.code === b.cycle)!.questions.map((q) => q.id));
  const reponses = Object.fromEntries(Object.entries(b.reponses).filter(([k]) => ids.has(k)));
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const ex = await prisma.questionnaireControleInterne.findFirst({ where: { clientId: b.clientId, exercice: b.exercice, cycle: b.cycle }, select: { id: true } });
  if (ex) await prisma.questionnaireControleInterne.update({ where: { id: ex.id }, data: { reponses, majParId: session.id } });
  else await prisma.questionnaireControleInterne.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, exercice: b.exercice, cycle: b.cycle, reponses, majParId: session.id } });
  return NextResponse.json({ ok: true });
}
