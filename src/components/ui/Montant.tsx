/** Montant affiché toujours de la même façon : séparateur de milliers, aligné à droite, négatif entre parenthèses et en rouge. */
export function formaterMontant(n: number | null | undefined, devise = "") {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const v = Math.round(Math.abs(n)).toLocaleString("fr-FR");
  const s = devise ? `${v} ${devise}` : v;
  return n < 0 ? `(${s})` : s;
}

export function Montant({ valeur, devise, className = "" }: { valeur: number | null | undefined; devise?: string; className?: string }) {
  const negatif = typeof valeur === "number" && valeur < 0;
  return <span className={`tabular-nums text-right whitespace-nowrap ${negatif ? "text-red-700" : ""} ${className}`}>{formaterMontant(valeur, devise)}</span>;
}
