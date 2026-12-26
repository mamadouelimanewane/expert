import { OHADA_RULES } from "@/lib/ohada/auto-imputation-engine";
import { normaliserEntete } from "@/lib/ohada/migration-ecritures";
import type { EcritureProposee } from "@/lib/mobile-money/releve";

// ─────────────────────────────────────────────────────────────────────────────
// Relevés bancaires des dossiers → écritures proposées.
//
// Deux formats : le relevé SWIFT MT940 que toutes les banques de l'UEMOA
// savent exporter (fichier .sta / .mt940 / .txt), et les exports CSV / Excel
// lus avec la même reconnaissance de colonnes que les relevés mobile money.
// Chaque ligne reçoit une empreinte stable : un relevé importé deux fois, ou
// deux relevés qui se chevauchent, n'ajoutent rien. Les écritures entrent en
// attente de validation ; les règles déjà validées par le cabinet sur ce
// dossier (mémoire d'imputation) s'appliquent avant les règles générales.
// ─────────────────────────────────────────────────────────────────────────────

export type LigneBanque = {
  date: string;        // AAAA-MM-JJ
  libelle: string;
  reference: string;
  sens: "IN" | "OUT";
  montant: number;     // positif
};

export type ReleveMT940 = { compte: string | null; devise: string | null; soldeOuverture: number | null; soldeCloture: number | null; lignes: LigneBanque[]; rejets: string[] };

const montantSwift = (s: string) => Number(s.replace(",", "."));

function dateSwift(aammjj: string): string | null {
  if (!/^\d{6}$/.test(aammjj)) return null;
  const a = Number(aammjj.slice(0, 2)), m = aammjj.slice(2, 4), j = aammjj.slice(4, 6);
  const annee = a >= 80 ? 1900 + a : 2000 + a;
  const iso = `${annee}-${m}-${j}`;
  return Number.isNaN(Date.parse(`${iso}T00:00:00Z`)) ? null : iso;
}

function solde(champ: string | undefined): number | null {
  const m = champ?.match(/^([CD])(\d{6})([A-Z]{3})([\d,]+)/);
  if (!m) return null;
  return (m[1] === "D" ? -1 : 1) * montantSwift(m[4]);
}

