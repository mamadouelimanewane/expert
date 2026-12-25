// Contrôles de révision automatiques sur les écritures validées d'un exercice.
// Chaque contrôle renvoie une anomalie expliquée : où, combien, et ce qu'il faut faire.
import { intituleCompte } from "./plan";

export type Gravite = "BLOQUANT" | "ALERTE" | "INFO";
export type Anomalie = { code: string; gravite: Gravite; titre: string; detail: string; comptes?: string[]; montant?: number; action?: string };
type L = { id: string; ecritureId: string; compte: string; debit: number; credit: number; date: Date; tiersId?: string | null; lettrage?: string | null; libelle: string };
type E = { id: string; journal: string; numero: number | null; date: Date; piece: string | null; libelle: string; origine: string | null };
const r2 = (n: number) => Math.round(n * 100) / 100;
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;

function soldes(lignes: L[]) {
  const m = new Map<string, number>();
  for (const l of lignes) m.set(l.compte, (m.get(l.compte) ?? 0) + l.debit - l.credit);
  return m;
}
const somme = (s: Map<string, number>, f: (c: string) => boolean) => r2([...s.entries()].filter(([c]) => f(c)).reduce((a, [, v]) => a + v, 0));

export function controlesRevision(p: { lignes: L[]; ecritures: E[]; brouillons: number; moisClos: string[]; moisEcoules: string[]; maintenant: Date; tauxTVA?: number; seuils?: { joursTiersAnciens?: number; tvaMin?: number; tvaMax?: number } }): Anomalie[] {
  const seuil = { joursTiersAnciens: 180, tvaMin: 0.5, tvaMax: 1.2, ...p.seuils };
  const a: Anomalie[] = [];
  const s = soldes(p.lignes);
  const td = r2(p.lignes.reduce((x, l) => x + l.debit, 0)), tc = r2(p.lignes.reduce((x, l) => x + l.credit, 0));
  if (td !== tc) a.push({ code: "BALANCE", gravite: "BLOQUANT", titre: "Balance déséquilibrée", detail: `Débits ${fcfa(td)} contre crédits ${fcfa(tc)}.`, action: "Rechercher l'écriture en cause dans le journal." });

  // Sens anormaux
  const sens: [RegExp, "D" | "C", Gravite, string, string][] = [
    [/^57/, "C", "BLOQUANT", "Caisse créditrice", "Une caisse ne peut pas être négative : sortie saisie avant l'entrée, ou dépense non justifiée."],
    [/^52/, "C", "ALERTE", "Banque créditrice", "Découvert réel (reclasser au 565 à la clôture) ou opération mal saisie."],
    [/^40/, "D", "ALERTE", "Fournisseur débiteur", "Avance, avoir ou paiement en double : à reclasser au 409 si justifié."],
    [/^41/, "C", "ALERTE", "Client créditeur", "Avance, avoir ou encaissement en double : à reclasser au 419 si justifié."],
    [/^10/, "D", "BLOQUANT", "Capital débiteur", "Le capital est un compte de passif : vérifier la saisie."],
    [/^28/, "D", "ALERTE", "Amortissements débiteurs", "Cumul d'amortissements supérieur aux dotations : sortie d'immobilisation mal passée ?"],
    [/^6/, "C", "ALERTE", "Charge créditrice", "Une charge nette créditrice traduit souvent une inversion de sens ou un avoir mal imputé."],
    [/^7/, "D", "ALERTE", "Produit débiteur", "Un produit net débiteur traduit souvent une inversion de sens ou un avoir mal imputé."],
  ];
  for (const [re, anormal, gravite, titre, explication] of sens) {
    const comptes = [...s.entries()].filter(([c, v]) => re.test(c) && (anormal === "D" ? v > 0.5 : v < -0.5));
    if (comptes.length) a.push({ code: `SENS_${titre}`, gravite, titre, detail: `${comptes.map(([c, v]) => `${c} ${intituleCompte(c)} : ${fcfa(Math.abs(v))}`).slice(0, 8).join(" ; ")}${comptes.length > 8 ? " …" : ""}. ${explication}`, comptes: comptes.map(([c]) => c), montant: r2(comptes.reduce((x, [, v]) => x + Math.abs(v), 0)) });
  }

  // Comptes d'attente et virements internes
  const attente = [...s.entries()].filter(([c, v]) => /^47[1-6]/.test(c) && Math.abs(v) > 0.5);
  if (attente.length) a.push({ code: "ATTENTE", gravite: "ALERTE", titre: "Comptes d'attente non soldés", detail: attente.map(([c, v]) => `${c} : ${fcfa(v)}`).join(" ; "), comptes: attente.map(([c]) => c), montant: r2(attente.reduce((x, [, v]) => x + Math.abs(v), 0)), action: "Obtenir les pièces et imputer définitivement avant la clôture." });
  const virements = somme(s, (c) => c.startsWith("585"));
  if (Math.abs(virements) > 0.5) a.push({ code: "VIREMENTS", gravite: "ALERTE", titre: "Virements internes non soldés", detail: `Le 585 présente un solde de ${fcfa(virements)} : une jambe du transfert banque ↔ caisse manque.`, comptes: ["585"] });

  // TVA
  const ca = -somme(s, (c) => /^70[1-7]/.test(c));
  const collectee = -somme(s, (c) => c.startsWith("443"));
  const taux = p.tauxTVA ?? 18;
  if (ca > 0) {
    const attendue = (ca * taux) / 100;
    if (collectee < attendue * seuil.tvaMin || collectee > attendue * seuil.tvaMax) a.push({ code: "TVA_CA", gravite: "ALERTE", titre: "TVA collectée incohérente avec le chiffre d'affaires", detail: `TVA collectée ${fcfa(collectee)} pour un chiffre d'affaires de ${fcfa(ca)}, soit ${Math.round((collectee / ca) * 1000) / 10} % (taux normal ${taux} %). Ventes exonérées, export ou TVA oubliée ?`, comptes: ["443", "70"] });
  }
  const deductible = somme(s, (c) => c.startsWith("445"));
  if (deductible > 0 && collectee >= 0 && deductible > collectee * 1.5 && deductible > 1_000_000) a.push({ code: "TVA_CREDIT", gravite: "INFO", titre: "Crédit de TVA important", detail: `TVA déductible ${fcfa(deductible)} contre collectée ${fcfa(collectee)} : vérifier le droit à déduction et envisager une demande de remboursement.` });

  // Tiers
  const sansTiers = p.lignes.filter((l) => /^4[01]/.test(l.compte) && !l.tiersId);
  if (sansTiers.length) a.push({ code: "SANS_TIERS", gravite: "INFO", titre: "Lignes clients ou fournisseurs sans tiers", detail: `${sansTiers.length} ligne(s) sur les comptes 40/41 ne sont rattachées à aucun tiers : le suivi individuel et la balance âgée sont incomplets.` });
  const vieilles = p.lignes.filter((l) => /^4[01]/.test(l.compte) && !l.lettrage && l.debit - l.credit !== 0 && p.maintenant.getTime() - l.date.getTime() > seuil.joursTiersAnciens * 86_400_000);
  if (vieilles.length) a.push({ code: "VIEUX_TIERS", gravite: "ALERTE", titre: `Créances ou dettes de plus de ${seuil.joursTiersAnciens} jours non lettrées`, detail: `${vieilles.length} ligne(s), ${fcfa(vieilles.reduce((x, l) => x + Math.abs(l.debit - l.credit), 0))} : lettrer ce qui est réglé, provisionner les créances douteuses (491), relancer.`, action: "Lettrage automatique puis revue tiers par tiers." });

  // Immobilisations sans dotation
  const immobilise = somme(s, (c) => /^2[1-4]/.test(c));
  const dotations = somme(s, (c) => c.startsWith("681"));
  if (immobilise > 0 && dotations <= 0) a.push({ code: "DOTATIONS", gravite: "ALERTE", titre: "Immobilisations sans dotation aux amortissements", detail: `${fcfa(immobilise)} d'immobilisations amortissables au bilan, aucune dotation (681) sur l'exercice.`, action: "Générer les dotations depuis l'onglet Paie, immobilisations & stocks." });

  // Doublons potentiels
  const parCle = new Map<string, E[]>();
  const montantDe = new Map<string, number>();
  for (const l of p.lignes) montantDe.set(l.ecritureId, (montantDe.get(l.ecritureId) ?? 0) + l.debit);
  for (const e of p.ecritures) {
    if (e.origine === "A_NOUVEAUX" || e.origine === "CONTREPASSATION") continue;
    const k = `${e.journal}|${e.date.toISOString().slice(0, 10)}|${Math.round((montantDe.get(e.id) ?? 0) * 100)}|${(e.piece ?? e.libelle).toLowerCase()}`;
    { const _l = parCle.get(k); if (_l) _l.push(e); else parCle.set(k, [e]); };
  }
  const doublons = [...parCle.values()].filter((g) => g.length > 1);
  if (doublons.length) a.push({ code: "DOUBLONS", gravite: "ALERTE", titre: "Écritures en double possibles", detail: doublons.slice(0, 6).map((g) => `${g.map((e) => `${e.journal}${e.numero ?? ""}`).join(" = ")} (${g[0].piece ?? g[0].libelle}, ${fcfa(montantDe.get(g[0].id) ?? 0)})`).join(" ; "), action: "Contrepasser le doublon s'il est confirmé." });

  // Organisation
  if (p.brouillons) a.push({ code: "BROUILLONS", gravite: "INFO", titre: "Brouillons non validés", detail: `${p.brouillons} écriture(s) en brouillon n'entrent ni dans les états ni dans les éditions légales.` });
  const nonClos = p.moisEcoules.filter((m) => !p.moisClos.includes(m));
  if (nonClos.length >= 2) a.push({ code: "PERIODES", gravite: "INFO", titre: "Périodes écoulées non verrouillées", detail: `${nonClos.slice(0, 12).join(", ")} : verrouiller les mois révisés protège contre les saisies tardives.` });

  const ordre: Record<Gravite, number> = { BLOQUANT: 0, ALERTE: 1, INFO: 2 };
  return a.sort((x, y) => ordre[x.gravite] - ordre[y.gravite]);
}
