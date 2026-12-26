// Calcul serveur de la liasse d'un dossier : balance → états → flux → concordance (partagé par l'export et l'arrêté des comptes).
import { prisma } from "@/lib/prisma";
import { bornesExercice } from "@/lib/compta/serveur";
import { obtenirBalance } from "./balance-source";
import { genererEtatsFinanciers } from "./syscohada-engine";
import { genererTFT } from "./tft-engine";
import { concordance, donneesLiasseDepuisEtats, resultatDeBalance } from "./liasse-dossier";

const mois = (d: Date) => d.toISOString().slice(0, 7);
const LIBELLE_SOURCE: Record<string, string> = { BALANCE_IMPORTEE: "Balance importée", JOURNAL_COMPTABLE: "Écritures validées du journal comptable", JOURNAL: "Écritures simplifiées déversées" };

export async function calculerLiasseDossier(clientId: string, exercice: number) {
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, firstName: true, lastName: true, ninea: true, nif: true, rccm: true, country: true, address: true, formeJuridique: true } });
  if (!client) return { erreur: "Client introuvable.", statut: 404 } as const;
  const [bN, bN1] = await Promise.all([bornesExercice(clientId, exercice), bornesExercice(clientId, exercice - 1)]);
  const [n, n1] = await Promise.all([obtenirBalance(clientId, mois(bN.fin)), obtenirBalance(clientId, mois(bN1.fin))]);
  if (!n.balance.length) return { erreur: `Aucune écriture validée ni balance importée pour l'exercice ${exercice} : la liasse ne peut pas être produite.`, statut: 404 } as const;
  const etats = genererEtatsFinanciers(n.balance, n1.balance);
  const raisonSociale = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") || "Dossier";
  const liasse = donneesLiasseDepuisEtats(etats, { raisonSociale, nif: client.ninea || client.nif || "", exercice, pays: client.country });
  const ctrl = concordance(etats, liasse, resultatDeBalance(n.balance));
  let tft = null;
  if (etats.controleEquilibre.equilibre && n1.balance.length) {
    tft = genererTFT(etats);
    ctrl.push({ regle: "Flux de trésorerie : trésorerie calculée = trésorerie du bilan", ok: tft.equilibre, detail: `Écart ${Math.round(tft.ecartControle).toLocaleString("fr-FR")}.` });
  } else ctrl.push({ regle: "Flux de trésorerie", ok: false, detail: n1.balance.length ? "Bilan déséquilibré : flux non calculés." : `Pas de balance ${exercice - 1} : le tableau des flux exige l'exercice précédent.` });
  return {
    identification: { raisonSociale, nif: client.ninea || client.nif || "", rccm: client.rccm || "", pays: client.country, adresse: client.address || "", formeJuridique: client.formeJuridique || "", exercice, debut: bN.debut.toISOString().slice(0, 10), fin: bN.fin.toISOString().slice(0, 10), source: LIBELLE_SOURCE[n.source.type] ?? n.source.type },
    etats: { actif: etats.actif, passif: etats.passif, resultat: etats.resultat },
    tft,
    liasse,
    concordance: ctrl,
    anomalies: etats.anomalies,
    balance: n.balance.map((b) => ({ numero: b.numero, intitule: b.intitule, debit: b.debit, credit: b.credit })).sort((a, b) => a.numero.localeCompare(b.numero)),
    balanceN1: n1.balance.map((b) => ({ numero: b.numero, intitule: b.intitule, debit: b.debit, credit: b.credit })),
    comparatif: n1.balance.length > 0,
  };
}
