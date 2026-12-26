// Export Excel des états (côté navigateur) : chaque état devient une ou plusieurs feuilles d'un classeur .xlsx.
export type Feuille = { nom: string; lignes: (string | number | null)[][] };

export async function exporterXlsx(fichier: string, feuilles: Feuille[]) {
  const XLSX = await import("xlsx");
  const classeur = XLSX.utils.book_new();
  for (const f of feuilles) {
    const ws = XLSX.utils.aoa_to_sheet(f.lignes);
    ws["!cols"] = (f.lignes[0] ?? []).map((_, i) => ({ wch: Math.min(60, Math.max(10, ...f.lignes.slice(0, 200).map((l) => String(l[i] ?? "").length + 2))) }));
    XLSX.utils.book_append_sheet(classeur, ws, f.nom.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  }
  XLSX.writeFile(classeur, fichier.replace(/[^\p{L}\p{N} ._-]/gu, " ").trim());
}

type Ed = Record<string, unknown>;
/** Lignes des éditions légales (réponse de /api/compta/editions) pour l'export. */
export function feuillesEdition(etat: string, d: Ed): Feuille[] {
  if (etat === "balance") {
    const b = d.balance as { classes: { classe: string; lignes: Record<string, number | string>[]; total: Record<string, number> }[]; total: Record<string, number> };
    const cols = ["ouvertureDebit", "ouvertureCredit", "mouvementDebit", "mouvementCredit", "soldeDebit", "soldeCredit"];
    return [{ nom: "Balance", lignes: [["Compte", "Intitulé", "Ouverture débit", "Ouverture crédit", "Mouvements débit", "Mouvements crédit", "Solde débiteur", "Solde créditeur"], ...b.classes.flatMap((c) => [...c.lignes.map((l) => [l.compte as string, l.intitule as string, ...cols.map((k) => Number(l[k]) || 0)]), [`Total classe ${c.classe}`, "", ...cols.map((k) => c.total[k] ?? 0)]]), ["Total général", "", ...cols.map((k) => b.total[k] ?? 0)]] }];
  }
  if (etat === "grand-livre") {
    const comptes = d.comptes as { compte: string; intitule: string; mouvements: { date: string; journal: string; numero: number | null; piece: string | null; libelle: string; debit: number; credit: number; lettrage: string | null; solde: number }[] }[];
    return [{ nom: "Grand livre", lignes: [["Compte", "Intitulé", "Date", "Journal", "N°", "Pièce", "Libellé", "Débit", "Crédit", "Solde", "Lettrage"], ...comptes.flatMap((c) => c.mouvements.map((m) => [c.compte, c.intitule, String(m.date).slice(0, 10), m.journal, m.numero, m.piece, m.libelle, m.debit, m.credit, m.solde, m.lettrage]))] }];
  }
  if (etat === "journal") {
    const js = d.journaux as { journal: string; ecritures: { numero: number; date: string; piece: string | null; libelle: string; lignes: { compte: string; libelle: string; debit: number; credit: number }[] }[] }[];
    return [{ nom: "Journaux", lignes: [["Journal", "N°", "Date", "Pièce", "Libellé écriture", "Compte", "Libellé ligne", "Débit", "Crédit"], ...js.flatMap((j) => j.ecritures.flatMap((e) => e.lignes.map((l) => [j.journal, e.numero, String(e.date).slice(0, 10), e.piece, e.libelle, l.compte, l.libelle, l.debit, l.credit])))] }];
  }
  if (etat === "centralisateur") return [{ nom: "Centralisateur", lignes: [["Journal", "Mois", "Débit", "Crédit"], ...(d.centralisateur as { journal: string; mois: string; debit: number; credit: number }[]).map((x) => [x.journal, x.mois, x.debit, x.credit])] }];
  if (etat === "tiers") return [{ nom: "Balance des tiers", lignes: [["Code", "Nom", "Compte", "Débit", "Crédit", "Solde débiteur", "Solde créditeur"], ...(d.tiers as { code: string; nom: string; compteCollectif: string; debit: number; credit: number; soldeDebit: number; soldeCredit: number }[]).map((t) => [t.code, t.nom, t.compteCollectif, t.debit, t.credit, t.soldeDebit, t.soldeCredit])] }];
  if (etat === "brouillard") {
    const js = d.journaux as { journal: string; ecritures: { numero: number; date: string; piece: string | null; libelle: string; lignes: { compte: string; libelle: string; debit: number; credit: number }[] }[] }[];
    return [{ nom: "Brouillard", lignes: [["Journal", "Ordre", "Date", "Pièce", "Libellé écriture", "Compte", "Libellé ligne", "Débit", "Crédit"], ...js.flatMap((j) => j.ecritures.flatMap((e) => e.lignes.map((l) => [j.journal, e.numero, String(e.date).slice(0, 10), e.piece, e.libelle, l.compte, l.libelle, l.debit, l.credit])))] }];
  }
  if (etat === "grand-livre-tiers") {
    const ts = d.tiersGL as { code: string; nom: string; mouvements: { date: string; journal: string; numero: number | null; piece: string | null; libelle: string; compte: string; debit: number; credit: number; solde: number; lettrage: string | null }[] }[];
    return [{ nom: "Grand livre des tiers", lignes: [["Code tiers", "Nom", "Date", "Journal", "N°", "Pièce", "Compte", "Libellé", "Débit", "Crédit", "Solde", "Lettrage"], ...ts.flatMap((t) => t.mouvements.map((m) => [t.code, t.nom, String(m.date).slice(0, 10), m.journal, m.numero, m.piece, m.compte, m.libelle, m.debit, m.credit, m.solde, m.lettrage]))] }];
  }
  if (etat === "echeancier") {
    type E = { lignes: { code: string; tiers: string; date: string; echeance: string | null; libelle: string; montant: number; tranche: string }[]; tranches: string[]; totaux: number[]; total: number };
    const f = (nom: string, e: E): Feuille => ({ nom, lignes: [["Code", "Tiers", "Date", "Échéance", "Libellé", "Montant", "Tranche"], ...e.lignes.map((l) => [l.code, l.tiers, String(l.date).slice(0, 10), l.echeance ? String(l.echeance).slice(0, 10) : "", l.libelle, l.montant, l.tranche]), [], ...e.tranches.map((t, i) => ["", "", "", "", t, e.totaux[i]]), ["", "", "", "", "Total", e.total]] });
    return [f("Clients à encaisser", d.clients as E), f("Fournisseurs à payer", d.fournisseurs as E)];
  }
  if (etat === "analytique") {
    const a = d.analytique as { sections: { axe: string; code: string; libelle: string; lignes: { compte: string; intitule: string; debit: number; credit: number; solde: number }[]; charges: number; produits: number; resultat: number }[]; nonVentile: number };
    return [{ nom: "Balance analytique", lignes: [["Axe", "Section", "Compte", "Intitulé", "Débit", "Crédit", "Solde"], ...a.sections.flatMap((s) => [...s.lignes.map((l) => [s.axe, `${s.code} ${s.libelle}`, l.compte, l.intitule, l.debit, l.credit, l.solde]), [s.axe, `${s.code} ${s.libelle}`, "", "Résultat de la section", s.produits, s.charges, s.resultat]]), [], ["", "", "", "Montant non ventilé (charges − produits)", "", "", a.nonVentile]] }];
  }
  if (etat === "immobilisations") {
    const r = d.registre as { code: string; libelle: string; categorie: string; acquisition: string; miseEnService: string | null; valeur: number; residuelle: number; duree: number | null; mode: string; statut: string; cession: string | null; prixCession: number | null }[];
    const t = d.tableau as { compte: string; brutDebut: number; acquisitions: number; sorties: number; brutFin: number; amortDebut: number; dotations: number; reprises: number; amortFin: number }[];
    return [
      { nom: "Registre", lignes: [["Code", "Libellé", "Catégorie", "Acquisition", "Mise en service", "Valeur d'origine", "Valeur résiduelle", "Durée (ans)", "Mode", "Statut", "Cession", "Prix de cession"], ...r.map((x) => [x.code, x.libelle, x.categorie, String(x.acquisition).slice(0, 10), x.miseEnService ? String(x.miseEnService).slice(0, 10) : "", x.valeur, x.residuelle, x.duree, x.mode, x.statut, x.cession ? String(x.cession).slice(0, 10) : "", x.prixCession])] },
      { nom: "Tableau des mouvements", lignes: [["Compte", "Brut début", "Acquisitions", "Sorties", "Brut fin", "Amort. début", "Dotations", "Reprises", "Amort. fin", "Valeur nette"], ...t.map((x) => [x.compte, x.brutDebut, x.acquisitions, x.sorties, x.brutFin, x.amortDebut, x.dotations, x.reprises, x.amortFin, Math.round((x.brutFin - x.amortFin) * 100) / 100])] },
    ];
  }
  return [];
}
