// Remplissage d'un classeur Excel existant (modèle officiel) sans toucher à sa mise en forme ni à ses formules :
// lecture du zip, modification des seules cellules visées dans le XML des feuilles, réécriture du zip.
import { deflateRawSync, inflateRawSync } from "node:zlib";

type Entree = { nom: string; donnees: Buffer; methode: number; dateDos: number; heureDos: number };

const TABLE_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b: Buffer) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function lireZip(buf: Buffer): Entree[] {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("Fichier Excel illisible (archive zip invalide).");
  const n = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const out: Entree[] = [];
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error("Répertoire zip corrompu.");
    const methode = buf.readUInt16LE(off + 10), heureDos = buf.readUInt16LE(off + 12), dateDos = buf.readUInt16LE(off + 14);
    const csize = buf.readUInt32LE(off + 20), nl = buf.readUInt16LE(off + 28), el = buf.readUInt16LE(off + 30), cl = buf.readUInt16LE(off + 32), lho = buf.readUInt32LE(off + 42);
    const nom = buf.subarray(off + 46, off + 46 + nl).toString("utf8");
    const lnl = buf.readUInt16LE(lho + 26), lel = buf.readUInt16LE(lho + 28);
    const brut = buf.subarray(lho + 30 + lnl + lel, lho + 30 + lnl + lel + csize);
    out.push({ nom, donnees: methode === 8 ? inflateRawSync(brut) : Buffer.from(brut), methode, dateDos, heureDos });
    off += 46 + nl + el + cl;
  }
  return out;
}

export function ecrireZip(entrees: Entree[]): Buffer {
  const locaux: Buffer[] = [], central: Buffer[] = [];
  let off = 0;
  for (const e of entrees) {
    const nom = Buffer.from(e.nom, "utf8");
    const comp = deflateRawSync(e.donnees);
    const crc = crc32(e.donnees);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt16LE(e.heureDos, 10); h.writeUInt16LE(e.dateDos, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(e.donnees.length, 22);
    h.writeUInt16LE(nom.length, 26); h.writeUInt16LE(0, 28);
    locaux.push(h, nom, comp);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt16LE(e.heureDos, 12); c.writeUInt16LE(e.dateDos, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(e.donnees.length, 24);
    c.writeUInt16LE(nom.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, nom);
    off += 30 + nom.length + comp.length;
  }
  const tailleCentral = central.reduce((s, b) => s + b.length, 0);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(entrees.length, 8); fin.writeUInt16LE(entrees.length, 10); fin.writeUInt32LE(tailleCentral, 12); fin.writeUInt32LE(off, 16);
  return Buffer.concat([...locaux, ...central, fin]);
}

const echapper = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colNum = (col: string) => [...col].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const separer = (ref: string) => { const m = ref.match(/^([A-Z]+)(\d+)$/)!; return { col: m[1], ligne: Number(m[2]) }; };

/** Numéro de série Excel d'une date (système 1900). */
export const serieExcel = (d: Date) => Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(1899, 11, 30)) / 86_400_000);

export type Valeur = number | string | null;

/** Écrit des valeurs dans le XML d'une feuille : conserve le style des cellules existantes, crée les cellules et lignes manquantes. */
export function ecrireCellules(xml: string, valeurs: Record<string, Valeur>): string {
  let s = xml;
  for (const [ref, v] of Object.entries(valeurs)) {
    const { col, ligne } = separer(ref);
    const contenu = (style: string) => v === null || v === "" ? `<c r="${ref}"${style}/>` : typeof v === "number" ? `<c r="${ref}"${style}><v>${Number.isFinite(v) ? v : 0}</v></c>` : `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${echapper(v)}</t></is></c>`;
    const reCell = new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);
    const m = s.match(reCell);
    if (m) {
      const style = m[1].match(/\ss="\d+"/)?.[0] ?? "";
      s = s.replace(reCell, contenu(style));
      continue;
    }
    const reLigne = new RegExp(`<row r="${ligne}"([^>]*?)(/>|>([\\s\\S]*?)</row>)`);
    const ml = s.match(reLigne);
    if (ml) {
      const cellules = ml[3] ?? "";
      const liste = [...cellules.matchAll(/<c r="([A-Z]+)\d+"[\s\S]*?(?:\/>|<\/c>)/g)];
      const apres = liste.find((c) => colNum(c[1]) > colNum(col));
      const nouvelles = apres ? cellules.replace(apres[0], contenu("") + apres[0]) : cellules + contenu("");
      s = s.replace(reLigne, `<row r="${ligne}"${ml[1]}>${nouvelles}</row>`);
      continue;
    }
    const lignes = [...s.matchAll(/<row r="(\d+)"/g)];
    const suivante = lignes.find((r) => Number(r[1]) > ligne);
    const nouvelle = `<row r="${ligne}">${contenu("")}</row>`;
    s = suivante ? s.replace(suivante[0], nouvelle + suivante[0]) : s.replace("</sheetData>", `${nouvelle}</sheetData>`);
  }
  return s;
}

