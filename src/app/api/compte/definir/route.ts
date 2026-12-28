import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prismaSystem } from "@/lib/prisma";
import { jetonValide, NON_UTILISE } from "@/lib/securite/jetons-compte";
import { controlerMotDePasse } from "@/lib/securite/regles";
import { effacerEchecs, journaliser } from "@/lib/securite/connexion";
import { motDePasseExpose } from "@/lib/securite/comptes-exposes";

// Vérifie un lien (GET) puis enregistre le mot de passe choisi (POST).
export async function GET(req: Request) {
  const jeton = new URL(req.url).searchParams.get("jeton") ?? "";
  const j = await jetonValide(jeton);
  if (!j) return NextResponse.json({ valide: false }, { status: 404 });
  const u = await prismaSystem.user.findUnique({ where: { id: j.userId }, select: { firstName: true, email: true } });
  return NextResponse.json({ valide: true, type: j.type, prenom: u?.firstName ?? "", email: u?.email ?? "" });
}

export async function POST(req: Request) {
  const { jeton, motDePasse } = (await req.json().catch(() => ({}))) as { jeton?: string; motDePasse?: string };
  const j = await jetonValide(jeton ?? "");
  if (!j) return NextResponse.json({ error: "Ce lien n'est plus valable. Demandez-en un nouveau." }, { status: 410 });
  const u = await prismaSystem.user.findUnique({ where: { id: j.userId } });
  if (!u) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
  const manquements = controlerMotDePasse(motDePasse ?? "", { email: u.email, nom: u.lastName });
  if (manquements.length) return NextResponse.json({ error: `Mot de passe trop faible : ${manquements.join(" ; ")}.` }, { status: 400 });
  // Compte dont l'ancien mot de passe a été exposé : il doit en choisir un différent.
  if (motDePasseExpose(u.email, u.motDePasseChangeLe) && u.password && (await bcrypt.compare(motDePasse!, u.password))) {
    return NextResponse.json({ error: "Choisissez un mot de passe différent de l'ancien : celui-ci a été exposé." }, { status: 400 });
  }
  const utilise = await prismaSystem.jetonCompte.updateMany({ where: { id: j.id, ...NON_UTILISE }, data: { utiliseAt: new Date() } });
  if (utilise.count !== 1) {
    // Double envoi du formulaire (double clic, Entrée + clic) : la première requête a déjà enregistré ce même
    // mot de passe. On confirme au lieu d'afficher une erreur qui laisse croire que rien n'a été enregistré.
    const actuel = await prismaSystem.user.findUnique({ where: { id: u.id }, select: { password: true, isActive: true } });
    if (actuel?.isActive && actuel.password && (await bcrypt.compare(motDePasse!, actuel.password))) return NextResponse.json({ ok: true, email: u.email });
    return NextResponse.json({ error: "Ce lien vient d'être utilisé." }, { status: 410 });
  }
  await prismaSystem.user.update({ where: { id: u.id }, data: { password: await bcrypt.hash(motDePasse!, 12), isActive: true, motDePasseChangeLe: new Date(), sessionsRevoqueesLe: new Date() } });
  await effacerEchecs(u.email);
  await journaliser(j.type === "INVITATION" ? "INVITATION_ACCEPTEE" : "MOT_DE_PASSE_CHANGE", u.email, { cabinetId: u.cabinetId, userId: u.id });
  return NextResponse.json({ ok: true, email: u.email });
}
