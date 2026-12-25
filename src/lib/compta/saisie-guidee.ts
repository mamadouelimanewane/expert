// Saisie guidée : l'écriture complète à partir de quelques champs (facture d'achat ou de vente,
// règlement, dépense de caisse), et application des modèles d'écriture.
import type { Ligne } from "./journal";
import { COMPTES_PAR_DEFAUT, type ComptesDossier } from "./parametres";

export type TypeGuide = "ACHAT" | "VENTE" | "REGLEMENT_CLIENT" | "REGLEMENT_FOURNISSEUR" | "DEPENSE_CAISSE" | "NOTE_DE_FRAIS" | "EFFET_A_RECEVOIR" | "REMISE_ESCOMPTE" | "EFFET_A_PAYER" | "COTISATION" | "DON" | "SUBVENTION_EXPLOITATION" | "CONTRIBUTION_MEMBRES";
export const JOURNAL_GUIDE: Record<TypeGuide, string> = { ACHAT: "AC", VENTE: "VE", REGLEMENT_CLIENT: "BQ", REGLEMENT_FOURNISSEUR: "BQ", DEPENSE_CAISSE: "CA", NOTE_DE_FRAIS: "OD", EFFET_A_RECEVOIR: "OD", REMISE_ESCOMPTE: "BQ", EFFET_A_PAYER: "OD", COTISATION: "BQ", DON: "BQ", SUBVENTION_EXPLOITATION: "BQ", CONTRIBUTION_MEMBRES: "BQ" };
const r2 = (n: number) => Math.round(n * 100) / 100;

export type EntreeGuidee = {
  type: TypeGuide;
  libelle: string;
  /** Montant saisi : TTC par défaut, HT si `montantEstHT` */
  montant: number;
  montantEstHT?: boolean;
  tauxTVA?: number; // en %, 18 par défaut pour achats et ventes, 0 pour règlements
  compteGestion?: string; // charge ou produit : 6011…, 7011…
  compteTresorerie?: string; // 521100, 571100…
  tiers?: { id: string; compteCollectif: string } | null;
  echeance?: string | null;
  /** Retenue à la source opérée sur un achat (BRS, loyer, non-résident) : taux en %, sur le HT */
  retenue?: { type: string; taux: number } | null;
  /** Encaissement d'un client public qui retient la TVA : montant saisi = facture TTC */
  tvaRetenueParClient?: boolean;
  /** Escompte de règlement (accordé au client ou obtenu du fournisseur), ou agios d'une remise à l'escompte */
  escompte?: number;
  /** Comptes par défaut du dossier (paramètres) */
  comptes?: Partial<ComptesDossier>;
};

/** HT, TVA et TTC à partir d'un montant et d'un taux, arrondis au franc près côté TVA. */
export function ventilerTVA(montant: number, taux: number, estHT: boolean) {
  const ht = estHT ? montant : r2(montant / (1 + taux / 100));
  const tva = r2(Math.round(ht * taux) / 100);
  return { ht: r2(estHT ? montant : montant - tva), tva, ttc: r2(estHT ? montant + tva : montant) };
}