/** Textes partagés du classeur (pour retrouver une ligne par son libellé ou sa référence). */
export function textesPartages(xml: string | null) {
  if (!xml) return [] as string[];
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("").replace(/&amp;/g, "&").trim());
}

/** Ligne de la feuille dont la cellule de la colonne donnée contient exactement ce texte. */
export function lignesParCode(xml: string, partages: string[], col: string) {
  const m = new Map<string, number>();
  // Attributs sans « / » : une cellule vide auto-fermante ne doit pas absorber le contenu de la cellule suivante.
  for (const c of xml.matchAll(new RegExp(`<c r="${col}(\\d+)"([^>/]*)>([\\s\\S]*?)</c>`, "g"))) {
    const t = c[2].match(/t="(\w+)"/)?.[1];
    const v = c[3].match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? c[3].match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1];
    const texte = t === "s" ? partages[Number(v)] : v;
    if (texte && /^[A-Z]{2}$/.test(texte.trim()) && !m.has(texte.trim())) m.set(texte.trim(), Number(c[1]));
  }
  return m;
}

export type Remplissage = {
  feuille: string;
  cellules?: Record<string, Valeur>;
  parCode?: { colonneCode: string; valeurs: Record<string, Record<string, Valeur>> };
  /** Ligne trouvée par son texte exact (sans accents ni casse) dans une colonne. */
  parTexte?: { colonne: string; valeurs: Record<string, Record<string, Valeur>> };
  /** Contrôle : le libellé de la colonne doit commencer par le texte attendu, sinon la ligne n'est pas écrite. */
  verifier?: { colonne: string; lignes: Record<number, string> };
};

const normaliser = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

/** Texte de chaque cellule d'une colonne, par numéro de ligne. */
export function textesColonne(xml: string, partages: string[], col: string) {
  const m = new Map<number, string>();
  for (const c of xml.matchAll(new RegExp(`<c r="${col}(\\d+)"([^>/]*)>([\\s\\S]*?)</c>`, "g"))) {
    const t = c[2].match(/t="(\w+)"/)?.[1];
    if (/<f[ >]/.test(c[3])) continue;
    const v = c[3].match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? c[3].match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1];
    const texte = t === "s" ? partages[Number(v)] : v;
    if (texte) m.set(Number(c[1]), texte.replace(/&amp;/g, "&").replace(/&apos;/g, "'"));
  }
  return m;
}

