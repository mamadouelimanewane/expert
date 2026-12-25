// Tableau des flux de trésorerie SYSCOHADA (modèle du système normal, lignes ZA à ZH).
// Investissement et financement : mouvements de trésorerie classés d'après leur contrepartie.
// Activités opérationnelles : capacité d'autofinancement globale (CAFG) et variations du BFR, rapprochées
// de la trésorerie : l'écart éventuel est affiché, jamais masqué. Classement à revoir par l'expert-comptable.
const r = (n: number) => Math.round(n);
export type LigneTft = { ecritureId: string; compte: string; debit: number; credit: number };
export const LIBELLES_TFT: Record<string, string> = {
  ZA: "Trésorerie nette au début de l'exercice", FA: "Capacité d'autofinancement globale (CAFG)", FB: "− Variation de l'actif circulant HAO", FC: "− Variation des stocks", FD: "− Variation des créances", FE: "+ Variation du passif circulant",
  ZB: "Flux de trésorerie provenant des activités opérationnelles", FF: "− Décaissements liés aux acquisitions d'immobilisations incorporelles", FG: "− Décaissements liés aux acquisitions d'immobilisations corporelles", FH: "− Décaissements liés aux acquisitions d'immobilisations financières", FI: "+ Encaissements liés aux cessions d'immobilisations incorporelles et corporelles", FJ: "+ Encaissements liés aux cessions d'immobilisations financières",
  ZC: "Flux de trésorerie provenant des activités d'investissement", FK: "+ Augmentations de capital par apports nouveaux", FL: "+ Subventions d'investissement reçues", FM: "− Prélèvements sur le capital", FN: "− Dividendes versés",
  ZD: "Flux de trésorerie provenant des capitaux propres", FO: "+ Emprunts", FP: "+ Autres dettes financières", FQ: "− Remboursements des emprunts et autres dettes financières",
  ZE: "Flux de trésorerie provenant des capitaux étrangers", ZF: "Flux de trésorerie provenant des activités de financement", ZG: "Variation de la trésorerie nette de la période", ZH: "Trésorerie nette à la fin de l'exercice",
};

const tresorerie = (c: string) => /^5[0-8]/.test(c);
const soldes = (ls: LigneTft[]) => { const m = new Map<string, number>(); for (const l of ls) m.set(l.compte, (m.get(l.compte) ?? 0) + l.debit - l.credit); return m; };
const somme = (m: Map<string, number>, f: (c: string, v: number) => boolean) => { let s = 0; for (const [c, v] of m) if (f(c, v)) s += v; return s; };

export function tableauFluxTresorerie(ouverture: LigneTft[], mouvements: LigneTft[]) {
  const o = soldes(ouverture), f = soldes([...ouverture, ...mouvements]), mv = soldes(mouvements);
  const tresoNette = (m: Map<string, number>) => somme(m, (c) => tresorerie(c));
  const ZA = tresoNette(o), ZH = tresoNette(f);
  // CAFG = résultat + dotations − reprises − produits de cession + valeur comptable des cessions (transferts de charges exclus)
  const resultat = -somme(mv, (c) => /^[678]/.test(c));
  const dotations = somme(mv, (c) => /^(68|69|85)/.test(c));
  const reprises = -somme(mv, (c) => /^(79|86|798|799)/.test(c));
  const cessions = -somme(mv, (c) => /^82/.test(c)), vnc = somme(mv, (c) => /^81/.test(c));
  const FA = resultat + dotations - reprises - cessions + vnc;
  const circulant = (m: Map<string, number>, sens: "actif" | "passif", hao = false) => somme(m, (c, v) => /^4[0-8]/.test(c) && !/^(44[45]|449|47[1-5]|478|479)/.test(c) && (hao ? /^48[5-8]/.test(c) : !/^48/.test(c)) && (sens === "actif" ? v > 0 : v < 0));
  const FB = -(circulant(f, "actif", true) - circulant(o, "actif", true));
  const FC = -(somme(f, (c) => /^3/.test(c)) - somme(o, (c) => /^3/.test(c)));
  const FD = -(circulant(f, "actif") - circulant(o, "actif"));
  const FE = -(circulant(f, "passif") - circulant(o, "passif"));
  const ZBindirect = FA + FB + FC + FD + FE;
  // Mouvements de trésorerie par contrepartie
  const parE = new Map<string, LigneTft[]>();
  for (const l of mouvements) { const x = parE.get(l.ecritureId); if (x) x.push(l); else parE.set(l.ecritureId, [l]); }
  const flux: Record<string, number> = { FF: 0, FG: 0, FH: 0, FI: 0, FJ: 0, FK: 0, FL: 0, FM: 0, FN: 0, FO: 0, FP: 0, FQ: 0 };
  let operationnelDirect = 0;
  for (const ls of parE.values()) {
    const t = ls.filter((l) => tresorerie(l.compte)), autres = ls.filter((l) => !tresorerie(l.compte));
    const net = t.reduce((s, l) => s + l.debit - l.credit, 0);
    if (!t.length || !autres.length || Math.abs(net) < 0.005) continue;
    const poids = autres.reduce((s, l) => s + Math.abs(l.debit - l.credit), 0) || 1;
    for (const l of autres) {
      const part = (net * Math.abs(l.debit - l.credit)) / poids, c = l.compte;
      const cle = /^2[01]/.test(c) || /^4811/.test(c) ? (part < 0 ? "FF" : "FI") : /^2[2-4]/.test(c) || /^481[2-9]|^482/.test(c) ? (part < 0 ? "FG" : "FI") : /^2[67]/.test(c) ? (part < 0 ? "FH" : "FJ") : /^(82|485)/.test(c) ? "FI" : /^10[1-3]/.test(c) && part > 0 ? "FK" : /^14/.test(c) ? "FL" : /^(104|109)/.test(c) ? "FM" : /^(465|12)/.test(c) && part < 0 ? "FN" : /^16[1-3]/.test(c) ? (part > 0 ? "FO" : "FQ") : /^1[67]/.test(c) ? (part > 0 ? "FP" : "FQ") : null;
      if (cle) flux[cle] += part; else operationnelDirect += part;
    }
  }
  const ZC = flux.FF + flux.FG + flux.FH + flux.FI + flux.FJ, ZD = flux.FK + flux.FL + flux.FM + flux.FN, ZE = flux.FO + flux.FP + flux.FQ, ZF = ZD + ZE;
  const ZG = ZH - ZA, ZB = ZG - ZC - ZF;
  const lignes: Record<string, number> = { ZA, FA, FB, FC, FD, FE, ZB, ...flux, ZC, ZD, ZE, ZF, ZG, ZH };
  return { lignes: Object.fromEntries(Object.entries(lignes).map(([k, v]) => [k, r(v)])), ordre: Object.keys(LIBELLES_TFT), ecartOperationnel: r(ZB - ZBindirect), operationnelDirect: r(operationnelDirect), controle: { tresorerieBilan: r(ZH), variation: r(ZG) } };
}
