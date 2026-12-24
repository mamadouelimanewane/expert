import { NextRequest, NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { parseBody, resetPasswordsSchema } from "@/lib/validation";
import { requireOperateur } from "@/lib/securite/operateur";
import { creerJeton, envoyerLien, lienDefinition } from "@/lib/securite/jetons-compte";
import { journaliser } from "@/lib/securite/connexion";

// Réinitialisation de comptes par un opérateur de la plateforme : un lien de réinitialisation est envoyé
// (ou renvoyé à l'opérateur si la messagerie n'est pas configurée). Aucun mot de passe n'est jamais
// généré ni affiché : seul le titulaire choisit le sien.
export async function POST(req: NextRequest) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, resetPasswordsSchema);
  if (invalid) return invalid;
  const results = [];
  for (const brut of data.emails) {
    const email = brut.trim().toLowerCase();
    const user = await prismaSystem.user.findUnique({ where: { email }, select: { id: true, firstName: true, cabinetId: true } });
    if (!user) { results.push({ email, envoye: false, introuvable: true }); continue; }
    const jeton = await creerJeton(user.id, "REINITIALISATION");
    let envoye = true;
    try { await envoyerLien(email, user.firstName ?? "", jeton, "REINITIALISATION"); } catch { envoye = false; }
    await journaliser("REINITIALISATION_OPERATEUR", email, { cabinetId: user.cabinetId, userId: session.id });
    results.push({ email, envoye, lien: envoye ? undefined : lienDefinition(jeton) });
  }
  return NextResponse.json({ success: true, results });
}
