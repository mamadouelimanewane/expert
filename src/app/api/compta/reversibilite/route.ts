import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";

export const maxDuration = 300;

/**
 * Export de réversibilité : toutes les données comptables d'un dossier, dans un fichier JSON lisible et documenté.
 * Le dossier peut ainsi être repris ailleurs sans dépendre de l'application. Réservé à l'expert et à l'administrateur.
 */
const TABLES = [
  ["exercices", "exerciceComptable"], ["journaux", "journalComptable"], ["planComptableDossier", "compteDossier"], ["parametres", "parametresCompta"],
  ["ecritures", "ecritureComptable"], ["lignesEcritures", "ligneEcriture"], ["historiqueEcritures", "historiqueEcriture"], ["commentairesEcritures", "commentaireEcriture"],
  ["periodesVerrouillees", "periodeVerrouillee"], ["tiers", "tiersComptable"], ["immobilisations", "fixedAsset"], ["emprunts", "empruntComptable"],
  ["subventionsInvestissement", "subventionInvestissement"], ["sectionsAnalytiques", "sectionAnalytique"], ["budgets", "budgetComptable"], ["budgetsTresorerie", "budgetTresorerie"],
  ["modelesEcritures", "modeleEcriture"], ["abonnementsEcritures", "abonnementEcriture"], ["reglesBancaires", "regleBancaire"], ["lignesRelevesBancaires", "ligneReleveBancaire"], ["rapprochements", "rapprochementJournal"],
  ["provisionsRisques", "provisionRisque"], ["engagementsHorsBilan", "engagementHorsBilan"], ["notesAnnexes", "noteAnnexeSaisie"], ["tableauxPassageFiscal", "tableauPassageFiscal"],
  ["declarationsFiscales", "taxDeclaration"], ["feuillesRevision", "feuilleRevision"], ["ajustementsRevision", "ajustementRevision"], ["demandesConfirmation", "demandeConfirmation"],
  ["archivesExercices", "archiveExercice"], ["situationsPubliees", "situationPubliee"],
] as const;

type Delegue = { findMany: (a: { where: { clientId: string }; take: number }) => Promise<unknown[]> };

export async function GET(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const donnees: Record<string, unknown[]> = {};
  const comptes: Record<string, number> = {};
  const absentes: string[] = [];
  for (const [nom, modele] of TABLES) {
    const d = (prisma as unknown as Record<string, Delegue | undefined>)[modele];
    if (!d?.findMany) { absentes.push(nom); continue; }
    try {
      const lignes = await d.findMany({ where: { clientId }, take: 1_000_000 });
      donnees[nom] = lignes; comptes[nom] = lignes.length;
    } catch { absentes.push(nom); }
  }
  const contenu = {
    format: "cabinet360-reversibilite",
    version: 1,
    exporteLe: new Date().toISOString(),
    exportePar: session.email ?? session.id,
    dossier: client,
    description: "Données comptables complètes du dossier. Montants en monnaie de tenue (francs CFA sauf mention). Les écritures (ecritures) portent leurs lignes dans lignesEcritures (champ ecritureId). Statut VALIDEE = écriture numérotée et intangible.",
    comptes,
    tablesNonExportees: absentes,
    donnees,
  };
  const nom = (client.companyName || client.id).replace(/[^\p{L}\p{N} _-]/gu, " ").trim().slice(0, 60);
  return new NextResponse(JSON.stringify(contenu, null, 1), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="reversibilite-${new Date().toISOString().slice(0, 10)}.json"; filename*=UTF-8''${encodeURIComponent(`reversibilite-${nom}-${new Date().toISOString().slice(0, 10)}.json`)}` } });
}
