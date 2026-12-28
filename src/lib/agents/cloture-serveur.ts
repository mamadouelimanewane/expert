import { prismaSystem } from "@/lib/prisma";
import { normaliserDateISO } from "@/lib/validation";
import { pieceAReclamer } from "@/lib/relances/pieces-manquantes";
import { completer } from "@/lib/llm";
import { analyserCloture, moisPrecedents, type LigneJournal, type ResultatCloture } from "./cloture";

export type ResultatAgentCloture = ResultatCloture & { synthese?: string | null; client: string };

/** Lance l'agent de clôture sur un dossier et un mois ; enregistre l'exécution. */
export async function lancerAgentCloture(p: { cabinetId: string; clientId: string; periode: string; userId?: string | null; avecSynthese?: boolean; type?: "CLOTURE_MENSUELLE" | "CLOTURE_CONTINUE" }) {
  const { cabinetId, clientId, periode } = p;
  const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  if (!client) return null;
  const nom = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") || "Client";

  const mois = new Set([...moisPrecedents(periode, 6), periode]);
  const brutes = await prismaSystem.tpeJournal.findMany({
    where: { cabinetId, clientId, status: { not: "REJECTED" } },
    select: { date: true, montant: true, debitCompte: true, debitIntitule: true, creditCompte: true, creditIntitule: true, status: true, imputationNote: true },
    orderBy: { createdAt: "desc" },
    take: 20_000,
  });
  const lignes: LigneJournal[] = [];
  for (const b of brutes) {
    const d = normaliserDateISO(b.date);
    if (d && mois.has(d.slice(0, 7))) lignes.push({ ...b, date: d });
  }
  const duMois = lignes.filter((l) => l.date.startsWith(periode));

  const [immos, demandes, declarations, verrou] = await Promise.all([
    prismaSystem.fixedAsset.findMany({ where: { cabinetId, clientId }, select: { label: true, value: true, residualValue: true, usefulLifeYears: true, serviceDate: true, purchaseDate: true, depreciationMethod: true } }),
    prismaSystem.clientRequest.count({ where: { cabinetId, clientId, statut: { in: ["A_ENVOYER", "ENVOYEE", "A_REVOIR"] } } }),
    prismaSystem.taxDeclaration.findMany({ where: { cabinetId, clientId, period: periode, status: { in: ["DRAFT", "PENDING"] } }, select: { type: true, dueDate: true } }),
    prismaSystem.accountingPeriodLock.findFirst({ where: { cabinetId, clientId, periode }, select: { id: true } }),
  ]);

  const resultat = analyserCloture({
    periode,
    lignes,
    immobilisations: immos.map((i) => ({
      libelle: i.label, valeur: i.value, residuelle: i.residualValue, dureeAnnees: i.usefulLifeYears,
      miseEnService: (i.serviceDate ?? i.purchaseDate).toISOString().slice(0, 10), methode: i.depreciationMethod,
    })),
    piecesAReclamer: duMois.filter((l) => pieceAReclamer(l.imputationNote)).length,
    demandesOuvertes: demandes,
    declarationsEnAttente: declarations.map((d) => ({ type: d.type, echeance: d.dueDate.toISOString().slice(0, 10) })),
    periodeVerrouillee: !!verrou,
  });

  let synthese: string | null = null;
  if (p.avecSynthese) {
    try {
      synthese = (await completer(
        "Tu es chef de mission dans un cabinet d'expertise comptable (SYSCOHADA révisé). À partir du constat de clôture mensuelle fourni en JSON, rédige en français une synthèse de 5 lignes maximum pour le collaborateur : ce qui bloque, ce qui est à passer, ce qui mérite une explication du client. N'invente aucun chiffre ; cite seulement ceux du JSON.",
        JSON.stringify({ dossier: nom, ...resultat }),
        { maxTokens: 500, reglesCabinet: true, fonction: "agent-cloture", qualite: "standard", masquer: [nom], contexte: { cabinetId, userId: p.userId ?? null } },
      )).trim();
    } catch (e) {
      synthese = `Synthèse IA indisponible : ${e instanceof Error ? e.message : "erreur"}`;
    }
  }

  const complet: ResultatAgentCloture = { ...resultat, synthese, client: nom };
  await prismaSystem.agentRun.create({
    data: { cabinetId, type: p.type ?? "CLOTURE_MENSUELLE", clientId, periode, resultat: complet as object, statut: "TERMINE", lanceParId: p.userId ?? null },
  });
  return complet;
}
