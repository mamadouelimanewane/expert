import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { controleAgents } from "@/lib/agents/droits-serveur";
import { appliquerParametrage, proposerParametrage } from "@/lib/agents/equipe-serveur";

export const maxDuration = 60;

// POST { clientId } → propositions (comptes absents du plan, règles d'imputation apprises).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "lancer");
  if (refus) return refus;
  const b = await req.json().catch(() => ({})) as { clientId?: string };
  if (!isObjectId(b.clientId)) return NextResponse.json({ error: "Choisissez un dossier." }, { status: 400 });
  const r = await proposerParametrage({ cabinetId: session.cabinetId!, clientId: b.clientId!, userId: session.id });
  return r ? NextResponse.json(r) : NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
}

// PUT { clientId, comptes, regles } → applique les propositions cochées (administrateurs et experts ; ajouts seulement).
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "configurer");
  if (refus) return refus;
  const b = await req.json().catch(() => ({})) as { clientId?: string; comptes?: { numero: string; intitule: string }[]; regles?: { cle: string; sens: "entree" | "sortie"; compte: string; intitule: string; exemple: string }[] };
  if (!isObjectId(b.clientId)) return NextResponse.json({ error: "Choisissez un dossier." }, { status: 400 });
  const client = await prismaSystem.client.findFirst({ where: { id: b.clientId, cabinetId: session.cabinetId! }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const r = await appliquerParametrage({ cabinetId: session.cabinetId!, clientId: client.id, comptes: Array.isArray(b.comptes) ? b.comptes : [], regles: (Array.isArray(b.regles) ? b.regles : []).filter((x) => x.sens === "entree" || x.sens === "sortie") });
  await prismaSystem.auditLog.create({ data: { cabinetId: session.cabinetId!, userId: session.id, action: "AGENT_PARAMETRAGE_APPLIQUE", entity: "Client", entityId: client.id, details: `${r.comptes} compte(s) et ${r.regles} règle(s) ajoutés par l'agent de paramétrage`, newValue: r } }).catch(() => null);
  return NextResponse.json(r);
}
