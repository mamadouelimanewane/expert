import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withPortalClient } from "@/lib/portal-auth";
import { configEffective, LIBELLES } from "@/lib/portail/segments";
import { MARQUE_PIECE_A_RECLAMER } from "@/lib/relances/pieces-manquantes";

// Données du portail client, limitées aux modules que le cabinet a ouverts
// pour ce client (segment TPE, PME ou grande entreprise).

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const response = await withPortalClient(token, async (owner) => {
      const annee = String(new Date().getUTCFullYear());
      const client = await prisma.client.findUnique({
        where: { id: owner.id },
        select: {
          id: true, companyName: true, firstName: true, lastName: true,
          email: true, phone: true, address: true, city: true, country: true,
          sector: true, rccm: true, healthScore: true, rating: true, fiscalRegime: true,
          portalEnabled: true, portalCreatedAt: true, portailConfig: true,
          tpeJournals: { orderBy: { createdAt: "desc" }, take: 20,
            select: { id: true, date: true, libelle: true, entree: true, sortie: true, montant: true, status: true } },
          missions: { where: { status: { notIn: ["COMPLETED", "CANCELLED"] } }, orderBy: { deadline: "asc" }, take: 10,
            select: { id: true, title: true, description: true, status: true, deadline: true } },
          declarations: { orderBy: { dueDate: "desc" }, take: 8,
            select: { id: true, type: true, period: true, dueDate: true, amount: true, status: true, submittedDate: true } },
          documents: { orderBy: { createdAt: "desc" }, take: 50,
            select: { id: true, originalName: true, fileName: true, type: true, status: true, fileUrl: true, createdAt: true } },
          _count: { select: { tpeJournals: true, missions: true, invoices: true, employees: true, consolidationEntities: true } },
        },
      });
      if (!client) return NextResponse.json({ error: "Portail introuvable." }, { status: 404 });

      const portail = configEffective(client.portailConfig, {
        fiscalRegime: client.fiscalRegime, nbSalaries: client._count.employees, nbEntitesConsolidees: client._count.consolidationEntities,
      });
      const actif = new Set(portail.modules);

      // Lectures complémentaires, seulement pour les modules ouverts.
      const complement = (actif.has("pieces_demandees") || actif.has("indicateurs"))
        ? await prisma.client.findUnique({
            where: { id: owner.id },
            select: {
              tpeJournals: {
                where: { OR: [
                  ...(actif.has("pieces_demandees") ? [{ status: "PENDING", imputationNote: { contains: MARQUE_PIECE_A_RECLAMER } }] : []),
                  ...(actif.has("indicateurs") ? [{ status: { not: "REJECTED" }, date: { gte: `${annee}-01-01` } }] : []),
                ] },
                select: { id: true, date: true, libelle: true, montant: true, status: true, imputationNote: true, debitCompte: true, creditCompte: true },
                take: 20000,
              },
            },
          })
        : null;
      const lignes = (complement?.tpeJournals ?? []) as { id: string; date: string; libelle: string; montant: number; status: string; imputationNote: string | null; debitCompte: string; creditCompte: string }[];

      const piecesDemandees = actif.has("pieces_demandees")
        ? lignes.filter((l) => l.status === "PENDING" && l.imputationNote?.includes(MARQUE_PIECE_A_RECLAMER))
            .map((l) => ({ id: l.id, date: l.date, libelle: l.libelle, montant: l.montant }))
            .sort((a, b) => a.date.localeCompare(b.date))
        : [];

      let indicateurs = null;
      if (actif.has("indicateurs")) {
        const mois = new Date().toISOString().slice(0, 7);
        const somme = (filtre: (l: (typeof lignes)[number]) => boolean) => lignes.filter((l) => l.status !== "REJECTED" && l.date.startsWith(annee) && filtre(l)).reduce((s, l) => s + l.montant, 0);
        indicateurs = {
          mois,
          ventesMois: somme((l) => l.creditCompte.startsWith("70") && l.date.startsWith(mois)),
          depensesMois: somme((l) => /^6/.test(l.debitCompte) && l.date.startsWith(mois)),
          ventesAnnee: somme((l) => l.creditCompte.startsWith("70")),
          depensesAnnee: somme((l) => /^6/.test(l.debitCompte)),
        };
      }

      const { portailConfig: _brut, fiscalRegime: _regime, ...reste } = client;
      void _brut; void _regime;
      const vue = {
        ...reste,
        healthScore: actif.has("score") ? client.healthScore : null,
        rating: actif.has("score") ? client.rating : null,
        tpeJournals: actif.has("saisie") || actif.has("indicateurs") ? client.tpeJournals : [],
        missions: actif.has("missions") ? client.missions : [],
        declarations: actif.has("echeances") ? client.declarations : [],
        documents: actif.has("documents")
          ? client.documents.map((document) => ({ ...document, fileUrl: `/api/portal/documents/${document.id}?token=${encodeURIComponent(token)}` }))
          : [],
      };
      return NextResponse.json({ client: vue, portail: { ...portail, libelles: LIBELLES[portail.segment] }, piecesDemandees, indicateurs });
    });
    return response ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
  } catch (error) {
    console.error("Portal API error:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
