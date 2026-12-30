// Rémunération du dirigeant : comparer salaire et dividendes pour un même budget de la société.
// Le côté salaire s'appuie sur le moteur de paie du pays (Sénégal, Côte d'Ivoire) ; les taux d'impôt sur les
// sociétés et de retenue sur dividendes sont saisis et validés par l'expert : aucun taux n'est présumé ici.

export type ResultatPaie = { brut: number; net: number; chargesPatronales: number } | null;

export type Scenario = { libelle: string; salaireBrutMensuel: number; dividendesAnnuels: number };
export type Parametres = { tauxIS: number; tauxRetenueDividendes: number; benefice: number };

/**
 * Pour chaque scénario : coût pour la société, impôt sur les sociétés économisé grâce au salaire (charge déductible),
 * net perçu par le dirigeant. Le salaire réduit le bénéfice imposable ; les dividendes sont prélevés sur le bénéfice après impôt.
 */
export function comparer(scenarios: Scenario[], p: Parametres, paie: (brutMensuel: number) => ResultatPaie) {
  return scenarios.map((s) => {
    const r = s.salaireBrutMensuel > 0 ? paie(s.salaireBrutMensuel) : { brut: 0, net: 0, chargesPatronales: 0 };
    if (!r) return { ...s, erreur: "Calcul de paie indisponible pour ce pays." };
    const coutSalaire = (r.brut + r.chargesPatronales) * 12;
    const beneficeImposable = Math.max(0, p.benefice - coutSalaire);
    const is = (beneficeImposable * p.tauxIS) / 100;
    const distribuable = Math.max(0, beneficeImposable - is);
    const dividendes = Math.min(s.dividendesAnnuels, distribuable);
    const retenue = (dividendes * p.tauxRetenueDividendes) / 100;
    const netDirigeant = r.net * 12 + dividendes - retenue;
    const prelevements = coutSalaire - r.net * 12 + is + retenue;
    return {
      ...s, erreur: null as string | null,
      coutSalaireAnnuel: Math.round(coutSalaire), netSalaireAnnuel: Math.round(r.net * 12), cotisationsEtImpotSalaire: Math.round(coutSalaire - r.net * 12),
      impotSocietes: Math.round(is), dividendesVerses: Math.round(dividendes), dividendesPlafonnes: dividendes < s.dividendesAnnuels, retenueDividendes: Math.round(retenue),
      netDirigeant: Math.round(netDirigeant), prelevementsTotaux: Math.round(prelevements), tauxPrelevement: netDirigeant + prelevements > 0 ? Math.round((prelevements / (netDirigeant + prelevements)) * 1000) / 10 : 0,
      resteEnSociete: Math.round(distribuable - dividendes),
    };
  });
}