export function lignesGuidees(e: EntreeGuidee): Ligne[] {
  const taux = e.tauxTVA ?? (e.type === "ACHAT" || e.type === "VENTE" || e.type === "DEPENSE_CAISSE" || e.type === "NOTE_DE_FRAIS" ? 18 : 0);
  const esc = r2(Math.max(0, Math.min(e.escompte ?? 0, e.montant)));
  const { ht, tva, ttc } = ventilerTVA(e.montant, taux, !!e.montantEstHT);
  const lib = e.libelle;
  const k = { ...COMPTES_PAR_DEFAUT, ...e.comptes };
  const tiers = (defaut: string) => ({ compte: e.tiers?.compteCollectif ?? defaut, tiersId: e.tiers?.id ?? null, echeance: e.echeance ?? null });
  switch (e.type) {
    case "ACHAT": {
      const ret = e.retenue && e.retenue.taux > 0 ? r2(Math.round(ht * e.retenue.taux) / 100) : 0;
      if (ret) return [{ compte: e.compteGestion || k.achats, libelle: lib, debit: ht, credit: 0 }, ...(tva ? [{ compte: k.tvaDeductible, libelle: `TVA ${lib}`, debit: tva, credit: 0 }] : []), { ...tiers(k.fournisseurs), libelle: lib, debit: 0, credit: r2(ttc - ret) }, { compte: k.retenuesSource, libelle: `Retenue ${e.retenue!.type} ${e.retenue!.taux} % ${lib}`, debit: 0, credit: ret }];
      return [{ compte: e.compteGestion || k.achats, libelle: lib, debit: ht, credit: 0 }, ...(tva ? [{ compte: k.tvaDeductible, libelle: `TVA ${lib}`, debit: tva, credit: 0 }] : []), { ...tiers(k.fournisseurs), libelle: lib, debit: 0, credit: ttc }];
    }
    case "VENTE":
      return [{ ...tiers(k.clients), libelle: lib, debit: ttc, credit: 0 }, { compte: e.compteGestion || k.ventes, libelle: lib, debit: 0, credit: ht }, ...(tva ? [{ compte: k.tvaCollectee, libelle: `TVA ${lib}`, debit: 0, credit: tva }] : [])];
    case "REGLEMENT_CLIENT":
      if (e.tvaRetenueParClient) {
        const v = ventilerTVA(e.montant, e.tauxTVA || 18, false);
        return [{ compte: e.compteTresorerie || k.banque, libelle: lib, debit: v.ht, credit: 0 }, { compte: k.tvaRetenueClients, libelle: `TVA retenue par le client ${lib}`, debit: v.tva, credit: 0 }, { ...tiers(k.clients), echeance: null, libelle: lib, debit: 0, credit: v.ttc }];
      }
      return [{ compte: e.compteTresorerie || k.banque, libelle: lib, debit: r2(e.montant - esc), credit: 0 }, ...(esc ? [{ compte: k.escomptesAccordes, libelle: `Escompte accordé ${lib}`, debit: esc, credit: 0 }] : []), { ...tiers(k.clients), echeance: null, libelle: lib, debit: 0, credit: r2(e.montant) }];
    case "REGLEMENT_FOURNISSEUR":
      return [{ ...tiers(k.fournisseurs), echeance: null, libelle: lib, debit: r2(e.montant), credit: 0 }, { compte: e.compteTresorerie || k.banque, libelle: lib, debit: 0, credit: r2(e.montant - esc) }, ...(esc ? [{ compte: k.escomptesObtenus, libelle: `Escompte obtenu ${lib}`, debit: 0, credit: esc }] : [])];
    case "COTISATION":
    case "DON":
    case "SUBVENTION_EXPLOITATION":
    case "CONTRIBUTION_MEMBRES": {
      const produit = e.compteGestion || { COTISATION: "701100", DON: "704100", SUBVENTION_EXPLOITATION: "713100", CONTRIBUTION_MEMBRES: "758100" }[e.type];
      return [{ compte: e.compteTresorerie || k.banque, libelle: lib, debit: r2(e.montant), credit: 0 }, { compte: produit, libelle: lib, debit: 0, credit: r2(e.montant) }];
    }
    case "NOTE_DE_FRAIS":
      return [{ compte: e.compteGestion || "625100", libelle: lib, debit: ht, credit: 0 }, ...(tva ? [{ compte: k.tvaDeductible, libelle: `TVA ${lib}`, debit: tva, credit: 0 }] : []), { ...tiers(k.personnel), libelle: `Note de frais à rembourser ${lib}`, debit: 0, credit: ttc }];
    case "EFFET_A_RECEVOIR":
      return [{ compte: k.effetsARecevoir, tiersId: e.tiers?.id ?? null, echeance: e.echeance ?? null, libelle: `Effet à recevoir ${lib}`, debit: r2(e.montant), credit: 0 }, { ...tiers(k.clients), echeance: null, libelle: `Effet à recevoir ${lib}`, debit: 0, credit: r2(e.montant) }];
    case "REMISE_ESCOMPTE":
      return [{ compte: e.compteTresorerie || k.banque, libelle: `Remise à l'escompte ${lib}`, debit: r2(e.montant - esc), credit: 0 }, ...(esc ? [{ compte: k.fraisEscompte, libelle: `Agios d'escompte ${lib}`, debit: esc, credit: 0 }] : []), { compte: k.effetsARecevoir, tiersId: e.tiers?.id ?? null, libelle: `Remise à l'escompte ${lib}`, debit: 0, credit: r2(e.montant) }];
    case "EFFET_A_PAYER":
      return [{ ...tiers(k.fournisseurs), echeance: null, libelle: `Effet à payer ${lib}`, debit: r2(e.montant), credit: 0 }, { compte: k.effetsAPayer, tiersId: e.tiers?.id ?? null, echeance: e.echeance ?? null, libelle: `Effet à payer ${lib}`, debit: 0, credit: r2(e.montant) }];
    case "DEPENSE_CAISSE":
      return [{ compte: e.compteGestion || k.depenseCaisse, libelle: lib, debit: ht, credit: 0 }, ...(tva ? [{ compte: k.tvaDeductible, libelle: `TVA ${lib}`, debit: tva, credit: 0 }] : []), { compte: e.compteTresorerie || k.caisse, libelle: lib, debit: 0, credit: ttc }];
  }
}

