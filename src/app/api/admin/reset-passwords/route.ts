import { NextRequest, NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { parseBody, resetPasswordsSchema } from "@/lib/validation";
import { requireOperateur } from "@/lib/securite/operateur";
import { creerJeton, envoyerLien } from "@/lib/securite/jetons-compte";
import { isEmailSendConfigured } from "@/lib/email-send";
import { journaliser } from "@/lib/securite/connexion";

// Réinitialisation de comptes par un opérateur de la plateforme : un lien de réinitialisation est envoyé au
// titulaire, et à lui seul. Le lien n'est jamais renvoyé à l'opérateur (il permettrait de prendre le compte) ;
// sans messagerie configurée, la réinitialisation est refusée. Aucun mot de passe n'est généré ni affiché.
export async function POST(req: NextRequest) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, resetPasswordsSchema);
  if (invalid) return invalid;
  if (!isEmailSendConfigured()) return NextResponse.json({ error: "Messagerie non configurée : le lien de réinitialisation ne peut être remis qu'au titulaire par e-mail. Le titulaire peut aussi utiliser « Mot de passe oublié »." }, { status: 503 });
  const results = [];
  for (const brut of data.emails) {
    const email = brut.trim().toLowerCase();
    const user = await prismaSystem.user.findUnique({ where: { email }, select: { id: true, firstName: true, cabinetId: true } });
    if (!user) { results.push({ email, envoye: false, introuvable: true }); continue; }
    const jeton = await creerJeton(user.id, "REINITIALISATION");
    let envoye = true;
    try { await envoyerLien(email, user.firstName ?? "", jeton, "REINITIALISATION"); } catch { envoye = false; }
    await journaliser("REINITIALISATION_OPERATEUR", email, { cabinetId: user.cabinetId, userId: session.id });
    results.push({ email, envoye });
  }
  return NextResponse.json({ success: true, results });
}
