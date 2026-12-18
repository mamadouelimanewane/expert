import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { chiffrer, dechiffrer, empreinteCode, grouper, lienOtpauth, nouveauSecret, nouveauxCodesSecours, verifierTotp } from "@/lib/securite/totp";
import { journaliser } from "@/lib/securite/connexion";
import { ROLES_2FA_OBLIGATOIRE } from "@/lib/securite/regles";

// Activation et gestion de la double authentification du compte connecté.
async function compte(id: string) {
  return prismaSystem.user.findUnique({ where: { id }, select: { id: true, email: true, role: true, cabinetId: true, totpSecret: true, totpActif: true, totpDernierPas: true, totpCodesSecours: true, totpActiveAt: true } });
}

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = await compte(session.id);
  if (!u) return NextResponse.json({ error: "Compte introuvable" }, { status: 404 });
  return NextResponse.json({ actif: u.totpActif, activeLe: u.totpActiveAt, codesRestants: u.totpCodesSecours.length, obligatoire: ROLES_2FA_OBLIGATOIRE.includes(u.role) && process.env.DOUBLE_AUTH_ADMIN !== "facultative", email: u.email });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = await compte(session.id);
  if (!u) return NextResponse.json({ error: "Compte introuvable" }, { status: 404 });
  const corps = (await req.json().catch(() => ({}))) as { action?: string; code?: string };
  const codeValide = () => (u.totpSecret ? verifierTotp(dechiffrer(u.totpSecret), corps.code ?? "", Date.now(), u.totpDernierPas) : null);

  if (corps.action === "preparer") {
    if (u.totpActif) return NextResponse.json({ error: "La double authentification est déjà active." }, { status: 409 });
    const secret = nouveauSecret();
    await prismaSystem.user.update({ where: { id: u.id }, data: { totpSecret: chiffrer(secret), totpDernierPas: null } });
    return NextResponse.json({ secret: grouper(secret), lien: lienOtpauth(secret, u.email) });
  }

  if (corps.action === "activer") {
    if (u.totpActif) return NextResponse.json({ error: "Déjà active." }, { status: 409 });
    const pas = codeValide();
    if (pas == null) return NextResponse.json({ error: "Code incorrect. Vérifiez l'heure du téléphone et saisissez le code affiché." }, { status: 400 });
    const codes = nouveauxCodesSecours();
    await prismaSystem.user.update({ where: { id: u.id }, data: { totpActif: true, totpActiveAt: new Date(), totpDernierPas: pas, totpCodesSecours: codes.map(empreinteCode) } });
    await journaliser("2FA_ACTIVEE", u.email, { cabinetId: u.cabinetId, userId: u.id });
    return NextResponse.json({ actif: true, codesSecours: codes });
  }

  if (corps.action === "codes" || corps.action === "desactiver") {
    if (!u.totpActif) return NextResponse.json({ error: "La double authentification n'est pas active." }, { status: 409 });
    const pas = codeValide();
    if (pas == null) return NextResponse.json({ error: "Code incorrect." }, { status: 400 });
    if (corps.action === "codes") {
      const codes = nouveauxCodesSecours();
      await prismaSystem.user.update({ where: { id: u.id }, data: { totpDernierPas: pas, totpCodesSecours: codes.map(empreinteCode) } });
      return NextResponse.json({ codesSecours: codes });
    }
    if (ROLES_2FA_OBLIGATOIRE.includes(u.role) && process.env.DOUBLE_AUTH_ADMIN !== "facultative") {
      return NextResponse.json({ error: "Obligatoire pour un administrateur : elle ne peut pas être désactivée." }, { status: 403 });
    }
    await prismaSystem.user.update({ where: { id: u.id }, data: { totpActif: false, totpSecret: null, totpDernierPas: null, totpCodesSecours: [], totpActiveAt: null } });
    await journaliser("2FA_DESACTIVEE", u.email, { cabinetId: u.cabinetId, userId: u.id });
    return NextResponse.json({ actif: false });
  }
  return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
}
