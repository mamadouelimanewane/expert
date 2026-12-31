import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { droitsDossier } from "@/lib/compta/droits";

// Droits par dossier : saisie, validation, clôture, séparation des tâches.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const equipe = await prisma.user.findMany({ where: { cabinetId: session.cabinetId, role: { in: ["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"] } }, select: { id: true, firstName: true, lastName: true, email: true, role: true }, orderBy: { lastName: "asc" }, take: 300 });
  return NextResponse.json({ droits: await droitsDossier(clientId), equipe: equipe.map((u) => ({ id: u.id, nom: `${u.firstName} ${u.lastName}`.trim(), email: u.email, role: u.role })) });
}

const ids = z.array(zId).max(300);
export async function PUT(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, saisie: ids, validation: ids, cloture: ids, separationTaches: z.boolean(), validationDeuxNiveaux: z.boolean().default(false), seuilSensible: z.number().positive().max(1e13).nullable().default(null), comptesSensibles: z.array(z.string().regex(/^\d{1,8}$/)).max(30).default([]) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, ...droits } = p.data;
  if (!(await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const tous = [...new Set([...droits.saisie, ...droits.validation, ...droits.cloture])];
  if (tous.length && (await prisma.user.count({ where: { id: { in: tous }, cabinetId: session.cabinetId } })) !== tous.length) return NextResponse.json({ error: "Personne inconnue dans le cabinet." }, { status: 400 });
  if (session.role !== "ADMIN" && droits.cloture.length && !droits.cloture.includes(session.id)) return NextResponse.json({ error: "Vous ne pouvez pas vous retirer le droit de clôture : demandez-le à un administrateur." }, { status: 400 });
  const existant = await prisma.parametresCompta.findFirst({ where: { clientId } });
  if (existant) await prisma.parametresCompta.update({ where: { id: existant.id }, data: { droits } });
  else await prisma.parametresCompta.create({ data: { clientId, cabinetId: session.cabinetId, droits } });
  return NextResponse.json({ droits });
}
