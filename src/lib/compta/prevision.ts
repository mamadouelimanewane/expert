// Prévision de trésorerie sur 13 semaines : solde de départ, encaissements attendus (créances clients),
// décaissements attendus (dettes fournisseurs, impôts déclarés), semaine par semaine.
export type Flux = { date: Date; montant: number; libelle: string }; // montant > 0 : encaissement
const r = (n: number) => Math.round(n);

export function previsionTresorerie(soldeInitial: number, flux: Flux[], debut: Date, semaines = 13) {
  const lundi = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), debut.getUTCDate() - ((debut.getUTCDay() + 6) % 7)));
  const res: { semaine: string; encaissements: number; decaissements: number; solde: number }[] = [];
  let solde = soldeInitial;
  for (let i = 0; i < semaines; i++) {
    const d = new Date(lundi.getTime() + i * 7 * 86_400_000), f = new Date(d.getTime() + 7 * 86_400_000);
    const dans = flux.filter((x) => (i === 0 ? x.date < f : x.date >= d && x.date < f)); // le retard tombe en première semaine
    const enc = dans.filter((x) => x.montant > 0).reduce((s, x) => s + x.montant, 0), dec = dans.filter((x) => x.montant < 0).reduce((s, x) => s - x.montant, 0);
    solde += enc - dec;
    res.push({ semaine: d.toISOString().slice(0, 10), encaissements: r(enc), decaissements: r(dec), solde: r(solde) });
  }
  const point = res.reduce((m, s) => (s.solde < m.solde ? s : m), res[0]);
  return { semaines: res, pointBas: point, tension: point.solde < 0 };
}
