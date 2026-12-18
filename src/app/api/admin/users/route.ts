import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { AuthService } from "@/lib/auth";
import { controlerMotDePasse } from "@/lib/securite/regles";

const createUserSchema = z.object({
  firstName: z.string().trim().min(1, "Prénom requis"),
  lastName: z.string().trim().min(1, "Nom requis"),
  email: z.string().trim().email("Email invalide"),
  role: z.enum(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT", "CLIENT"]).default("COLLABORATOR"),
  password: z.string(),
});

// Liste et création des comptes collaborateurs réels du cabinet (modèle User).
// Accès réservé aux administrateurs.
export async function GET() {
  try {
    await AuthService.requireRole(["ADMIN"]);
  } catch {
    return NextResponse.json({ error: "Accès refusé : rôle administrateur requis" }, { status: 403 });
  }

  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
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

    return NextResponse.json({ users });
  } catch (error) {
    console.error("[API admin/users] Error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let session;
  try {
    session = await AuthService.requireRole(["ADMIN"]);
  } catch {
    return NextResponse.json({ error: "Accès refusé : rôle administrateur requis" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données utilisateur invalides." },
        { status: 400 }
      );
    }

    const emailLower = parsed.data.email.toLowerCase();
    // Politique de mots de passe du cabinet (ISO 27001 5.17).
    const manquements = controlerMotDePasse(parsed.data.password, { email: emailLower });
    if (manquements.length) {
      return NextResponse.json({ error: `Mot de passe trop faible : ${manquements.join(" ; ")}.` }, { status: 400 });
    }
    const existant = await prismaSystem.user.findUnique({ where: { email: emailLower } });
    if (existant) {
      return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const cabinetId = /^[0-9a-fA-F]{24}$/.test(session.cabinetId ?? "")
      ? session.cabinetId
      : "6b0c47e2a15805b0c7c69809";

    const created = await prismaSystem.user.create({
      data: {
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        email: emailLower,
        password: passwordHash,
        role: parsed.data.role,
        isActive: true,
        cabinetId,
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

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/users] Error:", error);
    return NextResponse.json({ error: "Erreur serveur lors de l'invitation." }, { status: 500 });
  }
}
