// Mois de paie : clé « AAAA-MM » à partir du libellé de période (« juin 2026 », « 06/2026 », « 2026-06 »).

const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function moisDePeriode(libelle: string): string | null {
  const t = sansAccent(libelle.trim());
  let m = t.match(/^(\d{4})-(\d{1,2})$/);
  if (m) return valide(Number(m[1]), Number(m[2]));
  m = t.match(/^(\d{1,2})[/.-](\d{4})$/);
  if (m) return valide(Number(m[2]), Number(m[1]));
  const i = MOIS.findIndex((x) => t.includes(x));
  const a = t.match(/(\d{4})/);
  return i >= 0 && a ? valide(Number(a[1]), i + 1) : null;
}
const valide = (a: number, m: number) => (m >= 1 && m <= 12 && a >= 2000 && a <= 2100 ? `${a}-${String(m).padStart(2, "0")}` : null);

/** Libellé français d'un mois de paie : « juin 2026 ». */
export function libelleMois(mois: string) {
  const [a, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, 1)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Mois suivant (« 2026-12 » → « 2027-01 »). */
export function moisSuivant(mois: string, n = 1) {
  const [a, m] = mois.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
