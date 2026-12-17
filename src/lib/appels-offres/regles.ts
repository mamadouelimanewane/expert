// ─────────────────────────────────────────────────────────────────────────────
// Appels d'offres — règles pures : décision d'y aller ou non, conformité des
// pièces, offre financière, statistiques de succès.
// ─────────────────────────────────────────────────────────────────────────────

export const TYPES_MISSION = {
  AUDIT: "Audit (financier, de projet, de subvention)",
  CAC: "Commissariat aux comptes",
  CONSEIL: "Conseil et organisation",
  INVENTAIRE: "Inventaire et immobilisations",
  ASSISTANCE_COMPTABLE: "Assistance comptable et fiscale",
  EVALUATION: "Évaluation d'entreprise ou de projet",
  FORMATION: "Formation",
  AUTRE: "Autre",
} as const;
export type TypeMission = keyof typeof TYPES_MISSION;

export const STATUTS = {
  VEILLE: "Repéré", ETUDE: "À l'étude", GO: "On y va", NO_GO: "On n'y va pas", REDACTION: "En rédaction",
  SOUMIS: "Soumis", GAGNE: "Gagné", PERDU: "Perdu", ABANDONNE: "Abandonné",
} as const;
export type StatutAO = keyof typeof STATUTS;

export const TYPES_PIECE = {
  ATTESTATION_FISCALE: "Attestation de régularité fiscale",
  ATTESTATION_SOCIALE: "Attestation de régularité sociale (CSS / IPRES)",
  INSCRIPTION_ORDRE: "Inscription au tableau de l'Ordre",
  ASSURANCE_RC: "Assurance responsabilité civile professionnelle",
  RCCM: "Registre du commerce (RCCM)",
  NINEA: "NINEA",
  STATUTS: "Statuts du cabinet",
  BILAN: "États financiers du cabinet",
  AUTRE: "Autre pièce",
} as const;
export type TypePiece = keyof typeof TYPES_PIECE;

export const estTypeMission = (x: unknown): x is TypeMission => typeof x === "string" && x in TYPES_MISSION;
export const estStatut = (x: unknown): x is StatutAO => typeof x === "string" && x in STATUTS;
export const estTypePiece = (x: unknown): x is TypePiece => typeof x === "string" && x in TYPES_PIECE;

export type PieceExigee = { libelle: string; type: TypePiece | "OFFRE"; fournie?: boolean };
export type PieceDuCabinet = { id: string; type: string; libelle: string; expireLe: Date | null };
export type Reference = { typeMission: string; bailleur: string | null; annee: number; montant: number | null };
export type Cv = { nom: string; titre: string; anneesExperience: number; competences: string[] };
export type ExpertCle = { profil: string; anneesMin?: number };
export type Criteres = { referencesExigees?: number; anneesReference?: number; expertsCles?: ExpertCle[] };

/** Pièces habituellement exigées pour une mission d'audit ou de conseil, à ajuster selon le dossier. */
export function piecesStandard(): PieceExigee[] {
  return [
    { libelle: "Lettre de soumission signée", type: "OFFRE" },
    { libelle: "Offre technique", type: "OFFRE" },
    { libelle: "Offre financière", type: "OFFRE" },
    { libelle: TYPES_PIECE.ATTESTATION_FISCALE, type: "ATTESTATION_FISCALE" },
    { libelle: TYPES_PIECE.ATTESTATION_SOCIALE, type: "ATTESTATION_SOCIALE" },
    { libelle: TYPES_PIECE.INSCRIPTION_ORDRE, type: "INSCRIPTION_ORDRE" },
    { libelle: TYPES_PIECE.RCCM, type: "RCCM" },
    { libelle: TYPES_PIECE.NINEA, type: "NINEA" },
    { libelle: "CV des experts clés, signés", type: "OFFRE" },
    { libelle: "Attestations de bonne exécution des références", type: "OFFRE" },
  ];
}

export type EtatPiece = "VALIDE" | "EXPIRE_AVANT_DATE_LIMITE" | "EXPIREE" | "MANQUANTE" | "A_FOURNIR" | "FOURNIE";

