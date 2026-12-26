import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

// GET : dossiers de crédit du cabinet.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const dossiers = await prisma.dossierCredit.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { updatedAt: "desc" }, take: 500, select: { id: true, nom: true, banque: true, objet: true, montant: true, statut: true, pays: true, clientId: true, updatedAt: true } });
  return NextResponse.json({ dossiers });
}

const creation = z.object({
  clientId: z.string().regex(/^[0-9a-f]{24}$/).optional(),
  projetId: z.string().regex(/^[0-9a-f]{24}$/).optional(),
  porteur: z.object({ nom: z.string().trim().min(1).max(160), email: z.string().trim().max(160).optional().default(""), telephone: z.string().trim().max(60).optional().default(""), activite: z.string().trim().max(200).optional().default("") }).optional(),
  pays: z.string().trim().min(2).max(3).optional(),
  objet: z.string().trim().max(300).optional(),
});

// POST : nouveau dossier pour un client du cabinet (activité tirée de ses comptes ou relevés) ou un porteur (fichier déposé).
export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = creation.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  if (!b.clientId && !b.porteur) return NextResponse.json({ error: "Choisissez un client du cabinet ou indiquez le porteur." }, { status: 400 });
  let nom = b.porteur?.nom ?? "", pays = b.pays?.toUpperCase() || "SN", type = "PORTEUR", source = "FICHIER";
  if (b.clientId) {
    const c = await prisma.client.findFirst({ where: { id: b.clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true, country: true, formeJuridique: true } });
    if (!c) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    nom = c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ");
    pays = b.pays?.toUpperCase() || c.country || "SN";
    type = /S\.?A\.?R\.?L|SARL|\bSA\b|SAS|SNC|GIE|SOCI/i.test(c.formeJuridique ?? "") ? "SOCIETE" : "INDIVIDUELLE";
    const ecritures = await prisma.ligneEcriture.count({ where: { clientId: b.clientId, cabinetId: session.cabinetId, validee: true, compte: { startsWith: "5" } } });
    source = ecritures > 0 ? "COMPTA" : "RELEVES";
  }
  if (b.projetId && !(await prisma.projetConseil.findFirst({ where: { id: b.projetId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const d = await prisma.dossierCredit.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId ?? null, projetId: b.projetId ?? null, porteur: b.clientId ? undefined : b.porteur, nom, pays, typeEntreprise: type, source, objet: b.objet ?? "", garanties: [], pieces: {}, redaction: {}, creeParId: session.id } });
  return NextResponse.json({ dossier: { id: d.id } }, { status: 201 });
}
