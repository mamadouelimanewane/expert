// Tableau de bord mensuel d'un dossier, tiré des écritures validées du journal comptable :
// activité du mois, cumul de l'exercice, trésorerie, créances clients et dettes fournisseurs.
type L = { compte: string; debit: number; credit: number; date: Date };
const r = (n: number) => Math.round(n);

function agreger(lignes: L[]) {
  let ca = 0, produits = 0, charges = 0;
  for (const l of lignes) {
    if (/^70[1-7]/.test(l.compte)) ca += l.credit - l.debit;
    if (l.compte[0] === "7") produits += l.credit - l.debit;
    if (l.compte[0] === "6") charges += l.debit - l.credit;
  }
  return { ca: r(ca), produits: r(produits), charges: r(charges), resultat: r(produits - charges) };
}
const solde = (lignes: L[], prefixes: string[]) => r(lignes.filter((l) => prefixes.some((p) => l.compte.startsWith(p))).reduce((s, l) => s + l.debit - l.credit, 0));

/** `lignes` : toutes les lignes validées de l'exercice (à-nouveaux compris) ; `mois` : AAAA-MM. */
export function syntheseMensuelle(lignes: L[], mois: string) {
  const [a, m] = mois.split("-").map(Number);
  const debut = Date.UTC(a, m - 1, 1), fin = Date.UTC(a, m, 1), debutPrec = Date.UTC(a, m - 2, 1);
  const jusqua = lignes.filter((l) => l.date.getTime() < fin);
  const duMois = jusqua.filter((l) => l.date.getTime() >= debut);
  const prec = lignes.filter((l) => l.date.getTime() >= debutPrec && l.date.getTime() < debut && new Date(debutPrec).getUTCFullYear() === a);
  return {
    mois,
    duMois: agreger(duMois),
    moisPrecedent: prec.length ? agreger(prec) : null,
    cumul: agreger(jusqua),
    tresorerie: solde(jusqua, ["52", "53", "54", "55", "57", "56"]),
    creancesClients: solde(jusqua, ["41"]),
    dettesFournisseurs: -solde(jusqua, ["40"]),
    ecritures: duMois.length,
  };
}

const fcfa = (n: number) => `${r(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const nomMois = (mois: string) => `${MOIS[Number(mois.slice(5, 7)) - 1]} ${mois.slice(0, 4)}`;

export function messageSynthese(p: { nomClient: string; nomCabinet: string; s: ReturnType<typeof syntheseMensuelle>; lienPortail?: string | null }) {
  const { s } = p;
  const evol = s.moisPrecedent && s.moisPrecedent.ca ? ` (${s.duMois.ca >= s.moisPrecedent.ca ? "+" : ""}${Math.round(((s.duMois.ca - s.moisPrecedent.ca) / Math.abs(s.moisPrecedent.ca)) * 100)} % sur le mois précédent)` : "";
  const texte = [
    `Bonjour ${p.nomClient},`,
    "",
    `Voici le point de votre activité pour ${nomMois(s.mois)}, établi d'après votre comptabilité à jour :`,
    "",
    `• Chiffre d'affaires du mois : ${fcfa(s.duMois.ca)}${evol}`,
    `• Charges du mois : ${fcfa(s.duMois.charges)}`,
    `• Résultat du mois : ${fcfa(s.duMois.resultat)}`,
    `• Depuis le début de l'année : chiffre d'affaires ${fcfa(s.cumul.ca)}, résultat ${fcfa(s.cumul.resultat)}`,
    `• Trésorerie (banque et caisse) en fin de mois : ${fcfa(s.tresorerie)}`,
    `• Vos clients vous doivent : ${fcfa(s.creancesClients)} · vous devez à vos fournisseurs : ${fcfa(s.dettesFournisseurs)}`,
    "",
    "Ces chiffres sont provisoires tant que l'exercice n'est pas clôturé.",
    ...(p.lienPortail ? [`Détails et documents sur votre espace : ${p.lienPortail}`] : []),
    "",
    `Cordialement — ${p.nomCabinet}`,
  ].join("\n");
  return { sujet: `Votre tableau de bord — ${nomMois(s.mois)}`, texte };
}
