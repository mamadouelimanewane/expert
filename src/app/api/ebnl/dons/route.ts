import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { registreCsv, vigilanceDons } from "@/lib/ebnl/regles";

const schema = z.object({
  clientId: z.string().min(1), date: z.string().min(8), donateur: z.string().trim().min(1).max(200),
  qualite: z.enum(["PERSONNE_PHYSIQUE", "PERSONNE_MORALE", "ANONYME"]).default("PERSONNE_PHYSIQUE"),
  origine: z.enum(["LOCALE", "ETRANGERE"]).default("LOCALE"), nature: z.enum(["ESPECES", "VIREMENT", "CHEQUE", "MOBILE", "NATURE"]).default("VIREMENT"),
  montant: z.number().positive(), devise: z.string().trim().length(3).default("XOF"), affecte: z.boolean().default(false),
  projetId: z.string().optional().nullable(), objet: z.string().max(300).optional().nullable(), justificatif: z.string().max(300).optional().nullable(),
});

// Registre des donateurs d'un client (SYCEBNL) : liste, export CSV, saisie numérotée.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const dons = await prisma.donRecu.findMany({ where: { clientId }, orderBy: { numero: "asc" }, take: 10000 });
  if (u.searchParams.get("format") === "csv") {
    return new Response(registreCsv(dons), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="registre-donateurs.csv"` } });
  }
  return NextResponse.json({ dons, alertes: vigilanceDons(dons), total: dons.reduce((s, d) => s + (d.devise === "XOF" ? d.montant : 0), 0) });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (p.data.projetId) {
    const pr = await prisma.projetFinance.findFirst({ where: { id: p.data.projetId, clientId: p.data.clientId }, select: { id: true } });
    if (!pr) return NextResponse.json({ error: "Projet introuvable pour ce client." }, { status: 404 });
  }
  // Numérotation continue du registre : on ne supprime jamais une ligne, on l'annule par une contre-ligne.
  const dernier = await prisma.donRecu.findFirst({ where: { clientId: p.data.clientId }, orderBy: { numero: "desc" }, select: { numero: true } });
  const don = await prisma.donRecu.create({ data: { ...p.data, cabinetId: session.cabinetId, numero: (dernier?.numero ?? 0) + 1, date: new Date(p.data.date), devise: p.data.devise.toUpperCase(), affecte: p.data.affecte || !!p.data.projetId } });
  return NextResponse.json({ don }, { status: 201 });
}
