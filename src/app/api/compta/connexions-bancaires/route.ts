import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { empreinteSecret, nouveauSecret } from "@/lib/banque/connexion";

// Connexions bancaires d'un dossier : création (adresse + secret affiché une seule fois), suspension, nouveau secret.
const base = () => (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://expert-pi.vercel.app").replace(/\/$/, "");

export async function GET(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const connexions = await prisma.connexionBancaire.findMany({ where: { clientId }, select: { id: true, compteBanque: true, banque: true, actif: true, derniereReception: true, operationsRecues: true, createdAt: true }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ connexions: connexions.map((c) => ({ ...c, adresse: `${base()}/api/webhooks/banque/${c.id}` })) });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, banque: z.string().trim().min(1).max(60), compteBanque: z.string().regex(/^5\d{2,10}$/) }),
  z.object({ action: z.literal("basculer"), clientId: zId, id: zId }),
  z.object({ action: z.literal("nouveauSecret"), clientId: zId, id: zId }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (b.action === "creer") {
    const secret = nouveauSecret();
    const c = await prisma.connexionBancaire.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, banque: b.banque, compteBanque: b.compteBanque, secretHash: empreinteSecret(secret) } });
    return NextResponse.json({ id: c.id, adresse: `${base()}/api/webhooks/banque/${c.id}`, secret }, { status: 201 });
  }
  const c = await prisma.connexionBancaire.findFirst({ where: { id: b.id, clientId: b.clientId } });
  if (!c) return NextResponse.json({ error: "Connexion introuvable." }, { status: 404 });
  if (b.action === "basculer") { await prisma.connexionBancaire.update({ where: { id: c.id }, data: { actif: !c.actif } }); return NextResponse.json({ ok: true }); }
  const secret = nouveauSecret();
  await prisma.connexionBancaire.update({ where: { id: c.id }, data: { secretHash: empreinteSecret(secret) } });
  return NextResponse.json({ adresse: `${base()}/api/webhooks/banque/${c.id}`, secret });
}
