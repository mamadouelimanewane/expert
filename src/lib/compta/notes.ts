// Notes annexes tirées du journal (mouvements de l'exercice) et contrôles croisés avant la liasse.
import { intituleCompte } from "./plan";
import type { EcritureEd, LigneEd } from "./editions";

const r2 = (n: number) => Math.round(n * 100) / 100;
type Mvt = { compte: string; intitule: string; debut: number; augmentations: number; diminutions: number; fin: number };

function mouvements(ecritures: EcritureEd[], lignes: LigneEd[], filtre: (c: string) => boolean, sensActif: boolean): Mvt[] {
  const an = new Set(ecritures.filter((e) => e.origine === "A_NOUVEAUX").map((e) => e.id));
  const m = new Map<string, Mvt>();
  for (const l of lignes) {
    if (!filtre(l.compte)) continue;
    const c = l.compte.slice(0, 3);
    const x = m.get(c) ?? { compte: c, intitule: intituleCompte(c), debut: 0, augmentations: 0, diminutions: 0, fin: 0 };
    const signe = sensActif ? l.debit - l.credit : l.credit - l.debit;
    if (an.has(l.ecritureId)) x.debut += signe;
    else if (sensActif) { x.augmentations += l.debit; x.diminutions += l.credit; }
    else { x.augmentations += l.credit; x.diminutions += l.debit; }
    m.set(c, x);
  }
  return [...m.values()].map((x) => ({ ...x, debut: r2(x.debut), augmentations: r2(x.augmentations), diminutions: r2(x.diminutions), fin: r2(x.debut + x.augmentations - x.diminutions) })).sort((a, b) => a.compte.localeCompare(b.compte));
}

export function notesAnnexes(ecritures: EcritureEd[], lignes: (LigneEd & { echeance?: Date | null; lettrage?: string | null })[], fin: Date) {
  const immobilisations = mouvements(ecritures, lignes, (c) => /^2[0-7]/.test(c), true);
  const amortissements = mouvements(ecritures, lignes, (c) => /^28/.test(c), false);
  const provisions = mouvements(ecritures, lignes, (c) => /^(19|29|39|49|59)/.test(c), false);
  const unAn = new Date(fin.getTime() + 365 * 86_400_000);
  const echeances = { creances: { moinsUnAn: 0, plusUnAn: 0 }, dettes: { moinsUnAn: 0, plusUnAn: 0 } };
  for (const l of lignes) {
    if (l.lettrage) continue;
    const s = l.debit - l.credit;
    if (/^4[0-7]/.test(l.compte)) {
      const loin = l.echeance ? l.echeance > unAn : false;
      if (s > 0) echeances.creances[loin ? "plusUnAn" : "moinsUnAn"] += s; else echeances.dettes[loin ? "plusUnAn" : "moinsUnAn"] += -s;
    }
  }
  const emprunts = r2(lignes.filter((l) => /^16/.test(l.compte)).reduce((s, l) => s + l.credit - l.debit, 0));
  return { immobilisations, amortissements, provisions, echeances: { creances: { moinsUnAn: r2(echeances.creances.moinsUnAn), plusUnAn: r2(echeances.creances.plusUnAn) }, dettes: { moinsUnAn: r2(echeances.dettes.moinsUnAn), plusUnAn: r2(echeances.dettes.plusUnAn) }, emprunts } };
}

