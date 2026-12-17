// ─────────────────────────────────────────────────────────────────────────────
// Comptabilité analytique par sections homogènes — moteur pur.
//
// À partir de la balance générale d'une période :
// 1. affectation des comptes de charges (classe 6) et de produits (classe 7)
//    aux sections, directement ou par une clé de répartition ;
// 2. répartition secondaire des sections auxiliaires (entretien, administration…)
//    vers les sections principales, prestations réciproques comprises
//    (résolution par itérations jusqu'à convergence) ;
// 3. coût de l'unité d'œuvre et résultat analytique par section principale ;
// 4. concordance avec la comptabilité générale : rien ne se perd, les charges
//    non incorporées et les comptes non affectés sont montrés.
// ─────────────────────────────────────────────────────────────────────────────

export type Section = { code: string; nom: string; type: "PRINCIPALE" | "AUXILIAIRE"; uniteOeuvre?: string | null; nbUnites?: number | null };
export type Cle = { code: string; nom: string; repartition: Record<string, number> }; // section → pourcentage
export type Regle = { prefixe: string; section?: string | null; cle?: string | null; nonIncorporable?: boolean };
export type Cession = { auxiliaire: string; repartition: Record<string, number> }; // vers sections (principales ou auxiliaires), en %
export type Plan = { sections: Section[]; cles: Cle[]; regles: Regle[]; cessions: Cession[] };
export type LigneBalance = { numero: string; debit: number; credit: number; intitule?: string };

export type ErreurPlan = string;

/** Contrôles de cohérence du plan : clés à 100 %, sections connues, auxiliaires toutes réparties. */
export function verifierPlan(p: Plan): ErreurPlan[] {
  const erreurs: string[] = [];
  const codes = new Set(p.sections.map((s) => s.code));
  if (codes.size !== p.sections.length) erreurs.push("Deux sections portent le même code.");
  for (const c of p.cles) {
    const total = Object.values(c.repartition).reduce((s, v) => s + v, 0);
    if (Math.abs(total - 100) > 0.01) erreurs.push(`La clé « ${c.nom} » totalise ${Math.round(total * 100) / 100} % au lieu de 100 %.`);
    for (const s of Object.keys(c.repartition)) if (!codes.has(s)) erreurs.push(`La clé « ${c.nom} » vise une section inconnue (${s}).`);
  }
  for (const r of p.regles) {
    if (!/^[67]\d*$/.test(r.prefixe)) erreurs.push(`Règle « ${r.prefixe} » : seuls les comptes des classes 6 et 7 sont ventilés.`);
    if (!r.nonIncorporable && !r.section && !r.cle) erreurs.push(`Règle « ${r.prefixe} » : choisissez une section ou une clé.`);
    if (r.section && !codes.has(r.section)) erreurs.push(`Règle « ${r.prefixe} » : section inconnue (${r.section}).`);
    if (r.cle && !p.cles.some((c) => c.code === r.cle)) erreurs.push(`Règle « ${r.prefixe} » : clé inconnue (${r.cle}).`);
  }
  for (const s of p.sections.filter((x) => x.type === "AUXILIAIRE")) {
    const c = p.cessions.find((x) => x.auxiliaire === s.code);
    const total = c ? Object.values(c.repartition).reduce((a, v) => a + v, 0) : 0;
    if (Math.abs(total - 100) > 0.01) erreurs.push(`La section auxiliaire « ${s.nom} » doit être répartie à 100 % (actuellement ${Math.round(total * 100) / 100} %).`);
    if (c && (c.repartition[s.code] ?? 0) > 0) erreurs.push(`La section « ${s.nom} » ne peut pas se céder à elle-même.`);
  }
  if (!p.sections.some((s) => s.type === "PRINCIPALE")) erreurs.push("Il faut au moins une section principale.");
  return erreurs;
}

/** Règle la plus précise (préfixe le plus long) qui couvre le compte. */
export function regleDuCompte(numero: string, regles: Regle[]): Regle | null {
  let meilleure: Regle | null = null;
  for (const r of regles) if (numero.startsWith(r.prefixe) && (!meilleure || r.prefixe.length > meilleure.prefixe.length)) meilleure = r;
  return meilleure;
}

