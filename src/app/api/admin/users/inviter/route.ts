import { NextResponse } from "next/server";
import { refusLimite } from "@/lib/saas/abonnement-serveur";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, refusDemonstration } from "@/lib/api-auth";
import { creerJeton, envoyerLien, lienDefinition } from "@/lib/securite/jetons-compte";
import { journaliser } from "@/lib/securite/connexion";

// Invitation d'un collaborateur : personne d'autre que lui ne connaît son mot de passe.
const schema = z.object({
  firstName: z.string().trim().min(1, "Prénom requis"),
  lastName: z.string().trim().min(1, "Nom requis"),
  email: z.string().trim().email("Adresse e-mail invalide"),
  role: z.enum(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]).default("COLLABORATOR"),
});

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  { const demo = refusDemonstration(session); if (demo) return demo; }
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Réservé à l'administrateur du cabinet." }, { status: 403 });
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const email = p.data.email.toLowerCase();
  if ((p.data as { role?: string }).role !== "CLIENT") { const limite = await refusLimite(session.cabinetId, "utilisateurs"); if (limite) return limite; }
  const existant = await prismaSystem.user.findUnique({ where: { email }, select: { id: true, cabinetId: true, isActive: true, firstName: true } });
  // Message identique dans tous les cas : il ne révèle pas si l'adresse a un compte dans un autre cabinet.
  if (existant && (existant.cabinetId !== session.cabinetId || existant.isActive)) return NextResponse.json({ error: "Cette adresse ne peut pas être invitée. Si la personne utilise déjà Cabinet 360, demandez-lui une autre adresse ou contactez l'équipe." }, { status: 409 });
  const cabinet = await prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId ?? "" }, select: { nom: true } });
  const user = existant ?? await prismaSystem.user.create({
    data: { ...p.data, email, cabinetId: session.cabinetId, isActive: false, password: await bcrypt.hash(randomBytes(24).toString("base64url"), 12) },
  });
  const jeton = await creerJeton(user.id, "INVITATION");
  let envoye = true;
  try { await envoyerLien(email, p.data.firstName, jeton, "INVITATION", cabinet?.nom); } catch { envoye = false; }
  await journaliser("INVITATION_ENVOYEE", email, { cabinetId: session.cabinetId, userId: session.id });
  // Sans messagerie configurée, l'administrateur transmet lui-même le lien.
  return NextResponse.json({ ok: true, envoye, lien: envoye ? undefined : lienDefinition(jeton) });
}
