// GIE : répartition du résultat de l'exercice entre les membres au prorata de leurs quotes-parts,
// inscrite sur le compte de chaque membre (463, opérations faites en commun et en GIE). Traitement à valider par un praticien.
import { repartitionQuotePart, type Membre } from "@/lib/formes/groupements";
import type { Ligne } from "./journal";

export function resultatJournal(lignes: { compte: string; debit: number; credit: number }[]) {
  return Math.round(-lignes.filter((l) => /^[678]/.test(l.compte)).reduce((s, l) => s + l.debit - l.credit, 0));
}

export function lignesRepartitionGIE(resultat: number, membres: (Membre & { tiersId: string })[], compteMembres: string, exercice: number): { lignes: Ligne[]; erreur: string | null; detail: { nom: string; quotePart: number; montant: number }[] } {
  const rep = repartitionQuotePart(resultat, membres);
  if (!rep.controle.ok) return { lignes: [], erreur: rep.controle.message, detail: rep.lignes };
  if (!resultat) return { lignes: [], erreur: "Résultat nul : rien à répartir.", detail: rep.lignes };
  const tiersDe = new Map(membres.map((m) => [m.nom, m.tiersId]));
  const lib = `Répartition du résultat ${exercice}`;
  const parMembre = rep.lignes.filter((l) => l.montant).map((l) => resultat > 0
    ? { compte: compteMembres, tiersId: tiersDe.get(l.nom) ?? null, libelle: `${lib} — ${l.nom}`.slice(0, 200), debit: 0, credit: l.montant }
    : { compte: compteMembres, tiersId: tiersDe.get(l.nom) ?? null, libelle: `${lib} — ${l.nom}`.slice(0, 200), debit: -l.montant, credit: 0 });
  const contre = resultat > 0 ? { compte: "131000", libelle: lib, debit: resultat, credit: 0 } : { compte: "139000", libelle: lib, debit: 0, credit: -resultat };
  return { lignes: [contre, ...parMembre], erreur: null, detail: rep.lignes };
}
