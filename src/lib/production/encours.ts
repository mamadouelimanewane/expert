// ─────────────────────────────────────────────────────────────────────────────
// Encours non facturé et dépassements de budget — règles pures.
//
// L'argent perdu par un cabinet l'est rarement d'un coup : ce sont des heures
// passées qu'on oublie de facturer, et des budgets qu'on découvre dépassés à
// la fin. Par mission : heures et valeur non facturées, ancienneté de
// l'encours, consommation du budget comparée à l'avancement dans le temps,
// projection à terminaison et marge.
// ─────────────────────────────────────────────────────────────────────────────

export type Temps = { id: string; date: Date; duree: number; statut: "DRAFT" | "SUBMITTED" | "APPROVED" | "INVOICED"; facture: boolean; coutHoraire: number | null };
export type MissionEntree = {
  id: string; titre: string; client: string; type: string; statut: string;
  debut: Date; echeance: Date | null; heuresBudget: number | null; tauxHoraire: number | null; forfait: number | null;
};

export type Alerte = { niveau: "ROUGE" | "ORANGE"; texte: string };

export function analyserMission(m: MissionEntree, temps: Temps[], aujourdHui: Date, tauxParDefaut = 0) {
  const total = temps.reduce((s, t) => s + t.duree, 0);
  const facturees = temps.filter((t) => t.facture || t.statut === "INVOICED").reduce((s, t) => s + t.duree, 0);
  const aValider = temps.filter((t) => !t.facture && t.statut !== "INVOICED" && t.statut === "DRAFT").reduce((s, t) => s + t.duree, 0);
  const nonFacturables = temps.filter((t) => !t.facture && (t.statut === "APPROVED" || t.statut === "SUBMITTED"));
  const heuresEncours = nonFacturables.reduce((s, t) => s + t.duree, 0);
  const cout = temps.reduce((s, t) => s + t.duree * (t.coutHoraire ?? 0), 0);
  const coutConnu = temps.every((t) => t.coutHoraire != null);

  // Valeur de l'encours : au taux horaire ; au forfait, prorata de l'avancement en heures.
  let valeurEncours: number;
  let valeurProduite: number;
  if (m.forfait && m.heuresBudget) {
    const avancement = Math.min(1, (total - aValider) / m.heuresBudget);
    const dejaFacture = Math.min(1, facturees / m.heuresBudget) * m.forfait;
    valeurProduite = avancement * m.forfait;
    valeurEncours = Math.max(0, valeurProduite - dejaFacture);
  } else {
    const taux = m.tauxHoraire ?? tauxParDefaut;
    valeurEncours = heuresEncours * taux;
    valeurProduite = total * taux;
  }

  const plusAncien = nonFacturables.reduce<Date | null>((d, t) => (!d || t.date < d ? t.date : d), null);
  const ancienneteJours = plusAncien ? Math.floor((aujourdHui.getTime() - plusAncien.getTime()) / 86_400_000) : 0;

  const consommation = m.heuresBudget ? total / m.heuresBudget : null;
  let avancementTemps: number | null = null;
  if (m.echeance && m.echeance > m.debut) avancementTemps = Math.min(1, Math.max(0, (aujourdHui.getTime() - m.debut.getTime()) / (m.echeance.getTime() - m.debut.getTime())));
  const projection = consommation !== null && avancementTemps !== null && avancementTemps >= 0.2 && m.statut !== "COMPLETED" ? total / avancementTemps : null;

  const alertes: Alerte[] = [];
  if (m.heuresBudget && total > m.heuresBudget) alertes.push({ niveau: "ROUGE", texte: `Budget dépassé : ${arrondi(total)} h passées pour ${m.heuresBudget} h prévues (+${Math.round((consommation! - 1) * 100)} %).` });
  else if (consommation !== null && avancementTemps !== null && consommation - avancementTemps > 0.15 && consommation > 0.3) {
    alertes.push({ niveau: "ORANGE", texte: `${Math.round(consommation * 100)} % du budget consommé pour ${Math.round(avancementTemps * 100)} % du temps écoulé${projection ? ` : environ ${arrondi(projection)} h à terminaison` : ""}.` });
  }
  if (valeurEncours > 0 && ancienneteJours > 45) alertes.push({ niveau: "ROUGE", texte: `Travaux non facturés depuis ${ancienneteJours} jours.` });
  else if (valeurEncours > 0 && ancienneteJours > 30) alertes.push({ niveau: "ORANGE", texte: `Travaux non facturés depuis ${ancienneteJours} jours.` });
  if (aValider > 0) alertes.push({ niveau: "ORANGE", texte: `${arrondi(aValider)} h saisies mais pas encore soumises : elles ne peuvent pas être facturées.` });
  if (m.statut === "COMPLETED" && valeurEncours > 0) alertes.push({ niveau: "ROUGE", texte: "Mission terminée avec un reste à facturer." });
  if (!m.tauxHoraire && !m.forfait && !tauxParDefaut && total > 0) alertes.push({ niveau: "ORANGE", texte: "Ni taux horaire ni forfait : l'encours ne peut pas être valorisé." });

  return {
    missionId: m.id, titre: m.titre, client: m.client, type: m.type, statut: m.statut,
    heures: arrondi(total), heuresFacturees: arrondi(facturees), heuresEncours: arrondi(heuresEncours), heuresAValider: arrondi(aValider),
    valeurEncours: Math.round(valeurEncours), valeurProduite: Math.round(valeurProduite),
    cout: coutConnu ? Math.round(cout) : null, marge: coutConnu ? Math.round(valeurProduite - cout) : null,
    ancienneteJours, consommation: consommation === null ? null : Math.round(consommation * 100), avancementTemps: avancementTemps === null ? null : Math.round(avancementTemps * 100),
    projection: projection === null ? null : arrondi(projection), heuresBudget: m.heuresBudget,
    entreesAFacturer: nonFacturables.map((t) => t.id), alertes,
  };
}

function arrondi(n: number) { return Math.round(n * 10) / 10; }

export type AnalyseMission = ReturnType<typeof analyserMission>;

export function synthese(analyses: AnalyseMission[]) {
  const encours = analyses.reduce((s, a) => s + a.valeurEncours, 0);
  const tranches = { "0-30": 0, "31-60": 0, "61-90": 0, "+90": 0 } as Record<string, number>;
  for (const a of analyses) {
    if (!a.valeurEncours) continue;
    const k = a.ancienneteJours <= 30 ? "0-30" : a.ancienneteJours <= 60 ? "31-60" : a.ancienneteJours <= 90 ? "61-90" : "+90";
    tranches[k] += a.valeurEncours;
  }
  return {
    encours, tranches,
    missionsEnDepassement: analyses.filter((a) => a.alertes.some((x) => /Budget dépassé|du budget consommé/.test(x.texte))).length,
    heuresAValider: arrondi(analyses.reduce((s, a) => s + a.heuresAValider, 0)),
  };
}