/** Conformité administrative : chaque pièce exigée confrontée aux pièces du cabinet, à la date limite de dépôt. */
export function conformite(exigees: PieceExigee[], pieces: PieceDuCabinet[], dateLimite: Date | null, aujourdHui: Date) {
  const reference = dateLimite && dateLimite > aujourdHui ? dateLimite : aujourdHui;
  const lignes = exigees.map((p) => {
    if (p.type === "OFFRE") return { ...p, etat: (p.fournie ? "FOURNIE" : "A_FOURNIR") as EtatPiece, piece: null as PieceDuCabinet | null };
    const candidates = pieces.filter((x) => x.type === p.type).sort((a, b) => (b.expireLe?.getTime() ?? Infinity) - (a.expireLe?.getTime() ?? Infinity));
    const meilleure = candidates[0] ?? null;
    let etat: EtatPiece;
    if (!meilleure) etat = "MANQUANTE";
    else if (!meilleure.expireLe || meilleure.expireLe >= reference) etat = "VALIDE";
    else if (meilleure.expireLe >= aujourdHui) etat = "EXPIRE_AVANT_DATE_LIMITE";
    else etat = "EXPIREE";
    return { ...p, etat, piece: meilleure };
  });
  const bloquantes = lignes.filter((l) => l.etat !== "VALIDE" && l.etat !== "FOURNIE");
  return { lignes, complet: bloquantes.length === 0, aRegler: bloquantes.length };
}

export type Facteur = { critere: string; points: number; max: number; detail: string; bloquant?: boolean };

/** Score de 0 à 100 et verdict : GO (≥ 65), À ÉTUDIER (40 à 64), NO GO (< 40 ou bloquant). */
export function scoreGoNoGo(opts: {
  typeMission: string; bailleur: string | null; dateLimite: Date | null; criteres: Criteres | null;
  references: Reference[]; cvs: Cv[]; conformiteAdministrative: ReturnType<typeof conformite>; aujourdHui: Date;
}) {
  const f: Facteur[] = [];
  const annee = opts.aujourdHui.getUTCFullYear();
  const fenetre = opts.criteres?.anneesReference ?? 5;
  const pertinentes = opts.references.filter((r) => r.typeMission === opts.typeMission && r.annee >= annee - fenetre);
  const exigees = Math.max(1, opts.criteres?.referencesExigees ?? 2);
  f.push({
    critere: "Références similaires", max: 30, points: Math.round(Math.min(1, pertinentes.length / exigees) * 30),
    detail: `${pertinentes.length} référence(s) du même type sur ${fenetre} ans, ${exigees} attendue(s)`,
    bloquant: pertinentes.length === 0,
  });

  const memeBailleur = opts.bailleur ? opts.references.filter((r) => r.bailleur && r.bailleur.toLowerCase() === opts.bailleur!.toLowerCase()).length : 0;
  f.push({ critere: "Connaissance du bailleur", max: 10, points: memeBailleur >= 2 ? 10 : memeBailleur === 1 ? 6 : 0, detail: opts.bailleur ? `${memeBailleur} mission(s) déjà réalisée(s) pour ${opts.bailleur}` : "Pas de bailleur indiqué" });

  const experts = opts.criteres?.expertsCles ?? [];
  if (experts.length) {
    const couverts = experts.filter((e) => opts.cvs.some((cv) => {
      const texte = `${cv.titre} ${cv.competences.join(" ")}`.toLowerCase();
      const mots = e.profil.toLowerCase().split(/[\s,/]+/).filter((m) => m.length > 3);
      return mots.some((m) => texte.includes(m)) && cv.anneesExperience >= (e.anneesMin ?? 0);
    }));
    f.push({ critere: "Experts clés disponibles", max: 25, points: Math.round((couverts.length / experts.length) * 25), detail: `${couverts.length} profil(s) sur ${experts.length} couverts par les CV du cabinet`, bloquant: couverts.length === 0 });
  } else {
    f.push({ critere: "Experts clés disponibles", max: 25, points: opts.cvs.length ? 18 : 0, detail: opts.cvs.length ? `${opts.cvs.length} CV disponibles ; profils exigés non précisés` : "Aucun CV enregistré" });
  }

  const c = opts.conformiteAdministrative;
  const admin = c.lignes.filter((l) => l.type !== "OFFRE");
  const valides = admin.filter((l) => l.etat === "VALIDE").length;
  f.push({ critere: "Pièces administratives", max: 15, points: admin.length ? Math.round((valides / admin.length) * 15) : 15, detail: `${valides} sur ${admin.length} valides à la date limite` });

  let delaiPoints = 0; let delaiDetail = "Date limite non renseignée"; let delaiBloquant = false;
  if (opts.dateLimite) {
    const jours = Math.floor((opts.dateLimite.getTime() - opts.aujourdHui.getTime()) / 86_400_000);
    delaiBloquant = jours < 0;
    delaiPoints = jours < 0 ? 0 : jours < 3 ? 2 : jours < 7 ? 8 : jours < 14 ? 14 : 20;
    delaiDetail = jours < 0 ? "Date limite dépassée" : `${jours} jour(s) avant la date limite`;
  } else delaiPoints = 10;
  f.push({ critere: "Délai de préparation", max: 20, points: delaiPoints, detail: delaiDetail, bloquant: delaiBloquant });

  const total = f.reduce((s, x) => s + x.points, 0);
  const max = f.reduce((s, x) => s + x.max, 0);
  const score = Math.round((total / max) * 100);
  const bloquants = f.filter((x) => x.bloquant);
  const verdict: "GO" | "A_ETUDIER" | "NO_GO" = delaiBloquant ? "NO_GO" : bloquants.length ? (score >= 50 ? "A_ETUDIER" : "NO_GO") : score >= 65 ? "GO" : score >= 40 ? "A_ETUDIER" : "NO_GO";
  return { score, verdict, facteurs: f };
}

