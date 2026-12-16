import type { CompteBalance } from "@/lib/ohada/types";

// ─────────────────────────────────────────────────────────────────────────────
// Migration depuis un autre logiciel comptable.
//
// Les logiciels du marché (azô, Sage, Odoo, Excel « maison »…) exportent
// rarement une balance propre ; ils exportent des ÉCRITURES : grand livre,
// journaux ou fichier des écritures comptables (FEC). Ce module reconnaît la
// structure de l'export à partir de sa ligne d'en-tête, lit les écritures et
// reconstitue la balance (mouvements cumulés par compte) jusqu'à la période
// de clôture choisie. La balance obtenue suit ensuite le même circuit que
// l'import de balance : validation serveur, contrôle d'équilibre, journal
// d'audit.
//
// Le module est pur (aucun accès réseau ni base) : il tourne dans le
// navigateur, le fichier ne quitte pas le poste avant validation.
// ─────────────────────────────────────────────────────────────────────────────

export type SourceMigration = "FEC" | "Sage" | "Odoo" | "Générique";

export type ColonnesEcritures = {
  date: number;
  journal: number;
  piece: number;
  compte: number;
  intituleCompte: number;
  libelle: number;
  debit: number;
  credit: number;
  montant: number;
  sens: number;
};

export type DetectionEcritures =
  | { ok: true; source: SourceMigration; colonnes: ColonnesEcritures }
  | { ok: false; raison: string };

export type ResultatMigration = {
  lignes: CompteBalance[];
  nbEcritures: number;
  nbEcrituresHorsPeriode: number;
  journaux: string[];
  premiereDate: string | null; // AAAA-MM-JJ
  derniereDate: string | null;
  totalDebit: number;
  totalCredit: number;
  rejets: string[];
  piecesDesequilibrees: { piece: string; ecart: number }[];
};

const MAX_REJETS = 50;

export const normaliserEntete = (v: unknown) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[_.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Montant au format français ou international : « 1 250 000,50 », « 1.250.000,50 », « 1250000.5 ». */
export function lireMontant(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[\s  ]/g, "").replace(/(FCFA|XOF|XAF|F)$/i, "");
  if (s === "" || s === "-") return 0;
  const negatifParentheses = /^\(.*\)$/.test(s);
  if (negatifParentheses) s = s.slice(1, -1);
  const virgule = s.lastIndexOf(",");
  const point = s.lastIndexOf(".");
  if (virgule > -1 && point > -1) {
    // Le dernier séparateur rencontré est le séparateur décimal.
    if (virgule > point) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (virgule > -1) {
    s = s.replace(",", ".");
  } else if (point > -1 && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, ""); // « 1.250.000 » : séparateur de milliers
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negatifParentheses ? -n : n;
}

/** Date d'écriture → AAAA-MM-JJ. Accepte AAAAMMJJ (FEC), JJ/MM/AAAA, AAAA-MM-JJ, numéro de série Excel. */
export function lireDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return valide(m[1], m[2], m[3]);
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valide(m[1], m[2], m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const annee = m[3].length === 2 ? `20${m[3]}` : m[3];
    return valide(annee, m[2], m[1]);
  }
  if (typeof v === "number" && v >= 19000101 && v <= 21001231) return lireDate(String(v));
  return null;
}