export type Controle = { titre: string; ok: boolean; detail: string };
export function controlesLiasse(p: { lignes: (LigneEd & { tiersId?: string | null })[]; registreBrut: number | null; registreAmort: number | null }): Controle[] {
  const s = (f: (c: string) => boolean) => r2(p.lignes.filter((l) => f(l.compte)).reduce((x, l) => x + l.debit - l.credit, 0));
  const c: Controle[] = [];
  const td = r2(p.lignes.reduce((x, l) => x + l.debit, 0)), tc = r2(p.lignes.reduce((x, l) => x + l.credit, 0));
  c.push({ titre: "Balance équilibrée", ok: td === tc, detail: `Débits ${td.toLocaleString("fr-FR")} · crédits ${tc.toLocaleString("fr-FR")}.` });
  const actif = s((x) => /^[2-5]/.test(x) && !/^(28|29|39|49|59)/.test(x)) + s((x) => /^(28|29|39|49|59)/.test(x));
  const passif = -s((x) => /^1/.test(x));
  const resultat = -s((x) => /^[6-8]/.test(x));
  c.push({ titre: "Bilan équilibré après résultat", ok: Math.abs(r2(actif - passif - resultat)) < 1, detail: `Actif net ${r2(actif).toLocaleString("fr-FR")} = capitaux et dettes ${r2(passif).toLocaleString("fr-FR")} + résultat ${resultat.toLocaleString("fr-FR")} (comptes de tiers soldés pris en net).` });
  const collectifs = s((x) => /^4[01]/.test(x)), auxiliaire = r2(p.lignes.filter((l) => /^4[01]/.test(l.compte) && l.tiersId).reduce((x, l) => x + l.debit - l.credit, 0));
  c.push({ titre: "Comptes clients et fournisseurs = comptes de tiers", ok: Math.abs(collectifs - auxiliaire) < 1, detail: collectifs === auxiliaire ? "Concordance." : `Écart de ${r2(collectifs - auxiliaire).toLocaleString("fr-FR")} : lignes sans tiers sur les comptes 40/41.` });
  if (p.registreBrut !== null) { const brut = s((x) => /^2[1-4]/.test(x)); c.push({ titre: "Immobilisations : journal = registre", ok: Math.abs(brut - p.registreBrut) < 1, detail: `Journal ${brut.toLocaleString("fr-FR")} · registre ${p.registreBrut.toLocaleString("fr-FR")}.` }); }
  if (p.registreAmort !== null) { const am = -s((x) => /^28/.test(x)); c.push({ titre: "Amortissements : journal = plans d'amortissement", ok: Math.abs(am - p.registreAmort) < 1, detail: `Journal ${am.toLocaleString("fr-FR")} · plans ${p.registreAmort.toLocaleString("fr-FR")}.` }); }
  const caisse = s((x) => /^57/.test(x));
  c.push({ titre: "Caisse non créditrice", ok: caisse >= 0, detail: `Solde de caisse ${caisse.toLocaleString("fr-FR")}.` });
  return c;
}

/** Balance cumulée de plusieurs dossiers, avec élimination des comptes réciproques (liaison, comptes de groupe). */
export function consolider(dossiers: { nom: string; lignes: { compte: string; debit: number; credit: number; tiersNom?: string | null }[] }[], prefixesElimines: string[]) {
  const noms = dossiers.map((d) => d.nom.toLowerCase());
  const m = new Map<string, { compte: string; debit: number; credit: number }>();
  const eliminations: { dossier: string; compte: string; montant: number; motif: string }[] = [];
  for (const d of dossiers) {
    const elim = new Map<string, number>();
    for (const l of d.lignes) {
      const groupe = l.tiersNom && noms.some((n) => n !== d.nom.toLowerCase() && (n.includes(l.tiersNom!.toLowerCase()) || l.tiersNom!.toLowerCase().includes(n)));
      if (prefixesElimines.some((p) => l.compte.startsWith(p)) || groupe) { elim.set(`${l.compte}|${groupe ? "tiers du groupe" : "compte de liaison"}`, (elim.get(`${l.compte}|${groupe ? "tiers du groupe" : "compte de liaison"}`) ?? 0) + l.debit - l.credit); continue; }
      const x = m.get(l.compte) ?? { compte: l.compte, debit: 0, credit: 0 };
      x.debit += l.debit; x.credit += l.credit; m.set(l.compte, x);
    }
    for (const [k, v] of elim) if (Math.abs(v) > 0.005) { const [compte, motif] = k.split("|"); eliminations.push({ dossier: d.nom, compte, montant: r2(v), motif }); }
  }
  const balance = [...m.values()].map((x) => ({ compte: x.compte, intitule: intituleCompte(x.compte), debit: r2(x.debit), credit: r2(x.credit), solde: r2(x.debit - x.credit) })).sort((a, b) => a.compte.localeCompare(b.compte));
  const resultat = r2(-balance.filter((b) => /^[6-8]/.test(b.compte)).reduce((s, b) => s + b.solde, 0)) || 0;
  const ecartEliminations = r2(eliminations.reduce((s, e) => s + e.montant, 0));
  return { balance, eliminations, resultat, ecartEliminations };
}
