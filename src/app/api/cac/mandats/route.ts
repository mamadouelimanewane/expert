import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { dureeParDefaut, echeancesMandat, normaliserForme } from "@/lib/cac/regles";

// Portefeuille des mandats de commissariat aux comptes et leurs échéances.

type MandatLigne = { id: string; clientId: string; role: string; coCommissaire: string | null; dateNomination: Date | null; premierExercice: number; nbExercices: number; moisCloture: number; jourCloture: number; honorairesAnnuels: number | null; associeSignataire: string | null; statut: string; notes: string | null };

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const mandats = (await prisma.mandatCac.findMany({ orderBy: { premierExercice: "desc" }, take: 1000 })) as MandatLigne[];
  const clients = mandats.length ? await prisma.client.findMany({ where: { id: { in: [...new Set(mandats.map((m) => m.clientId))] } }, select: { id: true, companyName: true, firstName: true, lastName: true, formeJuridique: true } }) : [];
  const nom = new Map<string, { nom: string; forme: string | null }>(clients.map((c: { id: string; companyName: string | null; firstName: string | null; lastName: string | null; formeJuridique: string | null }) => [c.id, { nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim(), forme: c.formeJuridique }]));
  const aujourdHui = new Date();
  const lignes = mandats.map((m) => ({ ...m, client: nom.get(m.clientId)?.nom ?? "Client supprimé", forme: nom.get(m.clientId)?.forme ?? null, echeances: echeancesMandat(m, aujourdHui) }));
  const actifs = lignes.filter((l) => l.statut === "ACTIF");
  return NextResponse.json({
    mandats: lignes,
    synthese: {
      actifs: actifs.length,
      honoraires: actifs.reduce((s, l) => s + (l.honorairesAnnuels ?? 0), 0),
      rapportsSous60Jours: actifs.filter((l) => l.echeances.prochain && l.echeances.prochain.rapports.getTime() - aujourdHui.getTime() < 60 * 86_400_000 && l.echeances.prochain.rapports > aujourdHui).length,
      renouvellements: actifs.filter((l) => l.echeances.renouvellementAPreparer).length,
    },
  });
}

export async function POST(request: Request) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const clientId = typeof b?.clientId === "string" && /^[a-f0-9]{24}$/i.test(b.clientId) ? b.clientId : "";
  const client = clientId ? await prisma.client.findUnique({ where: { id: clientId }, select: { id: true, formeJuridique: true } }) : null;
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const annee = new Date().getFullYear();
  const premierExercice = typeof b!.premierExercice === "number" && b!.premierExercice >= 1990 && b!.premierExercice <= annee + 2 ? Math.round(b!.premierExercice) : annee;
  const nbExercices = typeof b!.nbExercices === "number" && b!.nbExercices >= 1 && b!.nbExercices <= 12 ? Math.round(b!.nbExercices) : dureeParDefaut(normaliserForme(client.formeJuridique));
  const mois = typeof b!.moisCloture === "number" && b!.moisCloture >= 1 && b!.moisCloture <= 12 ? Math.round(b!.moisCloture) : 12;
  const jour = typeof b!.jourCloture === "number" && b!.jourCloture >= 1 && b!.jourCloture <= 31 ? Math.round(b!.jourCloture) : new Date(Date.UTC(2001, mois, 0)).getUTCDate();
  const s = (x: unknown, max = 200) => (typeof x === "string" && x.trim() ? x.trim().slice(0, max) : null);
  const mandat = await prisma.mandatCac.create({
    data: {
      clientId, role: ["TITULAIRE", "SUPPLEANT", "CO_COMMISSAIRE"].includes(String(b!.role)) ? String(b!.role) : "TITULAIRE",
      coCommissaire: s(b!.coCommissaire), dateNomination: typeof b!.dateNomination === "string" && !Number.isNaN(Date.parse(b!.dateNomination)) ? new Date(b!.dateNomination) : null,
      organeNomination: s(b!.organeNomination), premierExercice, nbExercices, moisCloture: mois, jourCloture: jour,
      honorairesAnnuels: typeof b!.honorairesAnnuels === "number" && b!.honorairesAnnuels >= 0 ? b!.honorairesAnnuels : null,
      associeSignataire: s(b!.associeSignataire), notes: s(b!.notes, 2000),
    },
    select: { id: true },
  });
  return NextResponse.json({ id: mandat.id }, { status: 201 });
}