/** Remplit un classeur : par adresse de cellule, ou par code de référence (ligne trouvée dans la colonne des codes). */
export function remplirClasseur(modele: Buffer, remplissages: Remplissage[]) {
  const entrees = lireZip(modele);
  const lire = (nom: string) => entrees.find((e) => e.nom === nom)?.donnees.toString("utf8") ?? null;
  const ecrire = (nom: string, xml: string) => { const e = entrees.find((x) => x.nom === nom)!; e.donnees = Buffer.from(xml, "utf8"); };
  const wb = lire("xl/workbook.xml")!;
  const rels = lire("xl/_rels/workbook.xml.rels")!;
  const partages = textesPartages(lire("xl/sharedStrings.xml"));
  const cheminFeuille = (nomFeuille: string) => {
    const decode = (x: string) => x.replace(/&amp;/g, "&").replace(/&apos;/g, "'");
    const rid = [...wb.matchAll(/<sheet [^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"/g)].find((m) => decode(m[1]) === nomFeuille)?.[2];
    if (!rid) return null;
    const cible = rels.match(new RegExp(`<Relationship [^>]*Id="${rid}"[^>]*Target="([^"]+)"`))?.[1] ?? rels.match(new RegExp(`<Relationship [^>]*Target="([^"]+)"[^>]*Id="${rid}"`))?.[1];
    return cible ? `xl/${cible.replace(/^\/?xl\//, "")}` : null;
  };
  const manquants: string[] = [];
  for (const r of remplissages) {
    const chemin = cheminFeuille(r.feuille);
    if (!chemin) { manquants.push(`feuille « ${r.feuille} »`); continue; }
    let xml = lire(chemin)!;
    const cellules: Record<string, Valeur> = { ...(r.cellules ?? {}) };
    if (r.parCode) {
      const lignes = lignesParCode(xml, partages, r.parCode.colonneCode);
      for (const [code, cols] of Object.entries(r.parCode.valeurs)) {
        const ligne = lignes.get(code);
        if (!ligne) { manquants.push(`${r.feuille} : référence ${code}`); continue; }
        for (const [col, v] of Object.entries(cols)) cellules[`${col}${ligne}`] = v;
      }
    }
    if (r.parTexte) {
      const textes = textesColonne(xml, partages, r.parTexte.colonne);
      for (const [texte, cols] of Object.entries(r.parTexte.valeurs)) {
        const ligne = [...textes].find(([, t]) => normaliser(t) === normaliser(texte))?.[0];
        if (!ligne) { manquants.push(`${r.feuille} : ligne « ${texte} »`); continue; }
        for (const [col, v] of Object.entries(cols)) cellules[`${col}${ligne}`] = v;
      }
    }
    if (r.verifier) {
      const textes = textesColonne(xml, partages, r.verifier.colonne);
      for (const [ligne, attendu] of Object.entries(r.verifier.lignes)) {
        const trouve = textes.get(Number(ligne)) ?? "";
        if (normaliser(trouve).startsWith(normaliser(attendu))) continue;
        manquants.push(`${r.feuille} ligne ${ligne} : « ${attendu} » attendu, « ${trouve.slice(0, 40)} » trouvé (non rempli)`);
        for (const ref of Object.keys(cellules)) if (separer(ref).ligne === Number(ligne)) delete cellules[ref];
      }
    }
    xml = ecrireCellules(xml, cellules);
    ecrire(chemin, xml);
  }
  majCacheReferences(entrees, cheminFeuille, partages, wb);
  // Recalcul des formules à l'ouverture ; la chaîne de calcul est retirée pour être reconstruite par Excel.
  const wbMaj = /<calcPr[^>]*\/>/.test(wb) ? wb.replace(/<calcPr([^>]*?)\/>/, (_m, a: string) => `<calcPr${a.replace(/\sfullCalcOnLoad="[^"]*"/, "")} fullCalcOnLoad="1"/>`) : wb.replace("</workbook>", '<calcPr fullCalcOnLoad="1"/></workbook>');
  ecrire("xl/workbook.xml", wbMaj);
  const sansChaine = entrees.filter((e) => e.nom !== "xl/calcChain.xml");
  const ct = sansChaine.find((e) => e.nom === "[Content_Types].xml");
  if (ct) ct.donnees = Buffer.from(ct.donnees.toString("utf8").replace(/<Override [^>]*PartName="\/xl\/calcChain\.xml"[^>]*\/>/, ""), "utf8");
  const relsMaj = rels.replace(/<Relationship [^>]*Target="calcChain\.xml"[^>]*\/>/, "");
  const r = sansChaine.find((e) => e.nom === "xl/_rels/workbook.xml.rels");
  if (r) r.donnees = Buffer.from(relsMaj, "utf8");
  return { fichier: ecrireZip(sansChaine), manquants };
}

/**
 * Met à jour la valeur en cache des formules qui ne font que reprendre une autre cellule (« ='Feuille'!$A$1 », « =+V10 ») :
 * un lecteur qui ne recalcule pas (plateforme de dépôt, aperçu) voit ainsi les bonnes valeurs dans les en-têtes.
 */
function majCacheReferences(entrees: Entree[], cheminFeuille: (n: string) => string | null, partages: string[], wb: string) {
  const noms = [...wb.matchAll(/<sheet [^>]*?name="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&").replace(/&apos;/g, "'"));
  const xmls = new Map<string, { chemin: string; xml: string }>();
  for (const n of noms) { const c = cheminFeuille(n); const e = c ? entrees.find((x) => x.nom === c) : null; if (c && e) xmls.set(n, { chemin: c, xml: e.donnees.toString("utf8") }); }
  const valeur = (feuille: string, ref: string): { t: "n" | "s"; v: string } | null => {
    const x = xmls.get(feuille)?.xml; if (!x) return null;
    const m = x.match(new RegExp(`<c r="${ref}"([^>/]*)>([\\s\\S]*?)</c>`)); if (!m) return null;
    const t = m[1].match(/t="(\w+)"/)?.[1];
    if (t === "inlineStr") { const tx = m[2].match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1]; return tx == null ? null : { t: "s", v: tx }; }
    const v = m[2].match(/<v>([\s\S]*?)<\/v>/)?.[1]; if (v == null) return null;
    if (t === "s") return { t: "s", v: echapper(partages[Number(v)] ?? "") };
    if (t === "str") return { t: "s", v };
    return { t: "n", v };
  };
  const reFormule = /^\+?(?:'?([^'!]+)'?!)?\$?([A-Z]+)\$?(\d+)$/;
  let modifie = false;
  for (let passe = 0; passe < 4; passe++) {
    let change = false;
    for (const [feuille, o] of xmls) {
      o.xml = o.xml.replace(/<c r="([A-Z]+\d+)"([^>/]*)>(<f>([^<]*)<\/f>)(<v>[^<]*<\/v>)?<\/c>/g, (tout, ref: string, attrs: string, f: string, formule: string) => {
        const m = formule.replace(/&apos;/g, "'").replace(/&amp;/g, "&").match(reFormule);
        if (!m) return tout;
        const cible = valeur(m[1] ?? feuille, `${m[2]}${m[3]}`);
        if (!cible) return tout;
        const attrsSansType = attrs.replace(/\st="\w+"/, "");
        const nouveau = `<c r="${ref}"${attrsSansType}${cible.t === "s" ? ' t="str"' : ""}>${f}<v>${cible.v}</v></c>`;
        if (nouveau !== tout) { change = true; modifie = true; }
        return nouveau;
      });
    }
    if (!change) break;
  }
  if (modifie) for (const o of xmls.values()) { const e = entrees.find((x) => x.nom === o.chemin); if (e) e.donnees = Buffer.from(o.xml, "utf8"); }
}
