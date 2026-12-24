// ─────────────────────────────────────────────────────────────────────────────
// Rappels aux clients : déclarations à déposer bientôt (ou en retard) et
// factures d'honoraires impayées. Les pièces manquantes ont leur propre écran
// (/comptabilite/pieces-a-reclamer). Un message par client, en français simple.
// ─────────────────────────────────────────────────────────────────────────────

export type DeclarationDue = { id: string; clientId: string; type: string; period: string; dueDate: Date; status: string; amount?: number | null };
export type FactureImpayee = { id: string; clientId: string; invoiceNumber: string; dueDate: Date; total: number; status: string };
export type ObjetRappel =
  | { nature: "DECLARATION"; id: string; libelle: string; echeance: Date; enRetard: boolean }
  | { nature: "FACTURE"; id: string; libelle: string; echeance: Date; montant: number };

const LIB_DECL: Record<string, string> = { TVA: "Déclaration de TVA", IS: "Impôt sur les sociétés", IRPP: "Impôt sur le revenu", COTISATION_SOCIALE: "Cotisations sociales", AUTRE: "Déclaration" };
const JOUR = 86_400_000;
const debutJour = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const jjmmaaaa = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;

/** Déclarations non déposées dont l'échéance tombe dans `joursAvant` jours ou est dépassée (30 jours au plus). */
export function declarationsARappeler(decls: DeclarationDue[], maintenant: Date, joursAvant: number): ObjetRappel[] {
  const auj = debutJour(maintenant);
  return decls
    .filter((d) => ["DRAFT", "PENDING", "REJECTED"].includes(d.status))
    .filter((d) => { const e = debutJour(d.dueDate); return e <= auj + joursAvant * JOUR && e >= auj - 30 * JOUR; })
    .map((d) => ({ nature: "DECLARATION" as const, id: d.id, libelle: `${LIB_DECL[d.type] ?? d.type} — ${d.period}`, echeance: d.dueDate, enRetard: debutJour(d.dueDate) < auj }));
}

/** Factures envoyées, non payées, échues. */
export function facturesARappeler(factures: FactureImpayee[], maintenant: Date): ObjetRappel[] {
  const auj = debutJour(maintenant);
  return factures
    .filter((f) => ["SENT", "OVERDUE"].includes(f.status) && debutJour(f.dueDate) < auj && f.total > 0)
    .map((f) => ({ nature: "FACTURE" as const, id: f.id, libelle: `Facture ${f.invoiceNumber}`, echeance: f.dueDate, montant: f.total }));
}

export const cleObjet = (o: ObjetRappel) => `${o.nature === "DECLARATION" ? "DECL" : "FACT"}:${o.id}`;

export function messageRappel(p: { nomClient: string; nomCabinet: string; objets: ObjetRappel[]; lienDepot?: string | null }): { sujet: string; texte: string } {
  const decl = p.objets.filter((o) => o.nature === "DECLARATION").sort((a, b) => a.echeance.getTime() - b.echeance.getTime());
  const fact = p.objets.filter((o): o is Extract<ObjetRappel, { nature: "FACTURE" }> => o.nature === "FACTURE").sort((a, b) => a.echeance.getTime() - b.echeance.getTime());
  const lignes = [`Bonjour ${p.nomClient},`, ""];
  if (decl.length) {
    lignes.push(decl.length > 1 ? "Les échéances suivantes approchent ou sont dépassées :" : "Une échéance approche :");
    for (const d of decl) lignes.push(`• ${d.libelle} : à déposer au plus tard le ${jjmmaaaa(d.echeance)}${d.nature === "DECLARATION" && d.enRetard ? " (date dépassée)" : ""}`);
    lignes.push("", "Merci de nous transmettre sans tarder les pièces et informations nécessaires (factures, relevés, salaires du mois) pour que nous puissions déposer à temps et éviter les pénalités.");
    if (p.lienDepot) lignes.push(`Déposez-les directement sur votre espace, en photo ou en PDF : ${p.lienDepot}`);
    lignes.push("");
  }
  if (fact.length) {
    const total = fact.reduce((s, f) => s + f.montant, 0);
    lignes.push(fact.length > 1 ? `Sauf erreur de notre part, ${fact.length} factures d'honoraires restent à régler (${fcfa(total)}) :` : "Sauf erreur de notre part, une facture d'honoraires reste à régler :");
    for (const f of fact) lignes.push(`• ${f.libelle} — ${fcfa(f.montant)} — échue le ${jjmmaaaa(f.echeance)}`);
    lignes.push("", "Si le règlement est déjà parti, merci d'ignorer ce message.", "");
  }
  lignes.push(`Cordialement — ${p.nomCabinet}`);
  const sujet = decl.length && fact.length ? "Vos échéances et factures en attente" : decl.length ? "Rappel d'échéance" : "Facture d'honoraires en attente de règlement";
  return { sujet, texte: lignes.join("\n") };
}

/** Un rappel automatique au plus par client et par période de `jours` jours. */
export const rappelRecent = (derniers: { createdAt: Date }[], maintenant: Date, jours = 6) => derniers.some((r) => maintenant.getTime() - r.createdAt.getTime() < jours * JOUR);
