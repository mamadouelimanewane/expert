// Recouvrement des honoraires : balance âgée, niveau de relance par facture, message gradué.
// Niveaux : 1 rappel courtois (dès l'échéance), 2 second rappel (15 j), 3 relance ferme (30 j),
// 4 mise en demeure (60 j) — ce dernier niveau n'est jamais envoyé automatiquement.
export type FactureDue = { id: string; clientId: string; invoiceNumber: string; dueDate: Date; total: number };
export type Suivi = { niveau: number; derniereRelance: Date | null; promesseLe: Date | null };

const JOUR = 86_400_000;
export const joursDeRetard = (due: Date, maintenant: Date) => Math.max(0, Math.floor((maintenant.getTime() - due.getTime()) / JOUR));
export const niveauDu = (jours: number) => (jours >= 60 ? 4 : jours >= 30 ? 3 : jours >= 15 ? 2 : jours >= 1 ? 1 : 0);
export const LIBELLE_NIVEAU = ["À échoir", "Rappel courtois", "Second rappel", "Relance ferme", "Mise en demeure"];

/** Prochaine relance à faire : l'étape suivante, sans dépasser le niveau dû, pas de promesse en cours, pas de relance depuis 7 jours. */
export function relanceAFaire(f: FactureDue, s: Suivi | undefined, maintenant: Date): number | null {
  const jours = joursDeRetard(f.dueDate, maintenant);
  const niveau = niveauDu(jours);
  if (!niveau) return null;
  if (s?.promesseLe && s.promesseLe.getTime() >= maintenant.getTime() - JOUR) return null;
  if (s?.derniereRelance && maintenant.getTime() - s.derniereRelance.getTime() < 7 * JOUR) return null;
  if (s && s.niveau >= niveau) return null;
  // Gradué : on ne saute pas d'étape, même sur une facture très ancienne jamais relancée.
  return Math.min(niveau, (s?.niveau ?? 0) + 1);
}

export function balanceAgee(factures: FactureDue[], maintenant: Date) {
  const tranches = { aEchoir: 0, j0_30: 0, j31_60: 0, j61_90: 0, plus90: 0 };
  for (const f of factures) {
    const j = maintenant.getTime() < f.dueDate.getTime() ? -1 : joursDeRetard(f.dueDate, maintenant);
    if (j < 0) tranches.aEchoir += f.total; else if (j <= 30) tranches.j0_30 += f.total; else if (j <= 60) tranches.j31_60 += f.total; else if (j <= 90) tranches.j61_90 += f.total; else tranches.plus90 += f.total;
  }
  const total = Object.values(tranches).reduce((a, b) => a + b, 0);
  return { ...Object.fromEntries(Object.entries(tranches).map(([k, v]) => [k, Math.round(v)])), total: Math.round(total) } as typeof tranches & { total: number };
}

/** Délai moyen de paiement (jours entre émission et paiement) sur les factures payées. */
export function delaiMoyenPaiement(payees: { issueDate: Date; paidDate: Date | null }[]) {
  const d = payees.filter((p) => p.paidDate).map((p) => (p.paidDate!.getTime() - p.issueDate.getTime()) / JOUR);
  return d.length ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : null;
}

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
const jj = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });

export function messageRecouvrement(p: { niveau: number; nomClient: string; nomCabinet: string; factures: FactureDue[]; lienPaiement?: string | null; maintenant: Date }) {
  const total = p.factures.reduce((s, f) => s + f.total, 0);
  const liste = p.factures.map((f) => `• Facture ${f.invoiceNumber} — ${fcfa(f.total)} — échue le ${jj(f.dueDate)} (${joursDeRetard(f.dueDate, p.maintenant)} jours)`);
  const payer = p.lienPaiement ? [`Vous pouvez régler en ligne (Wave, Orange Money ou carte) depuis votre espace : ${p.lienPaiement}`] : [];
  const intro = [
    "",
    `Sauf erreur de notre part, ${p.factures.length > 1 ? "les factures suivantes restent" : "la facture suivante reste"} à régler :`,
    `Sauf erreur de notre part et malgré notre premier rappel, ${p.factures.length > 1 ? "les factures suivantes restent" : "la facture suivante reste"} impayée(s) :`,
    `Nous constatons que ${p.factures.length > 1 ? "les factures suivantes restent" : "la facture suivante reste"} impayée(s) malgré nos relances :`,
    "Malgré nos relances restées sans effet, nous vous mettons en demeure de régler sous huit jours les sommes suivantes :",
  ][p.niveau] ?? "";
  const fin = [
    "", "Si le règlement est déjà parti, merci d'ignorer ce message.",
    "Merci de procéder au règlement dans les meilleurs délais ou de nous indiquer la date prévue.",
    "Sans règlement ou nouvelle de votre part sous quinze jours, nous serons contraints de suspendre nos travaux.",
    "À défaut, nous engagerons les voies de recouvrement à notre disposition.",
  ][p.niveau] ?? "";
  const sujet = ["", "Rappel : facture d'honoraires échue", "Second rappel : facture d'honoraires impayée", "Relance : honoraires impayés", "Mise en demeure de payer"][p.niveau] ?? "Honoraires";
  const texte = [`Bonjour ${p.nomClient},`, intro, ...liste, `Total : ${fcfa(total)}`, "", ...payer, ...(payer.length ? [""] : []), fin, "", `Cordialement — ${p.nomCabinet}`].join("\n");
  return { sujet, texte };
}