export function calculer(lignes: LigneBalance[], p: Plan) {
  const sections = new Map(p.sections.map((s) => [s.code, { ...s, directes: 0, reparties: 0, primaire: 0, recu: 0, cede: 0, total: 0, produits: 0 }]));
  const cles = new Map(p.cles.map((c) => [c.code, c]));
  const nonAffectes: { numero: string; intitule: string; montant: number; nature: "CHARGE" | "PRODUIT" }[] = [];
  const nonIncorporees: { numero: string; intitule: string; montant: number }[] = [];
  let totalCharges = 0; let totalProduits = 0;

  const soldes = new Map<string, { montant: number; intitule: string }>();
  for (const l of lignes) {
    const n = String(l.numero).replace(/\s/g, "");
    if (!/^[67]/.test(n)) continue;
    const e = soldes.get(n) ?? { montant: 0, intitule: l.intitule ?? n };
    e.montant += (Number(l.debit) || 0) - (Number(l.credit) || 0);
    soldes.set(n, e);
  }

  for (const [numero, { montant: solde, intitule }] of soldes) {
    const charge = numero.startsWith("6");
    const montant = charge ? solde : -solde; // charges au débit, produits au crédit
    if (Math.abs(montant) < 0.5) continue;
    if (charge) totalCharges += montant; else totalProduits += montant;
    const r = regleDuCompte(numero, p.regles);
    if (!r) { nonAffectes.push({ numero, intitule, montant, nature: charge ? "CHARGE" : "PRODUIT" }); continue; }
    if (r.nonIncorporable) { if (charge) nonIncorporees.push({ numero, intitule, montant }); continue; }
    const repartition = r.section ? { [r.section]: 100 } : cles.get(r.cle ?? "")?.repartition;
    if (!repartition) { nonAffectes.push({ numero, intitule, montant, nature: charge ? "CHARGE" : "PRODUIT" }); continue; }
    for (const [code, pct] of Object.entries(repartition)) {
      const s = sections.get(code);
      if (!s) continue;
      const part = (montant * pct) / 100;
      if (!charge) s.produits += part;
      else if (r.section) s.directes += part;
      else s.reparties += part;
    }
  }
  for (const s of sections.values()) s.primaire = s.directes + s.reparties;

  // Répartition secondaire avec prestations réciproques : X_a = primaire_a + Σ_b pct(b→a)·X_b.
  const aux = p.sections.filter((s) => s.type === "AUXILIAIRE").map((s) => s.code);
  const cession = new Map(p.cessions.map((c) => [c.auxiliaire, c.repartition]));
  const x = new Map(aux.map((a) => [a, sections.get(a)!.primaire]));
  let iterations = 0; let ecart = Infinity;
  while (aux.length && ecart > 0.001 && iterations < 500) {
    ecart = 0; iterations++;
    for (const a of aux) {
      const recu = aux.reduce((sum, b) => sum + ((cession.get(b)?.[a] ?? 0) / 100) * x.get(b)!, 0);
      const nouveau = sections.get(a)!.primaire + recu;
      ecart = Math.max(ecart, Math.abs(nouveau - x.get(a)!));
      x.set(a, nouveau);
    }
  }
  const converge = ecart <= 0.001;
  for (const a of aux) {
    const total = x.get(a)!;
    const s = sections.get(a)!;
    s.recu = total - s.primaire;
    s.cede = total;
    for (const [dest, pct] of Object.entries(cession.get(a) ?? {})) {
      const d = sections.get(dest);
      if (d && d.type === "PRINCIPALE") d.recu += (total * pct) / 100;
    }
  }
  for (const s of sections.values()) s.total = s.type === "PRINCIPALE" ? s.primaire + s.recu : 0;

  const principales = [...sections.values()].filter((s) => s.type === "PRINCIPALE").map((s) => ({
    ...s, resultat: s.produits - s.total,
    coutUnite: s.nbUnites && s.nbUnites > 0 ? s.total / s.nbUnites : null,
  }));
  const auxiliaires = [...sections.values()].filter((s) => s.type === "AUXILIAIRE");
  const incorporees = principales.reduce((s, x) => s + x.total, 0);
  const chargesNonAffectees = nonAffectes.filter((n) => n.nature === "CHARGE").reduce((s, n) => s + n.montant, 0);
  const chargesNonIncorporees = nonIncorporees.reduce((s, n) => s + n.montant, 0);
  return {
    principales, auxiliaires, nonAffectes, nonIncorporees, converge, iterations,
    concordance: {
      totalCharges: Math.round(totalCharges), incorporees: Math.round(incorporees), nonIncorporees: Math.round(chargesNonIncorporees), nonAffectees: Math.round(chargesNonAffectees),
      ecart: Math.round(totalCharges - incorporees - chargesNonIncorporees - chargesNonAffectees),
      totalProduits: Math.round(totalProduits), produitsAffectes: Math.round(principales.reduce((s, x) => s + x.produits, 0) + auxiliaires.reduce((s, x) => s + x.produits, 0)),
      resultatGeneral: Math.round(totalProduits - totalCharges), resultatAnalytique: Math.round(principales.reduce((s, x) => s + x.resultat, 0)),
    },
  };
}

