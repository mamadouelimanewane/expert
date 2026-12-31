import type { LigneSolde } from "@/lib/compta/balance-dossier";

// Assistant de clôture : points détectés automatiquement dans le dossier pour une fin de période, chacun avec qui doit
// agir et l'écran où le traiter. Règles comptables SYSCOHADA usuelles ; c'est un repérage, l'expert décide.

export type Signal = { code: string; gravite: "BLOQUANT" | "ATTENTION"; titre: string; detail: string; qui: "CABINET" | "CLIENT"; lien: string; montant?: number };

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const somme = (ls: LigneSolde[], f: (l: LigneSolde) => number) => ls.reduce((s, l) => s + f(l), 0);

export function signauxCloture(e: { soldes: LigneSolde[]; brouillons: number; soumises: number; piecesAReclamer: number; periode: string; equilibre: { debit: number; credit: number } | null }): Signal[] {
  const s: Signal[] = [];
  const parPrefixe = (p: string) => e.soldes.filter((l) => l.compte.startsWith(p));
  if (e.equilibre && Math.abs(e.equilibre.debit - e.equilibre.credit) > 1) s.push({ code: "DESEQUILIBRE", gravite: "BLOQUANT", titre: "Balance déséquilibrée", detail: `Écart de ${fcfa(e.equilibre.debit - e.equilibre.credit)} entre débits et crédits.`, qui: "CABINET", lien: "/comptabilite/journal" });
  if (e.brouillons) s.push({ code: "BROUILLONS", gravite: "BLOQUANT", titre: "Écritures en brouillon", detail: `${e.brouillons} écriture(s) de la période ne sont pas validées${e.soumises ? `, dont ${e.soumises} soumise(s) en attente d'un expert` : ""}.`, qui: "CABINET", lien: "/comptabilite/journal" });
  if (e.piecesAReclamer) s.push({ code: "PIECES", gravite: "ATTENTION", titre: "Pièces justificatives manquantes", detail: `${e.piecesAReclamer} opération(s) attendent une pièce du client.`, qui: "CLIENT", lien: "/comptabilite/pieces-a-reclamer" });
  const attente = parPrefixe("47").filter((l) => /^47[1-6]/.test(l.compte));
  const mAttente = somme(attente, (l) => l.soldeDebiteur + l.soldeCrediteur);
  if (mAttente > 0) s.push({ code: "ATTENTE", gravite: "BLOQUANT", titre: "Comptes d'attente non soldés", detail: `${attente.length} compte(s) 471 à 476 portent ${fcfa(mAttente)} à reclasser.`, qui: "CABINET", lien: "/comptabilite/journal", montant: mAttente });
  const caisse = parPrefixe("57").filter((l) => l.soldeCrediteur > 0);
  if (caisse.length) s.push({ code: "CAISSE", gravite: "BLOQUANT", titre: "Caisse créditrice", detail: `Une caisse ne peut pas être négative : ${caisse.map((l) => `${l.compte} (${fcfa(l.soldeCrediteur)})`).join(", ")}. Une sortie est probablement enregistrée sans l'entrée correspondante.`, qui: "CABINET", lien: "/comptabilite/rapprochement-bancaire" });
  const banque = parPrefixe("52").filter((l) => l.soldeCrediteur > 0);
  if (banque.length) s.push({ code: "BANQUE", gravite: "ATTENTION", titre: "Banque créditrice", detail: `${banque.map((l) => l.compte).join(", ")} : découvert de ${fcfa(somme(banque, (l) => l.soldeCrediteur))}. Vérifiez le rapprochement et, si le découvert est réel, son autorisation.`, qui: "CABINET", lien: "/comptabilite/rapprochement-bancaire" });
  const clientsCred = parPrefixe("411").filter((l) => l.soldeCrediteur > 0);
  if (clientsCred.length) s.push({ code: "CLIENTS", gravite: "ATTENTION", titre: "Clients créditeurs", detail: `${clientsCred.length} compte(s) client créditeur(s) pour ${fcfa(somme(clientsCred, (l) => l.soldeCrediteur))} : avances reçues à reclasser (4191) ou règlements mal lettrés.`, qui: "CABINET", lien: "/comptabilite/journal" });
  const fournDeb = parPrefixe("401").filter((l) => l.soldeDebiteur > 0);
  if (fournDeb.length) s.push({ code: "FOURNISSEURS", gravite: "ATTENTION", titre: "Fournisseurs débiteurs", detail: `${fournDeb.length} compte(s) fournisseur débiteur(s) pour ${fcfa(somme(fournDeb, (l) => l.soldeDebiteur))} : avances versées (4091) ou factures non saisies.`, qui: "CLIENT", lien: "/comptabilite/pieces-a-reclamer" });
  if (!e.soldes.some((l) => /^7/.test(l.compte)) && e.soldes.length) s.push({ code: "VENTES", gravite: "ATTENTION", titre: "Aucun produit enregistré", detail: `Pas de compte de classe 7 à fin ${e.periode} : les ventes sont-elles toutes saisies ?`, qui: "CLIENT", lien: "/comptabilite/pieces-a-reclamer" });
  return s.sort((a, b) => (a.gravite === b.gravite ? 0 : a.gravite === "BLOQUANT" ? -1 : 1));
}