export type LigneModele = { compte: string; libelle?: string; sens: "D" | "C"; part?: number; fixe?: number };

/** Lignes d'un modèle pour un montant : parts proportionnelles du montant, montants fixes, la dernière ligne absorbe l'arrondi. */
export function appliquerModele(modele: LigneModele[], montant: number): Ligne[] {
  const lignes = modele.map((m) => ({ compte: m.compte, libelle: m.libelle, sens: m.sens, montant: r2(m.fixe ?? (m.part ?? 0) * montant) }));
  const ecart = r2(lignes.reduce((s, l) => s + (l.sens === "D" ? l.montant : -l.montant), 0));
  if (ecart && lignes.length) {
    const i = [...lignes].reverse().findIndex((l) => (ecart > 0 ? l.sens === "C" : l.sens === "D"));
    if (i >= 0) { const k = lignes.length - 1 - i; lignes[k].montant = r2(lignes[k].montant + Math.abs(ecart)); }
  }
  return lignes.map((l) => ({ compte: l.compte, libelle: l.libelle, debit: l.sens === "D" ? l.montant : 0, credit: l.sens === "C" ? l.montant : 0 }));
}

/** Modèle tiré d'une écriture saisie : chaque ligne devient une part du total débit. */
export function modeleDepuisLignes(lignes: Ligne[]): LigneModele[] {
  const total = lignes.reduce((s, l) => s + (Number(l.debit) || 0), 0) || 1;
  return lignes.map((l) => ({ compte: l.compte, libelle: l.libelle, sens: (Number(l.debit) || 0) > 0 ? "D" : "C", part: Math.round(((Number(l.debit) || 0) + (Number(l.credit) || 0)) / total * 1e6) / 1e6 }));
}

/** Données d'une pièce lue (OCR) → entrée guidée d'achat ou de vente. */
export function entreeDepuisPiece(f: { supplier?: string; invoiceNumber?: string; date?: string; totalHT?: number; tva?: number; totalTTC?: number }, sens: "achat" | "vente"): { entree: EntreeGuidee; date: string | null; piece: string | null } {
  const ttc = Number(f.totalTTC) || (Number(f.totalHT) || 0) + (Number(f.tva) || 0);
  const ht = Number(f.totalHT) || 0;
  const taux = ht > 0 && ttc > ht ? Math.round(((ttc - ht) / ht) * 100) : 0;
  return {
    entree: { type: sens === "vente" ? "VENTE" : "ACHAT", libelle: `${sens === "vente" ? "Facture" : "Facture"} ${f.supplier ?? ""} ${f.invoiceNumber ?? ""}`.replace(/\s+/g, " ").trim().slice(0, 200), montant: ttc, tauxTVA: [0, 10, 18].includes(taux) ? taux : taux || 0 },
    date: f.date && /^\d{4}-\d{2}-\d{2}/.test(f.date) ? f.date.slice(0, 10) : null,
    piece: f.invoiceNumber ?? null,
  };
}
