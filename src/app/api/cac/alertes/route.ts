import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { ETAPES_ALERTE, etatAlerte, lettreDemandeExplications, regimeDeForme, SOURCES_ALERTE, type EtapeFaite, type RegimeAlerte } from "@/lib/cac/obligations-legales";
import { clientsSousMandat, erreurZod, nomsClients } from "@/lib/cac/serveur";
import { clientDuCabinet } from "@/lib/financement/serveur";

// GET : procédures d'alerte du cabinet, étape suivante, échéance et modèle de lettre.
export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [procedures, mandats, cabinet] = await Promise.all([
    prisma.procedureAlerte.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { ouverteLe: "desc" }, take: 500 }),
    clientsSousMandat(session.cabinetId),
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true } }),
  ]);
  const noms = await nomsClients(session.cabinetId, procedures.map((p) => p.clientId));
  const maintenant = new Date();
  return NextResponse.json({
    etapes: ETAPES_ALERTE, sources: SOURCES_ALERTE,
    mandats: mandats.map((m) => ({ clientId: m.clientId, client: m.client, forme: m.forme, regime: regimeDeForme(m.forme) })),
    procedures: procedures.map((p) => {
      const etapes = (p.etapes as EtapeFaite[] | null) ?? [];
      const regime = p.regime as RegimeAlerte;
      return { ...p, client: noms.get(p.clientId) ?? "Client", etat: etatAlerte(regime, etapes, maintenant),
        lettre: lettreDemandeExplications({ regime, societe: noms.get(p.clientId) ?? "Société", destinataire: regime === "SA" ? "Monsieur ou Madame le Président du conseil d'administration" : "Monsieur ou Madame le Gérant", motif: p.motif, cabinet: cabinet?.raisonSociale || cabinet?.nom || "Le commissaire aux comptes", date: maintenant.toLocaleDateString("fr-FR") }) };
    }),
  });
}

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), motif: z.string().trim().min(1).max(4000), regime: z.enum(["SA", "AUTRE"]).optional() });

// POST : ouvre une procédure d'alerte (expert ou administrateur).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const client = await clientDuCabinet(session.cabinetId, p.data.clientId);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const mandat = await prisma.mandatCac.findFirst({ where: { cabinetId: session.cabinetId, clientId: client.id, statut: "ACTIF" }, select: { id: true } });
  const proc = await prisma.procedureAlerte.create({ data: { cabinetId: session.cabinetId, clientId: client.id, mandatId: mandat?.id ?? null, regime: p.data.regime ?? regimeDeForme(client.formeJuridique), motif: p.data.motif, etapes: [], creeParId: session.id } });
  return NextResponse.json({ procedure: proc }, { status: 201 });
}
