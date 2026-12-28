import { refusDemonstration } from "@/lib/api-auth";
import { NextResponse } from "next/server";
import { refusLimite } from "@/lib/saas/abonnement-serveur";
import { estOperateurSession } from "@/lib/ia/compteur";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { AuthService } from "@/lib/auth";

const patchUserSchema = z.object({
  role: z.enum(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT", "CLIENT"]).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await AuthService.requireRole(["ADMIN"]);
  } catch {
    return NextResponse.json({ error: "Accès refusé : rôle administrateur requis" }, { status: 403 });
  }

  { const demo = refusDemonstration(session); if (demo) return demo; }

  const { id } = await context.params;
  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
    }

    if (id === session.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas suspendre votre propre compte administrateur actif." },
        { status: 400 }
      );
    }

    const cible = await prismaSystem.user.findUnique({ where: { id } });
    if (!cible) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    // Cloisonnement cabinet : un admin ne modifie que les comptes de son cabinet
    // Strict : sans cabinet valide des deux côtés et identique, refus (seul un opérateur de plateforme passe outre).
    if (!estOperateurSession(session) && (!session.cabinetId || !cible.cabinetId || cible.cabinetId !== session.cabinetId)) {
      return NextResponse.json({ error: "Compte hors périmètre cabinet." }, { status: 403 });
    }

    // Réactiver un compte, ou faire d'un compte client un collaborateur, consomme une place de l'abonnement.
    const devientCollaborateur = (parsed.data.isActive === true && !cible.isActive && (parsed.data.role ?? cible.role) !== "CLIENT")
      || (cible.role === "CLIENT" && parsed.data.role !== undefined && parsed.data.role !== "CLIENT" && (parsed.data.isActive ?? cible.isActive));
    if (devientCollaborateur) {
      const limite = await refusLimite(cible.cabinetId, "utilisateurs");
      if (limite) return limite;
    }

    const updated = await prismaSystem.user.update({
      where: { id },
      data: {
        ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("[PATCH /api/admin/users/[id]] Error:", error);
    return NextResponse.json({ error: "Erreur serveur lors de la modification." }, { status: 500 });
  }
}