/** Plans de départ selon l'activité ; le cabinet les adapte avec le client. */
export function planModele(activite: "INDUSTRIE" | "COMMERCE" | "SERVICES"): Plan {
  if (activite === "INDUSTRIE") return {
    sections: [
      { code: "ADM", nom: "Administration", type: "AUXILIAIRE" }, { code: "ENT", nom: "Entretien et maintenance", type: "AUXILIAIRE" },
      { code: "APP", nom: "Approvisionnement", type: "PRINCIPALE", uniteOeuvre: "Tonne achetée" }, { code: "PRO", nom: "Production", type: "PRINCIPALE", uniteOeuvre: "Heure machine" },
      { code: "DIS", nom: "Distribution", type: "PRINCIPALE", uniteOeuvre: "100 FCFA de ventes" },
    ],
    cles: [{ code: "SURF", nom: "Surface occupée", repartition: { ADM: 10, ENT: 10, APP: 20, PRO: 45, DIS: 15 } }, { code: "EFF", nom: "Effectif", repartition: { ADM: 15, ENT: 10, APP: 10, PRO: 50, DIS: 15 } }],
    regles: [
      { prefixe: "60", section: "APP" }, { prefixe: "605", section: "PRO" }, { prefixe: "61", section: "DIS" }, { prefixe: "62", cle: "SURF" }, { prefixe: "63", section: "ADM" },
      { prefixe: "64", section: "ADM" }, { prefixe: "66", cle: "EFF" }, { prefixe: "67", nonIncorporable: true }, { prefixe: "68", section: "PRO" }, { prefixe: "69", nonIncorporable: true },
      { prefixe: "70", section: "DIS" }, { prefixe: "71", section: "PRO" }, { prefixe: "77", section: "ADM" },
    ],
    cessions: [{ auxiliaire: "ADM", repartition: { ENT: 10, APP: 20, PRO: 40, DIS: 30 } }, { auxiliaire: "ENT", repartition: { ADM: 5, APP: 15, PRO: 70, DIS: 10 } }],
  };
  if (activite === "COMMERCE") return {
    sections: [{ code: "ADM", nom: "Administration", type: "AUXILIAIRE" }, { code: "ACH", nom: "Achats", type: "PRINCIPALE" }, { code: "MAG", nom: "Magasin et ventes", type: "PRINCIPALE" }, { code: "LIV", nom: "Livraisons", type: "PRINCIPALE" }],
    cles: [{ code: "CA", nom: "Chiffre d'affaires", repartition: { ADM: 10, ACH: 20, MAG: 50, LIV: 20 } }],
    regles: [{ prefixe: "60", section: "ACH" }, { prefixe: "61", section: "LIV" }, { prefixe: "62", cle: "CA" }, { prefixe: "63", section: "ADM" }, { prefixe: "64", section: "ADM" }, { prefixe: "66", cle: "CA" }, { prefixe: "67", nonIncorporable: true }, { prefixe: "68", cle: "CA" }, { prefixe: "69", nonIncorporable: true }, { prefixe: "70", section: "MAG" }],
    cessions: [{ auxiliaire: "ADM", repartition: { ACH: 25, MAG: 50, LIV: 25 } }],
  };
  return {
    sections: [{ code: "ADM", nom: "Administration", type: "AUXILIAIRE" }, { code: "PRD", nom: "Production des services", type: "PRINCIPALE", uniteOeuvre: "Heure facturable" }, { code: "COM", nom: "Commercial", type: "PRINCIPALE" }],
    cles: [{ code: "TPS", nom: "Temps passé", repartition: { ADM: 15, PRD: 70, COM: 15 } }],
    regles: [{ prefixe: "60", section: "PRD" }, { prefixe: "61", section: "COM" }, { prefixe: "62", cle: "TPS" }, { prefixe: "63", section: "ADM" }, { prefixe: "64", section: "ADM" }, { prefixe: "66", cle: "TPS" }, { prefixe: "67", nonIncorporable: true }, { prefixe: "68", cle: "TPS" }, { prefixe: "69", nonIncorporable: true }, { prefixe: "70", section: "PRD" }],
    cessions: [{ auxiliaire: "ADM", repartition: { PRD: 75, COM: 25 } }],
  };
}