export type LigneFinanciere = { profil: string; jours: number; taux: number; coutJournalier?: number | null };

/** Offre financière : honoraires, frais, TVA ; marge si le coût interne des profils est connu. */
export function calculOffreFinanciere(o: { lignes: LigneFinanciere[]; fraisRemboursables?: number; tauxTva?: number; remisePourcent?: number }) {
  const arrondi = (n: number) => Math.round(n);
  const lignes = o.lignes.filter((l) => l.profil.trim() && l.jours > 0 && l.taux >= 0).map((l) => ({ ...l, montant: arrondi(l.jours * l.taux) }));
  const honorairesBruts = lignes.reduce((s, l) => s + l.montant, 0);
  const remise = arrondi(honorairesBruts * Math.min(Math.max(o.remisePourcent ?? 0, 0), 50) / 100);
  const honoraires = honorairesBruts - remise;
  const frais = arrondi(Math.max(o.fraisRemboursables ?? 0, 0));
  const totalHT = honoraires + frais;
  const tauxTva = o.tauxTva ?? 18;
  const tva = arrondi(totalHT * tauxTva / 100);
  const coutConnu = lignes.every((l) => typeof l.coutJournalier === "number" && l.coutJournalier >= 0);
  const coutInterne = coutConnu ? arrondi(lignes.reduce((s, l) => s + l.jours * (l.coutJournalier as number), 0)) : null;
  return {
    lignes, joursTotal: lignes.reduce((s, l) => s + l.jours, 0), honorairesBruts, remise, honoraires, frais, totalHT, tauxTva, tva, totalTTC: totalHT + tva,
    coutInterne, marge: coutInterne === null ? null : honoraires - coutInterne,
    tauxMarge: coutInterne === null || honoraires === 0 ? null : Math.round(((honoraires - coutInterne) / honoraires) * 1000) / 10,
  };
}

/** Taux de succès et écart de prix avec les attributaires, par type de mission. */
export function statistiques(aos: { typeMission: string; statut: string; prixPropose: number | null; prixGagnant: number | null }[]) {
  const parType = new Map<string, { soumis: number; gagnes: number; montantGagne: number; ecarts: number[] }>();
  for (const a of aos) {
    if (!["SOUMIS", "GAGNE", "PERDU"].includes(a.statut)) continue;
    const t = parType.get(a.typeMission) ?? { soumis: 0, gagnes: 0, montantGagne: 0, ecarts: [] };
    t.soumis++;
    if (a.statut === "GAGNE") { t.gagnes++; t.montantGagne += a.prixPropose ?? 0; }
    if (a.statut === "PERDU" && a.prixPropose && a.prixGagnant) t.ecarts.push((a.prixPropose - a.prixGagnant) / a.prixGagnant);
    parType.set(a.typeMission, t);
  }
  const lignes = [...parType.entries()].map(([type, t]) => {
    const decides = t.soumis - (aos.filter((a) => a.typeMission === type && a.statut === "SOUMIS").length);
    return {
      type, soumis: t.soumis, gagnes: t.gagnes, enAttente: t.soumis - decides,
      tauxSucces: decides > 0 ? Math.round((t.gagnes / decides) * 100) : null,
      montantGagne: t.montantGagne,
      ecartPrixMoyen: t.ecarts.length ? Math.round((t.ecarts.reduce((s, x) => s + x, 0) / t.ecarts.length) * 100) : null,
    };
  });
  const decidesTotal = lignes.reduce((s, l) => s + (l.soumis - l.enAttente), 0);
  const gagnesTotal = lignes.reduce((s, l) => s + l.gagnes, 0);
  return { lignes, tauxGlobal: decidesTotal ? Math.round((gagnesTotal / decidesTotal) * 100) : null, montantGagne: lignes.reduce((s, l) => s + l.montantGagne, 0) };
}