/** Lit un relevé SWIFT MT940 (une ou plusieurs pages). */
export function lireMT940(texte: string): ReleveMT940 {
  const brut = texte.replace(/\r/g, "");
  // Découpe en champs « :XX: » ; un champ peut courir sur plusieurs lignes.
  const champs: { tag: string; valeur: string }[] = [];
  for (const ligne of brut.split("\n")) {
    const m = ligne.match(/^:(\d{2}[A-Z]?):(.*)$/);
    if (m) champs.push({ tag: m[1], valeur: m[2] });
    else if (champs.length && ligne.trim() && !/^-\}?$|^\{|^-$/.test(ligne.trim())) champs[champs.length - 1].valeur += `\n${ligne}`;
  }
  const r: ReleveMT940 = { compte: null, devise: null, soldeOuverture: null, soldeCloture: null, lignes: [], rejets: [] };
  let courante: LigneBanque | null = null;
  champs.forEach((c, i) => {
    if (c.tag === "25" && !r.compte) r.compte = c.valeur.trim();
    else if ((c.tag === "60F" || c.tag === "60M") && r.soldeOuverture === null) { r.soldeOuverture = solde(c.valeur.trim()); r.devise = c.valeur.trim().slice(7, 10) || null; }
    else if (c.tag === "62F") r.soldeCloture = solde(c.valeur.trim());
    else if (c.tag === "61") {
      // AAMMJJ[MMJJ](C|D|RC|RD)[lettre devise]montant N code [réf client][//réf banque]
      const v = c.valeur.split("\n")[0].trim();
      const m = v.match(/^(\d{6})(\d{4})?(RC|RD|C|D)([A-Z])?([\d,]+)(N[A-Z0-9]{3}|F[A-Z0-9]{3}|S\d{3})?(.*)$/);
      if (!m) { r.rejets.push(`Mouvement ${i + 1} illisible : « ${v.slice(0, 40)} »`); courante = null; return; }
      const date = dateSwift(m[1]);
      const montant = montantSwift(m[5]);
      if (!date || !Number.isFinite(montant) || montant <= 0) { r.rejets.push(`Mouvement ${i + 1} : date ou montant illisible`); courante = null; return; }
      const credit = m[3] === "C" || m[3] === "RD"; // RD = annulation d'un débit → entrée
      courante = { date, montant: Math.round(montant * 100) / 100, sens: credit ? "IN" : "OUT", reference: (m[7] || "").split("//")[0].trim().slice(0, 60), libelle: "" };
      r.lignes.push(courante);
    } else if (c.tag === "86" && courante) {
      courante.libelle = c.valeur.replace(/\?\d{2}/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
    }
  });
  for (const l of r.lignes) if (!l.libelle) l.libelle = l.reference || (l.sens === "IN" ? "Encaissement" : "Paiement");
  return r;
}

export function estMT940(texte: string): boolean {
  return /:20:/.test(texte) && /:61:/.test(texte) && /:25:/.test(texte);
}

/** Clé stable d'une ligne ; les lignes identiques d'un même relevé sont numérotées. */
export function empreintesLignes(lignes: LigneBanque[]): string[] {
  const vues = new Map<string, number>();
  return lignes.map((l) => {
    const cle = `${l.date}|${l.sens}|${l.montant.toFixed(2)}|${normaliserEntete(l.libelle).slice(0, 80)}|${l.reference}`;
    const n = (vues.get(cle) ?? 0) + 1;
    vues.set(cle, n);
    return `${cle}|${n}`;
  });
}

const FRAIS = { numero: "631800", intitule: "Autres frais bancaires" };
const INTERETS = { numero: "674100", intitule: "Intérêts bancaires" };
const VIREMENT = { numero: "585100", intitule: "Virements de fonds" };
const CLIENTS = { numero: "411100", intitule: "Clients" };
const PERSONNEL = { numero: "422100", intitule: "Personnel, rémunérations dues" };
const ETAT = { numero: "444100", intitule: "État, impôts et taxes à payer" };
const SOCIAL = { numero: "431100", intitule: "Sécurité sociale (CSS, IPRES)" };
const ATTENTE = { numero: "471000", intitule: "Compte d'attente — pièce à fournir" };

export type CompteBanque = { numero: string; intitule: string };

export function compteBanqueParDefaut(banque: string): CompteBanque {
  return { numero: "521100", intitule: `Banque ${banque}`.slice(0, 80) };
}

/** Écriture proposée pour une ligne de relevé bancaire. */
export function proposerEcritureBancaire(l: LigneBanque, banque: CompteBanque): EcritureProposee {
  const t = normaliserEntete(l.libelle);
  const base = { reference: l.reference || `${l.date}-${l.sens}-${Math.round(l.montant)}`, date: l.date, libelle: l.libelle.slice(0, 300), montant: l.montant };
  const sortie = (compte: CompteBanque, indice: number, justification: string, pieceAttendue: boolean): EcritureProposee =>
    ({ ...base, debit: compte, credit: banque, indice, justification, pieceAttendue });
  const entree = (compte: CompteBanque, indice: number, justification: string): EcritureProposee =>
    ({ ...base, debit: banque, credit: compte, indice, justification, pieceAttendue: false });

  if (/(agios|interets? debiteurs?|interet)/.test(t) && l.sens === "OUT") return sortie(INTERETS, 0.85, "Intérêts ou agios prélevés par la banque.", false);
  if (/(frais|commission|cotisation carte|tenue de compte|abonnement (banque|e banking)|tva sur frais|com )/.test(t) && l.sens === "OUT") return sortie(FRAIS, 0.85, "Frais ou commission prélevés par la banque.", false);
  if (/(versement especes|versement espece|depot especes|retrait|virement interne|transfert interne|approvisionnement)/.test(t)) {
    return l.sens === "IN" ? entree(VIREMENT, 0.75, "Versement d'espèces ou transfert interne : virement de fonds, pas une vente.") : sortie(VIREMENT, 0.75, "Retrait ou transfert interne : virement de fonds.", false);
  }
  if (l.sens === "OUT" && /\b(salaires?|paie|remunerations?|virement salaires?)\b/.test(t)) return sortie(PERSONNEL, 0.75, "Paiement de salaires : solde du compte de rémunérations dues.", false);
  if (l.sens === "OUT" && /\b(dgid|impots?|tresor public|tva|vrs|brs|patente|cfce)\b/.test(t)) return sortie(ETAT, 0.7, "Paiement à l'administration fiscale : solde de la dette d'impôt.", true);
  if (l.sens === "OUT" && /\b(ipres|css|caisse de securite sociale)\b/.test(t)) return sortie(SOCIAL, 0.75, "Cotisations sociales (CSS, IPRES).", true);
  if (l.sens === "IN") return entree(CLIENTS, 0.55, "Encaissement présumé d'un client : à lettrer avec sa facture (remboursement ou apport possible).");
  const regle = OHADA_RULES.find((r) => r.compteCredit.startsWith("401") && r.pattern.test(l.libelle));
  if (regle) return sortie({ numero: regle.compteDebit, intitule: regle.intituleDebit }, regle.confiance, `${regle.categorie} reconnu : ${regle.description}`, true);
  return sortie(ATTENTE, 0.3, "Paiement non reconnu : pièce justificative à réclamer au client.", true);
}

/** Contrôle de cohérence d'un MT940 : solde d'ouverture + mouvements = solde de clôture. */
export function controleSoldes(r: ReleveMT940): { ok: boolean; ecart: number } | null {
  if (r.soldeOuverture === null || r.soldeCloture === null) return null;
  const mouvements = r.lignes.reduce((s, l) => s + (l.sens === "IN" ? l.montant : -l.montant), 0);
  const ecart = Math.round((r.soldeOuverture + mouvements - r.soldeCloture) * 100) / 100;
  return { ok: Math.abs(ecart) < 0.01, ecart };
}

// ───────────── Relevé ISO 20022 camt.053 (XML) ─────────────

const balise = (xml: string, nom: string) => xml.match(new RegExp(`<(?:\\w+:)?${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${nom}>`))?.[1]?.trim() ?? null;
const toutes = (xml: string, nom: string) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${nom}>`, "g"))].map((m) => m[1]);
const texteXml = (s: string | null) => (s ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

/** Reconnaît un relevé camt.053 (BkToCstmrStmt). */
export function estCAMT053(texte: string): boolean {
  return /<(\w+:)?BkToCstmrStmt[\s>]/.test(texte) || /camt\.053/.test(texte.slice(0, 2000));
}

/** Lit un relevé camt.053 : compte, devise, soldes d'ouverture (OPBD) et de clôture (CLBD), mouvements comptabilisés. */
export function lireCAMT053(texte: string): ReleveMT940 {
  const r: ReleveMT940 = { compte: null, devise: null, soldeOuverture: null, soldeCloture: null, lignes: [], rejets: [] };
  const stmt = balise(texte, "Stmt") ?? texte;
  const acct = balise(stmt, "Acct") ?? "";
  r.compte = balise(acct, "IBAN") ?? texteXml(balise(balise(acct, "Othr") ?? "", "Id")) ?? null;
  r.devise = balise(acct, "Ccy");
  for (const b of toutes(stmt, "Bal")) {
    const code = balise(b, "Cd");
    const amt = Number(texteXml(balise(b, "Amt")));
    const signe = balise(b, "CdtDbtInd") === "DBIT" ? -1 : 1;
    if (!Number.isFinite(amt)) continue;
    if (code === "OPBD" || (code === "PRCD" && r.soldeOuverture === null)) r.soldeOuverture = signe * amt;
    if (code === "CLBD") r.soldeCloture = signe * amt;
  }
  toutes(stmt, "Ntry").forEach((n, i) => {
    if (balise(n, "RvslInd") === "true") { r.rejets.push(`Mouvement ${i + 1} : contre-passation bancaire, à traiter manuellement.`); return; }
    const sts = texteXml(balise(n, "Sts"));
    if (sts && !/BOOK/.test(sts)) return; // mouvements non comptabilisés (en attente) ignorés
    const montant = Number(texteXml(balise(n, "Amt")));
    const sens = balise(n, "CdtDbtInd") === "CRDT" ? "IN" : "OUT";
    const dateBrute = balise(balise(n, "BookgDt") ?? "", "Dt") ?? balise(balise(n, "BookgDt") ?? "", "DtTm") ?? balise(balise(n, "ValDt") ?? "", "Dt");
    const date = dateBrute?.slice(0, 10) ?? null;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(montant) || montant <= 0) { r.rejets.push(`Mouvement ${i + 1} : date ou montant illisible.`); return; }
    const libelle = [texteXml(balise(n, "Ustrd")), texteXml(balise(n, "AddtlNtryInf")), texteXml(balise(balise(n, sens === "IN" ? "Dbtr" : "Cdtr") ?? "", "Nm"))].filter(Boolean).filter((x, k, t) => t.indexOf(x) === k).join(" — ").slice(0, 300) || "Mouvement bancaire";
    const reference = texteXml(balise(n, "AcctSvcrRef")) || texteXml(balise(n, "EndToEndId")) || "";
    r.lignes.push({ date, libelle, reference: reference === "NOTPROVIDED" ? "" : reference, sens, montant: Math.round(montant * 100) / 100 });
  });
  return r;
}
