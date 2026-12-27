// MongoDB distingue un champ à null d'un champ absent. Prisma traduit `{ champ: null }` par « vaut null »
// seulement : un document créé sans ce champ (cas de tout champ facultatif non renseigné à la création)
// n'est pas trouvé. Exemples constatés : un lien d'activation neuf jugé « déjà utilisé », des lignes
// jamais lettrées absentes d'un filtre `lettrage: null`.
// Ce module réécrit les filtres `{ champ: null }` et `{ champ: { equals: null } }` des champs scalaires
// facultatifs en « null OU absent ». `{ champ: { not: null } }` est déjà juste (exclut les deux) et n'est pas touché.

export type ChampDmmf = { name: string; kind: string; type: string; isRequired: boolean; isList: boolean };
export type ModeleDmmf = { name: string; fields: readonly ChampDmmf[] };

const LOGIQUES = new Set(["AND", "OR", "NOT"]);
const FILTRES_RELATION = ["some", "every", "none", "is", "isNot"];

function estNullSimple(v: unknown): boolean {
  if (v === null) return true;
  if (v && typeof v === "object" && !Array.isArray(v)) {
    const cles = Object.keys(v as object);
    return cles.length === 1 && cles[0] === "equals" && (v as { equals: unknown }).equals === null;
  }
  return false;
}

export function normaliserNullWhere(modele: string, where: unknown, modeles: Map<string, ModeleDmmf>): unknown {
  if (!where || typeof where !== "object" || Array.isArray(where)) return where;
  const def = modeles.get(modele);
  if (!def) return where;
  const champs = new Map(def.fields.map((f) => [f.name, f]));
  const sortie: Record<string, unknown> = {};
  const ajouts: unknown[] = [];
  let change = false;

  for (const [cle, valeur] of Object.entries(where as Record<string, unknown>)) {
    if (LOGIQUES.has(cle)) {
      const n = Array.isArray(valeur)
        ? valeur.map((w) => normaliserNullWhere(modele, w, modeles))
        : normaliserNullWhere(modele, valeur, modeles);
      if (n !== valeur) change = true;
      sortie[cle] = n;
      continue;
    }
    const champ = champs.get(cle);
    if (champ && (champ.kind === "scalar" || champ.kind === "enum") && !champ.isRequired && !champ.isList && estNullSimple(valeur)) {
      ajouts.push({ OR: [{ [cle]: null }, { [cle]: { isSet: false } }] });
      change = true;
      continue;
    }
    if (champ && champ.kind === "object" && modeles.has(champ.type) && valeur && typeof valeur === "object" && !Array.isArray(valeur)) {
      const v = valeur as Record<string, unknown>;
      const estFiltreRelation = Object.keys(v).some((k) => FILTRES_RELATION.includes(k));
      let n: Record<string, unknown>;
      if (estFiltreRelation) {
        n = { ...v };
        for (const k of FILTRES_RELATION) if (k in v) n[k] = normaliserNullWhere(champ.type, v[k], modeles);
        if (FILTRES_RELATION.every((k) => n[k] === v[k])) n = v;
      } else {
        n = normaliserNullWhere(champ.type, v, modeles) as Record<string, unknown>;
      }
      if (n !== v) change = true;
      sortie[cle] = n;
      continue;
    }
    sortie[cle] = valeur;
  }
  if (!change) return where;
  if (ajouts.length) {
    const existant = sortie.AND;
    sortie.AND = [...(Array.isArray(existant) ? existant : existant ? [existant] : []), ...ajouts];
  }
  return sortie;
}

/** Applique la normalisation aux arguments d'une opération Prisma (where principal seulement). */
export function normaliserNullArgs(modele: string, args: unknown, modeles: Map<string, ModeleDmmf>): unknown {
  if (!args || typeof args !== "object") return args;
  const a = args as Record<string, unknown>;
  if (!("where" in a)) return args;
  const w = normaliserNullWhere(modele, a.where, modeles);
  return w === a.where ? args : { ...a, where: w };
}
