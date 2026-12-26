// Reprise d'un dossier venant d'un autre logiciel dans le journal comptable :
//  - un fichier d'écritures (FEC, Sage, Odoo, export générique) devient des écritures en brouillon,
//    regroupées par journal et numéro de pièce ;
//  - une balance d'ouverture devient l'écriture d'à-nouveaux (comptes de bilan, classes 1 à 5).
// La reconnaissance des colonnes, des dates et des montants réutilise le module de migration.
import { detecterExportEcritures, lireDate, lireMontant, normaliserEntete } from "@/lib/ohada/migration-ecritures";
import type { Ligne } from "./journal";

/** Découpe un CSV (séparateur deviné : tabulation, point-virgule, barre verticale ou virgule ; guillemets gérés). */
export function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^\uFEFF/, "");
  const premiere = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = ["\t", ";", "|", ","].sort((a, b) => premiere.split(b).length - premiere.split(a).length)[0];
  const lignes: string[][] = [];
  let champ = "", ligne: string[] = [], guillemets = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (guillemets) {
      if (c === '"' && t[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"' && champ === "") guillemets = true;
    else if (c === sep) { ligne.push(champ); champ = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      ligne.push(champ); champ = "";
      if (ligne.some((x) => x.trim())) lignes.push(ligne);
      ligne = [];
    } else champ += c;
  }
  ligne.push(champ);
  if (ligne.some((x) => x.trim())) lignes.push(ligne);
  return lignes;
}

export type LigneImportee = Ligne & { tiersCode?: string; tiersNom?: string };
export type EcritureImportee = { journal: string; date: string; piece: string; libelle: string; lignes: LigneImportee[] };

/** Colonnes du compte de tiers (FEC : CompAuxNum/CompAuxLib ; Sage : « Compte tiers », « N° tiers ») et de l'échéance. */
export function colonnesTiers(entete: string[]) {
  const h = entete.map(normaliserEntete);
  const t = (...m: RegExp[]) => { for (const x of m) { const i = h.findIndex((c) => x.test(c)); if (i >= 0) return i; } return -1; };
  return { code: t(/^compauxnum$/, /^(n[°o]? ?|numero |code )?(compte )?tiers$/, /^compte (de )?tiers/, /^tiers/, /^(compte )?auxiliaire$/), nom: t(/^compauxlib$/, /^(intitule|nom|libelle) (du )?tiers/), echeance: t(/^dateech/, /^(date )?(d ?)?echeance/) };
}

export function ecrituresDepuisExport(table: string[][]): { ok: true; source: string; ecritures: EcritureImportee[]; rejets: string[]; desequilibrees: string[] } | { ok: false; raison: string } {
  if (table.length < 2) return { ok: false, raison: "Fichier vide ou sans ligne d'écriture." };
  const det = detecterExportEcritures(table[0]);
  if (!det.ok) return det;
  const c = det.colonnes;
  const ct = colonnesTiers(table[0]);
  const groupes = new Map<string, EcritureImportee>();
  const rejets: string[] = [];
  table.slice(1).forEach((r, i) => {
    const n = i + 2;
    const compte = String(r[c.compte] ?? "").replace(/\s+/g, "");
    if (!compte || /total/i.test(compte)) return;
    if (!/^\d{2,13}$/.test(compte)) { if (rejets.length < 50) rejets.push(`Ligne ${n} : compte « ${compte.slice(0, 20)} » non numérique.`); return; }
    const date = lireDate(r[c.date]);
    if (!date) { if (rejets.length < 50) rejets.push(`Ligne ${n} : date illisible.`); return; }
    let debit = 0, credit = 0;
    if (c.debit >= 0 && c.credit >= 0) { debit = lireMontant(r[c.debit]) ?? NaN; credit = lireMontant(r[c.credit]) ?? NaN; }
    else { const m = lireMontant(r[c.montant]) ?? NaN; if (/^c/i.test(String(r[c.sens] ?? "").trim())) credit = m; else debit = m; }
    if (!Number.isFinite(debit) || !Number.isFinite(credit)) { if (rejets.length < 50) rejets.push(`Ligne ${n} : montant illisible.`); return; }
    if (debit < 0) { credit -= debit; debit = 0; }
    if (credit < 0) { debit -= credit; credit = 0; }
    if (!debit && !credit) return;
    const journal = (c.journal >= 0 ? String(r[c.journal] ?? "") : "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "OD";
    const piece = (c.piece >= 0 ? String(r[c.piece] ?? "") : "").trim().slice(0, 60);
    const libelle = (c.libelle >= 0 ? String(r[c.libelle] ?? "") : "").trim().slice(0, 200) || "Écriture reprise";
    const cle = piece ? `${journal}|${piece}` : `${journal}|${date}|${libelle}`;
    const g = groupes.get(cle) ?? { journal, date, piece, libelle, lignes: [] };
    const tiersCode = ct.code >= 0 ? String(r[ct.code] ?? "").trim().slice(0, 30) : "";
    const echeance = ct.echeance >= 0 ? lireDate(r[ct.echeance]) : null;
    g.lignes.push({ compte, libelle, debit: Math.round(debit * 100) / 100, credit: Math.round(credit * 100) / 100, ...(tiersCode && /^4/.test(compte) ? { tiersCode, tiersNom: ct.nom >= 0 ? String(r[ct.nom] ?? "").trim().slice(0, 120) : undefined } : {}), ...(echeance ? { echeance } : {}) });
    groupes.set(cle, g);
  });
  const ecritures = [...groupes.values()].sort((a, b) => a.date.localeCompare(b.date));
  const desequilibrees = ecritures.filter((e) => Math.round(e.lignes.reduce((s, l) => s + l.debit - l.credit, 0) * 100) !== 0).map((e) => `${e.journal} ${e.piece || e.date}`);
  return { ok: true, source: det.source, ecritures, rejets, desequilibrees };
}

/** Balance d'ouverture (compte, débit, crédit ou soldes) → lignes d'à-nouveaux, comptes de bilan seulement. */
export function aNouveauxDepuisBalance(table: string[][]): { ok: true; lignes: Ligne[]; ignores: number } | { ok: false; raison: string } {
  if (table.length < 2) return { ok: false, raison: "Balance vide." };
  const h = table[0].map(normaliserEntete);
  const trouver = (...m: RegExp[]) => { for (const x of m) { const i = h.findIndex((c) => x.test(c)); if (i >= 0) return i; } return -1; };
  const iC = trouver(/^comptenum$/, /^(n[°o]? ?|numero )?(de )?compte/, /^compte/, /^cpt/);
  const iD = trouver(/^solde debit/, /^sd$/, /^debit/);
  const iCr = trouver(/^solde credit/, /^sc$/, /^credit/);
  if (iC < 0 || iD < 0 || iCr < 0) return { ok: false, raison: "Colonnes compte, débit et crédit (ou soldes) introuvables." };
  const m = new Map<string, number>();
  let ignores = 0;
  for (const r of table.slice(1)) {
    const compte = String(r[iC] ?? "").replace(/\s+/g, "");
    if (!/^\d{2,13}$/.test(compte)) continue;
    if (!/^[1-5]/.test(compte)) { ignores++; continue; }
    const s = (lireMontant(r[iD]) ?? 0) - (lireMontant(r[iCr]) ?? 0);
    m.set(compte, (m.get(compte) ?? 0) + s);
  }
  const lignes = [...m.entries()].filter(([, s]) => Math.round(s * 100) !== 0).map(([compte, s]) => ({ compte, libelle: "À-nouveau repris", debit: s > 0 ? Math.round(s * 100) / 100 : 0, credit: s < 0 ? Math.round(-s * 100) / 100 : 0 }));
  return { ok: true, lignes, ignores };
}

export type TiersImporte = { code: string; nom: string; type: "CLIENT" | "FOURNISSEUR" | "SALARIE" | "AUTRE"; compteCollectif: string; ninea?: string; telephone?: string; email?: string; delaiPaiementJours?: number };
export const typeDeCollectif = (c: string): TiersImporte["type"] => (c.startsWith("41") ? "CLIENT" : c.startsWith("40") ? "FOURNISSEUR" : c.startsWith("42") ? "SALARIE" : "AUTRE");

/** Fichier des tiers (Sage : « Numéro », « Intitulé », « Type », « Compte collectif »… ; ou tout export équivalent). */
export function tiersDepuisFichier(table: string[][]): { ok: true; tiers: TiersImporte[]; rejets: string[] } | { ok: false; raison: string } {
  if (table.length < 2) return { ok: false, raison: "Fichier vide." };
  const h = table[0].map(normaliserEntete);
  const t = (...m: RegExp[]) => { for (const x of m) { const i = h.findIndex((c) => x.test(c)); if (i >= 0) return i; } return -1; };
  const iCode = t(/^(n[°o]? ?|numero |code )?(compte )?tiers$/, /^numero$/, /^code$/, /^compte (de )?tiers/, /^compauxnum$/, /^n[°o]$/);
  const iNom = t(/^intitule$/, /^(nom|raison sociale|denomination)/, /^compauxlib$/, /^libelle$/);
  const iType = t(/^type( de tiers)?$/, /^categorie$/);
  const iColl = t(/^(compte )?collectif/, /^compte (general|principal)/, /^compte$/);
  const iNinea = t(/^ninea/, /^(n[°o]? ?)?(identifiant|id) fiscal/, /^nif$/);
  const iTel = t(/^tel/, /^telephone/);
  const iMail = t(/^e ?mail/, /^courriel/);
  const iDelai = t(/^delai/, /^(conditions? de )?paiement( jours)?$/);
  if (iCode < 0 || iNom < 0) return { ok: false, raison: "Colonnes du code et du nom du tiers introuvables." };
  const tiers: TiersImporte[] = [], rejets: string[] = [], vus = new Set<string>();
  table.slice(1).forEach((r, i) => {
    const code = String(r[iCode] ?? "").trim().slice(0, 30), nom = String(r[iNom] ?? "").trim().slice(0, 120);
    if (!code || !nom) return;
    if (vus.has(code)) { if (rejets.length < 50) rejets.push(`Ligne ${i + 2} : code ${code} en double.`); return; }
    vus.add(code);
    const typeTexte = normaliserEntete(String(iType >= 0 ? r[iType] ?? "" : ""));
    let coll = String(iColl >= 0 ? r[iColl] ?? "" : "").replace(/\s+/g, "");
    if (!/^4\d{2,10}$/.test(coll)) coll = /fourn/.test(typeTexte) ? "401100" : /salar|personnel/.test(typeTexte) ? "422100" : /client/.test(typeTexte) ? "411100" : /^f/i.test(code) ? "401100" : "411100";
    const delai = iDelai >= 0 ? parseInt(String(r[iDelai] ?? ""), 10) : NaN;
    tiers.push({ code, nom, type: typeDeCollectif(coll), compteCollectif: coll, ninea: iNinea >= 0 ? String(r[iNinea] ?? "").trim().slice(0, 30) || undefined : undefined, telephone: iTel >= 0 ? String(r[iTel] ?? "").trim().slice(0, 30) || undefined : undefined, email: iMail >= 0 ? String(r[iMail] ?? "").trim().slice(0, 120) || undefined : undefined, delaiPaiementJours: Number.isFinite(delai) && delai >= 0 && delai <= 365 ? delai : undefined });
  });
  return { ok: true, tiers, rejets };
}

// ───────────── Registre des immobilisations ─────────────

export type ImmoImportee = { code: string; libelle: string; categorie: string; acquisition: string; miseEnService: string | null; valeur: number; residuelle: number; duree: number | null; mode: "LINEAIRE" | "DEGRESSIF" | "NON_AMORTISSABLE"; cumulAnterieur: number; fournisseur?: string };

/** Registre des immobilisations (export d'un ancien logiciel ou tableau) : code, libellé, catégorie, date, valeur, durée, mode, cumul antérieur. */
export function immobilisationsDepuisFichier(table: string[][]): { ok: true; immos: ImmoImportee[]; rejets: string[] } | { ok: false; raison: string } {
  if (table.length < 2) return { ok: false, raison: "Fichier vide." };
  const h = table[0].map(normaliserEntete);
  const t = (...m: RegExp[]) => { for (const x of m) { const i = h.findIndex((c) => x.test(c)); if (i >= 0) return i; } return -1; };
  const iCode = t(/^(code|reference|numero|n[°o])( immobilisation)?$/, /^code/);
  const iLib = t(/^(libelle|designation|intitule|description)/);
  const iCat = t(/^(categorie|famille|nature|type)/, /^compte( immobilisation)?$/);
  const iDate = t(/^date d.?acquisition/, /^(date )?acquisition/, /^date d.?achat/, /^date$/);
  const iService = t(/^(date de )?mise en service/, /^date d.?utilisation/);
  const iValeur = t(/^valeur (d.?origine|brute|d.?acquisition)/, /^(montant|valeur|cout)( ht)?$/, /^brut/);
  const iResid = t(/^valeur residuelle/, /^residuel/);
  const iDuree = t(/^duree/, /^nombre d.?annees/);
  const iTaux = t(/^taux/);
  const iMode = t(/^mode/, /^methode/);
  const iCumul = t(/^(cumul|amortissements?) (anterieurs?|cumules?|deja pratiques)/, /^cumul/, /^amortissements anterieurs/);
  const iFourn = t(/^fournisseur/);
  if (iLib < 0 || iValeur < 0 || iDate < 0) return { ok: false, raison: "Colonnes du libellé, de la valeur d'origine et de la date d'acquisition introuvables." };
  const immos: ImmoImportee[] = [], rejets: string[] = [], vus = new Set<string>();
  table.slice(1).forEach((r, i) => {
    const libelle = String(r[iLib] ?? "").trim().slice(0, 160);
    if (!libelle) return;
    const ligne = i + 2;
    const valeur = lireMontant(r[iValeur]);
    const acquisition = lireDate(r[iDate]);
    if (!valeur || valeur <= 0 || !acquisition) { if (rejets.length < 50) rejets.push(`Ligne ${ligne} : valeur ou date d'acquisition illisible.`); return; }
    let code = iCode >= 0 ? String(r[iCode] ?? "").trim().slice(0, 40) : "";
    if (!code) code = `IMM-${String(ligne).padStart(4, "0")}`;
    if (vus.has(code)) { if (rejets.length < 50) rejets.push(`Ligne ${ligne} : code ${code} en double.`); return; }
    vus.add(code);
    let duree = iDuree >= 0 ? Number(String(r[iDuree] ?? "").replace(",", ".").replace(/[^\d.]/g, "")) || null : null;
    if (!duree && iTaux >= 0) { const tx = Number(String(r[iTaux] ?? "").replace(",", ".").replace(/[^\d.]/g, "")); if (tx > 0) duree = Math.round((100 / tx) * 100) / 100; }
    const modeTexte = normaliserEntete(String(iMode >= 0 ? r[iMode] ?? "" : ""));
    const categorie = String(iCat >= 0 ? r[iCat] ?? "" : "").trim() || libelle;
    const nonAmort = /non amort|terrain/.test(modeTexte) || /^22/.test(categorie) || /terrain/i.test(categorie);
    immos.push({
      code, libelle, categorie: categorie.slice(0, 80), acquisition,
      miseEnService: iService >= 0 ? lireDate(r[iService]) : null,
      valeur, residuelle: iResid >= 0 ? lireMontant(r[iResid]) ?? 0 : 0,
      duree: nonAmort ? null : duree,
      mode: nonAmort ? "NON_AMORTISSABLE" : /degress/.test(modeTexte) ? "DEGRESSIF" : "LINEAIRE",
      cumulAnterieur: iCumul >= 0 ? Math.max(0, lireMontant(r[iCumul]) ?? 0) : 0,
      fournisseur: iFourn >= 0 ? String(r[iFourn] ?? "").trim().slice(0, 120) || undefined : undefined,
    });
    if (!nonAmort && !duree && rejets.length < 50) rejets.push(`Ligne ${ligne} (${code}) : durée absente, à compléter dans le registre.`);
  });
  return { ok: true, immos, rejets };
}

// ───────────── Journal de paie ─────────────

export type ComptesPaie = { salaires: string; chargesSociales: string; organismesSociaux: string; impotsSalaires: string; personnel: string };

/**
 * Livre de paie d'un mois (une ligne par salarié : brut, cotisations salariales, cotisations patronales, impôt, net)
 * → écriture de paie centralisée. Si le fichier porte déjà des comptes (export comptable du logiciel de paie),
 * utilisez plutôt l'import d'écritures.
 */
export function paieDepuisFichier(table: string[][], c: ComptesPaie): { ok: true; salaries: number; totaux: { brut: number; salariales: number; patronales: number; impot: number; net: number; autres: number }; lignes: Ligne[]; avertissements: string[] } | { ok: false; raison: string } {
  if (table.length < 2) return { ok: false, raison: "Fichier vide." };
  const h = table[0].map(normaliserEntete);
  const t = (...m: RegExp[]) => { for (const x of m) { const i = h.findIndex((col) => x.test(col)); if (i >= 0) return i; } return -1; };
  if (t(/^(compte|n[°o] compte|comptenum)$/) >= 0 && t(/^debit$/) >= 0) return { ok: false, raison: "Ce fichier contient déjà des comptes, des débits et des crédits : importez-le comme fichier d'écritures." };
  const iBrut = t(/^(salaire )?brut/, /^total brut/);
  const iSal = t(/^(total )?(cotisations?|retenues?) (sociales )?salariales?/, /^part salariale/, /^cotis.* sal/);
  const iPat = t(/^(total )?(cotisations?|charges?) (sociales )?patronales?/, /^part patronale/, /^cotis.* pat/);
  const iImp = t(/^(impot|irpp|its|ir|igr|retenue fiscale|impots? sur (les )?salaires?)/);
  const iNet = t(/^net (a payer|paye|a verser)/, /^net$/);
  const iAutres = t(/^(avances?|acomptes?|prets?|autres retenues)/);
  if (iBrut < 0 || iNet < 0) return { ok: false, raison: "Colonnes du salaire brut et du net à payer introuvables." };
  const tot = { brut: 0, salariales: 0, patronales: 0, impot: 0, net: 0, autres: 0 };
  let salaries = 0;
  for (const r of table.slice(1)) {
    const brut = lireMontant(r[iBrut]) ?? 0;
    if (!brut) continue;
    salaries++;
    tot.brut += brut; tot.net += lireMontant(r[iNet]) ?? 0;
    if (iSal >= 0) tot.salariales += lireMontant(r[iSal]) ?? 0;
    if (iPat >= 0) tot.patronales += lireMontant(r[iPat]) ?? 0;
    if (iImp >= 0) tot.impot += lireMontant(r[iImp]) ?? 0;
    if (iAutres >= 0) tot.autres += lireMontant(r[iAutres]) ?? 0;
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  for (const k of Object.keys(tot) as (keyof typeof tot)[]) tot[k] = r2(tot[k]);
  if (!salaries) return { ok: false, raison: "Aucun salarié avec un salaire brut dans le fichier." };
  const avertissements: string[] = [];
  const ecart = r2(tot.brut - tot.salariales - tot.impot - tot.autres - tot.net);
  if (Math.abs(ecart) > 1) avertissements.push(`Brut − retenues − net = ${ecart.toLocaleString("fr-FR")} : l'écart est porté au compte d'attente 471000, à analyser.`);
  if (iPat < 0) avertissements.push("Pas de colonne des cotisations patronales : la charge patronale n'est pas comptabilisée.");
  const lignes: Ligne[] = [
    { compte: c.salaires, libelle: "Salaires bruts", debit: tot.brut, credit: 0 },
    ...(tot.patronales ? [{ compte: c.chargesSociales, libelle: "Cotisations patronales", debit: tot.patronales, credit: 0 }] : []),
    ...(tot.salariales + tot.patronales ? [{ compte: c.organismesSociaux, libelle: "Cotisations sociales", debit: 0, credit: r2(tot.salariales + tot.patronales) }] : []),
    ...(tot.impot ? [{ compte: c.impotsSalaires, libelle: "Impôt retenu sur salaires", debit: 0, credit: tot.impot }] : []),
    ...(tot.autres ? [{ compte: "421000", libelle: "Avances et acomptes retenus", debit: 0, credit: tot.autres }] : []),
    { compte: c.personnel, libelle: "Net à payer", debit: 0, credit: tot.net },
    ...(Math.abs(ecart) > 0.005 ? [ecart > 0 ? { compte: "471000", libelle: "Écart livre de paie à analyser", debit: 0, credit: ecart } : { compte: "471000", libelle: "Écart livre de paie à analyser", debit: -ecart, credit: 0 }] : []),
  ];
  return { ok: true, salaries, totaux: tot, lignes, avertissements };
}
