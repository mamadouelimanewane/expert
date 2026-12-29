// Préparation d'un contrôle fiscal : sur la période visée, déclarations déposées et accusés, mois sans déclaration
// de TVA, documents disponibles. Le dossier rassemble ; la défense reste l'affaire de l'expert.

export type DeclarationControle = { type: string; period: string; status: string; dueDate: Date; submittedDate: Date | null; reference: string | null; accuse: boolean };

const moisEntre = (debut: string, fin: string) => {
  const r: string[] = [];
  let [a, m] = debut.split("-").map(Number);
  const [af, mf] = fin.split("-").map(Number);
  while (a < af || (a === af && m <= mf)) { r.push(`${a}-${String(m).padStart(2, "0")}`); m++; if (m > 12) { m = 1; a++; } }
  return r;
};

export function preparerControle(o: { debut: string; fin: string; declarations: DeclarationControle[]; assujettiTva: boolean }) {
  const deposees = o.declarations.filter((d) => ["SUBMITTED", "VALIDATED"].includes(d.status) || d.submittedDate);
  const points: { gravite: "ATTENTION" | "BLOQUANT" | "INFO"; texte: string }[] = [];
  const sansAccuse = deposees.filter((d) => !d.accuse && !d.reference);
  if (sansAccuse.length) points.push({ gravite: "ATTENTION", texte: `${sansAccuse.length} déclaration(s) déposée(s) sans accusé ni référence de quittance : retrouver les preuves de dépôt.` });
  const tardives = deposees.filter((d) => d.submittedDate && d.submittedDate > d.dueDate);
  if (tardives.length) points.push({ gravite: "ATTENTION", texte: `${tardives.length} dépôt(s) après l'échéance : pénalités possibles, préparer les explications.` });
  const nonDeposees = o.declarations.filter((d) => !deposees.includes(d) && d.dueDate < new Date());
  if (nonDeposees.length) points.push({ gravite: "BLOQUANT", texte: `${nonDeposees.length} déclaration(s) échue(s) non déposée(s) sur la période.` });
  if (o.assujettiTva) {
    const tva = new Set(o.declarations.filter((d) => d.type === "TVA").map((d) => d.period.slice(0, 7)));
    const manquants = moisEntre(o.debut.slice(0, 7), o.fin.slice(0, 7)).filter((m) => !tva.has(m));
    if (manquants.length) points.push({ gravite: "ATTENTION", texte: `Aucune déclaration de TVA enregistrée pour : ${manquants.join(", ")}.` });
  }
  if (!points.length) points.push({ gravite: "INFO", texte: "Déclarations et preuves de dépôt complètes sur la période, d'après Cabinet 360." });
  return { deposees: deposees.length, total: o.declarations.length, points };
}