function valide(a: string, mo: string, j: string): string | null {
  const annee = Number(a), mois = Number(mo), jour = Number(j);
  if (annee < 1990 || annee > 2100 || mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
  return `${annee}-${String(mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}`;
}

/** Reconnaît l'export d'écritures et la position de chaque colonne. */
export function detecterExportEcritures(entete: unknown[]): DetectionEcritures {
  const h = entete.map(normaliserEntete);
  const trouver = (...motifs: RegExp[]) => {
    for (const m of motifs) {
      const i = h.findIndex((c) => m.test(c));
      if (i >= 0) return i;
    }
    return -1;
  };

  const estFEC = h.includes("comptenum") && h.includes("ecrituredate");
  const colonnes: ColonnesEcritures = {
    date: trouver(/^ecrituredate$/, /^date( d ?ecriture| comptable| piece)?$/, /^date/, /^jour$/),
    journal: trouver(/^journalcode$/, /^(code )?journal( code)?$/, /^jnl$/, /^jl$/),
    piece: trouver(/^ecriturenum$/, /^piecref$/, /^(n[°o]? ?|numero )?(de )?piece$/, /^ecriture$/, /^reference$/, /^ref$/, /^n[°o]? ecriture/, /^mouvement$/),
    compte: trouver(/^comptenum$/, /^(n[°o]? ?|numero )?(de )?compte( general| comptable)?$/, /^compte( g| gen)/, /^cpt/, /^account$/, /^compte/),
    intituleCompte: trouver(/^comptelib$/, /^(intitule|libelle|nom) (du )?compte/, /^intitule$/),
    libelle: trouver(/^ecriturelib$/, /^libelle( ecriture| operation)?$/, /^label$/, /^designation$/),
    debit: trouver(/^debit$/, /^(montant |mvt |mouvement )?debit/),
    credit: trouver(/^credit$/, /^(montant |mvt |mouvement )?credit/),
    montant: trouver(/^montant$/, /^montant (en )?(fcfa|xof|xaf|devise tenue)/, /^amount$/),
    sens: trouver(/^sens$/, /^d ?\/ ?c$/),
  };
  // Le libellé d'écriture ne doit pas capter la même colonne que l'intitulé du compte.
  if (colonnes.libelle === colonnes.intituleCompte) colonnes.libelle = -1;

  if (colonnes.compte < 0) return { ok: false, raison: "Colonne du numéro de compte introuvable dans l'en-tête." };
  const parMouvements = colonnes.debit >= 0 && colonnes.credit >= 0;
  const parSens = colonnes.montant >= 0 && colonnes.sens >= 0;
  if (!parMouvements && !parSens) {
    return { ok: false, raison: "Colonnes Débit et Crédit (ou Montant et Sens) introuvables." };
  }
  if (colonnes.date < 0) {
    return { ok: false, raison: "Colonne de date introuvable : un export d'écritures doit dater chaque ligne. Pour une balance, utilisez l'import de balance." };
  }

  let source: SourceMigration = "Générique";
  if (estFEC) source = "FEC";
  else if (parSens && !parMouvements) source = "Sage";
  else if (h.some((c) => /^(partenaire|partner|ecriture comptable|journal entry|analytic)/.test(c))) source = "Odoo";

  return { ok: true, source, colonnes };
}

/**
 * Reconstitue la balance à partir des écritures, jusqu'au mois de clôture
 * inclus (AAAA-MM). Les écritures postérieures sont comptées à part et
 * exclues ; les lignes illisibles sont rejetées avec leur numéro, jamais
 * ignorées en silence.
 */
export function agregerEcritures(
  lignesBrutes: unknown[][],
  colonnes: ColonnesEcritures,
  periodeCloture: string,
  numeroPremiereLigne = 2,
): ResultatMigration {
  const fin = /^\d{4}-\d{2}$/.test(periodeCloture) ? periodeCloture : "9999-12";
  const parCompte = new Map<string, CompteBalance>();
  const journaux = new Set<string>();
  const soldesPieces = new Map<string, number>();
  const rejets: string[] = [];
  let nbEcritures = 0;
  let horsPeriode = 0;
  let premiere: string | null = null;
  let derniere: string | null = null;
  let totalDebit = 0;
  let totalCredit = 0;

  const rejeter = (n: number, raison: string) => {
    if (rejets.length < MAX_REJETS) rejets.push(`Ligne ${n} : ${raison}`);
    else if (rejets.length === MAX_REJETS) rejets.push("… autres lignes rejetées non listées.");
  };

  lignesBrutes.forEach((r, i) => {
    const n = numeroPremiereLigne + i;
    if (!Array.isArray(r) || r.every((c) => c === null || c === undefined || String(c).trim() === "")) return;
    const numero = String(r[colonnes.compte] ?? "").replace(/\s+/g, "");
    if (!numero) return;
    if (/total/i.test(numero) || /total/i.test(String(r[colonnes.libelle] ?? ""))) return;
    if (!/^\d{1,13}$/.test(numero)) {
      rejeter(n, `compte « ${numero.slice(0, 30)} » non numérique.`);
      return;
    }
    const date = lireDate(r[colonnes.date]);
    if (!date) {
      rejeter(n, `date illisible « ${String(r[colonnes.date] ?? "").slice(0, 20)} ».`);
      return;
    }

    let debit = 0;
    let credit = 0;
    if (colonnes.debit >= 0 && colonnes.credit >= 0) {
      const d = lireMontant(r[colonnes.debit]);
      const c = lireMontant(r[colonnes.credit]);
      if (d === null || c === null) {
        rejeter(n, "montant illisible.");
        return;
      }
      debit = d;
      credit = c;
    } else {
      const m = lireMontant(r[colonnes.montant]);
      const sens = normaliserEntete(r[colonnes.sens]);
      if (m === null) {
        rejeter(n, "montant illisible.");
        return;
      }
      if (/^d/.test(sens)) debit = m;
      else if (/^c/.test(sens)) credit = m;
      else {
        rejeter(n, `sens « ${String(r[colonnes.sens] ?? "")} » inconnu (D ou C attendu).`);
        return;
      }
    }
    // Montant négatif : on le reporte dans la colonne opposée (contre-passation).
    if (debit < 0) { credit += -debit; debit = 0; }
    if (credit < 0) { debit += -credit; credit = 0; }
    if (debit === 0 && credit === 0) return;

    if (date.slice(0, 7) > fin) {
      horsPeriode += 1;
      return;
    }

    nbEcritures += 1;
    totalDebit += debit;
    totalCredit += credit;
    if (!premiere || date < premiere) premiere = date;
    if (!derniere || date > derniere) derniere = date;
    const journal = colonnes.journal >= 0 ? String(r[colonnes.journal] ?? "").trim() : "";
    if (journal) journaux.add(journal);
    if (colonnes.piece >= 0) {
      const piece = String(r[colonnes.piece] ?? "").trim();
      if (piece) {
        const cle = `${journal}|${piece}`;
        soldesPieces.set(cle, (soldesPieces.get(cle) ?? 0) + debit - credit);
      }
    }

    const intitule = colonnes.intituleCompte >= 0 ? String(r[colonnes.intituleCompte] ?? "").trim() : "";
    const existant = parCompte.get(numero);
    if (existant) {
      existant.debit += debit;
      existant.credit += credit;
      if (!existant.intitule && intitule) existant.intitule = intitule.slice(0, 200);
    } else {
      parCompte.set(numero, { numero, intitule: intitule.slice(0, 200), debit, credit });
    }
  });

  const arrondi = (x: number) => Math.round(x * 100) / 100;
  const lignes = [...parCompte.values()]
    .map((l) => ({ ...l, debit: arrondi(l.debit), credit: arrondi(l.credit), intitule: l.intitule || l.numero }))
    .sort((a, b) => a.numero.localeCompare(b.numero));

  const piecesDesequilibrees = [...soldesPieces.entries()]
    .filter(([, solde]) => Math.abs(solde) > 1)
    .map(([cle, solde]) => ({ piece: cle.replace(/^\|/, "").replace("|", " · "), ecart: arrondi(solde) }))
    .slice(0, 50);

  return {
    lignes,
    nbEcritures,
    nbEcrituresHorsPeriode: horsPeriode,
    journaux: [...journaux].sort(),
    premiereDate: premiere,
    derniereDate: derniere,
    totalDebit: arrondi(totalDebit),
    totalCredit: arrondi(totalCredit),
    rejets,
    piecesDesequilibrees,
  };
}
