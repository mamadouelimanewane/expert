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
