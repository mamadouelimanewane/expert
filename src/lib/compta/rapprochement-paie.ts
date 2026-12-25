// Rapprochement paie / comptabilité : totaux des bulletins d'un mois comparés aux mouvements des comptes de personnel.
const r = (n: number) => Math.round(n);
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

/** « Juin 2026 », « 06/2026 » ou « 2026-06 » → « 2026-06 ». */
export function moisDePeriode(nom: string): string | null {
  const t = nom.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let m = t.match(/(\d{4})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}`;
  m = t.match(/(\d{1,2})\s*[/.-]\s*(\d{4})/); if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  const i = MOIS.findIndex((x) => t.includes(x)), a = t.match(/(\d{4})/);
  return i >= 0 && a ? `${a[1]}-${String(i + 1).padStart(2, "0")}` : null;
}

export type TotauxBulletins = { brut: number; net: number; impots: number; salariales: number; patronales: number };
export function rapprocherPaie(b: TotauxBulletins, mouvements: { compte: string; debit: number; credit: number }[], comptes: { salaires: string; chargesSociales: string; personnel: string; organismesSociaux: string; impotsSalaires: string }) {
  const s = (pref: string, sens: "D" | "C") => mouvements.filter((l) => l.compte.startsWith(pref)).reduce((t, l) => t + (sens === "D" ? l.debit : l.credit), 0);
  const p3 = (c: string) => c.slice(0, 3);
  const points = [
    { libelle: "Salaires bruts", paie: b.brut, compta: s(p3(comptes.salaires), "D") },
    { libelle: "Charges sociales patronales", paie: b.patronales, compta: s(p3(comptes.chargesSociales), "D") },
    { libelle: "Net à payer", paie: b.brut - b.salariales - b.impots, compta: s(p3(comptes.personnel), "C") },
    { libelle: "Cotisations sociales (salariales et patronales)", paie: b.salariales + b.patronales, compta: s(p3(comptes.organismesSociaux), "C") },
    { libelle: "Retenues fiscales sur salaires", paie: b.impots, compta: s(p3(comptes.impotsSalaires), "C") },
  ].map((x) => ({ ...x, paie: r(x.paie), compta: r(x.compta), ecart: r(x.compta - x.paie) }));
  return { points, concordant: points.every((x) => Math.abs(x.ecart) < 1) };
}
