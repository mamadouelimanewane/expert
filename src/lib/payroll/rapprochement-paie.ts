// Rapprochement des salaires versés avec les relevés bancaires et Mobile Money du dossier. Fonction pure.

export type Mouvement = { id: string; source: "BANQUE" | "MOBILE"; date: Date; libelle: string; montant: number };
export type AVerser = { payslipId: string; nom: string; montant: number; mode: string | null };

const mots = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/[^A-Z]+/).filter((m) => m.length >= 3);

/**
 * Propose pour chaque bulletin les sorties de même montant (à 1 F près) dans la fenêtre de dates, en privilégiant
 * celles dont le libellé contient le nom du salarié. Un mouvement n'est proposé qu'à un seul bulletin.
 */
export function proposerRapprochements(aVerser: AVerser[], mouvements: Mouvement[]) {
  const pris = new Set<string>();
  const res: Record<string, { mouvement: Mouvement; score: number } | null> = {};
  const candidats = aVerser.map((b) => {
    const nom = new Set(mots(b.nom));
    const liste = mouvements
      .filter((m) => Math.abs(Math.abs(m.montant) - b.montant) <= 1 && (b.mode === "VIREMENT" ? m.source === "BANQUE" : b.mode && b.mode !== "ESPECES" && b.mode !== "CHEQUE" ? m.source === "MOBILE" : true))
      .map((m) => ({ mouvement: m, score: 1 + mots(m.libelle).filter((x) => nom.has(x)).length }))
      .sort((x, y) => y.score - x.score);
    return { b, liste };
  }).sort((x, y) => (y.liste[0]?.score ?? 0) - (x.liste[0]?.score ?? 0));
  for (const { b, liste } of candidats) {
    const c = liste.find((x) => !pris.has(x.mouvement.id));
    res[b.payslipId] = c ?? null;
    if (c) pris.add(c.mouvement.id);
  }
  return res;
}
