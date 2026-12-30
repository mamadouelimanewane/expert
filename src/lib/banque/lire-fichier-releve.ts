// Lecture d'un relevé bancaire ou mobile money dans le navigateur (camt.053, MT940, Excel, CSV) : le fichier ne quitte pas
// le poste ; seuls des agrégats peuvent ensuite être envoyés au serveur. Exception : un PDF ou une photo est transcrit
// par le serveur, avec contrôle des soldes.
import * as XLSX from "xlsx";
import { estCAMT053, estMT940, lireCAMT053, lireMT940, type LigneBanque } from "./releve-bancaire";
import { detecterColonnes, lireReleve } from "@/lib/mobile-money/releve";

export async function lireFichierReleve(f: File): Promise<{ lignes: LigneBanque[]; rejets: string[] }> {
  // PDF ou photo : seule exception au traitement local, la transcription passe par le serveur (modèle de vision).
  if (/\.(pdf|jpe?g|png|webp)$/i.test(f.name) || /^(application\/pdf|image\/)/.test(f.type)) {
    const form = new FormData(); form.append("fichier", f);
    const r = await fetch("/api/banque/lire-pdf", { method: "POST", body: form });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j as { error?: string }).error || "Lecture du relevé impossible.");
    return { lignes: (j as { lignes: LigneBanque[] }).lignes, rejets: (j as { rejets: string[] }).rejets };
  }
  if (/\.(sta|mt940|940|txt|xml)$/i.test(f.name)) {
    const texte = await f.text();
    if (estCAMT053(texte)) { const r = lireCAMT053(texte); return { lignes: r.lignes, rejets: r.rejets }; }
    if (estMT940(texte)) { const r = lireMT940(texte); return { lignes: r.lignes, rejets: r.rejets }; }
  }
  let wb: XLSX.WorkBook;
  if (/\.(csv|txt)$/i.test(f.name)) {
    const texte = await f.text();
    const premiere = texte.split(/\r?\n/)[0] ?? "";
    const sep = [";", "\t", "|", ","].map((c) => ({ c, n: premiere.split(c).length })).sort((a, b) => b.n - a.n)[0].c;
    wb = XLSX.read(texte, { type: "string", FS: sep, raw: true });
  } else {
    wb = XLSX.read(await f.arrayBuffer(), { type: "array", raw: false, cellDates: false });
  }
  const brutes: unknown[][] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, blankrows: false, raw: true });
  const i = brutes.slice(0, 30).findIndex((r) => detecterColonnes(r) !== null);
  if (i < 0) throw new Error("En-tête introuvable : il faut au moins une colonne Date et une colonne Montant (ou Débit / Crédit).");
  const { transactions, rejets } = lireReleve(brutes.slice(i + 1), detecterColonnes(brutes[i])!, i + 2);
  return { lignes: transactions.map((t) => ({ date: t.date, libelle: [t.libelle, t.contrepartie].filter(Boolean).join(" — ").slice(0, 300), reference: t.reference, sens: t.sens, montant: t.montant })), rejets };
}
